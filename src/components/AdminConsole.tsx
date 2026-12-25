import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldAlert,
  Terminal,
  MessageSquare,
  Power,
  RefreshCw,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Clock,
  Trophy,
  Trash2,
  Send,
  Users,
  Search,
  Activity,
  Play,
  Pause,
  RotateCcw,
  FileDown,
  CalendarClock,
  Plus,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import {
  ATOMIC_PSD_ADMIN_EMAILS,
  createAdminShift,
  deleteAdminChatMessage,
  deleteAdminShift,
  deleteLeaderboardEntryAdmin,
  getFirebaseIdToken,
  loadAdminUsersAndRecentHistory,
  sendAdminChatMessage,
  setUserShutdownAdmin,
  updateAdminShiftStatus,
} from '../firebase';
import {
  AdminChatMessage,
  AdminChatTag,
  AdminShiftFocusArea,
  AdminShiftRecord,
  AdminShiftStatus,
  AppSection,
  AtomicPsdReport,
  AtomicPsdStatus,
  LeaderboardEntry,
  ServerTelemetryUser,
  SuspendedUserRecord,
  ThemeDefinition,
} from '../types';
import { downloadMarkdownAsPdf } from '../utils/pdf';
import { playCompletionDing } from '../utils/sound';
import { APP_VERSION } from '../release';
import { APP_RELEASE_PHASE, PHASE_ONE_FULL_UPDATES } from '../release';

interface AdminConsoleProps {
  theme: ThemeDefinition;
  adminEmail: string;
  adminName: string;
  securityReports: AtomicPsdReport[];
  adminChatMessages: AdminChatMessage[];
  adminShifts: AdminShiftRecord[];
  suspendedUsers: SuspendedUserRecord[];
  leaderboard: LeaderboardEntry[];
  completionDing?: boolean;
  onReviewReport: (reportId: string, status: AtomicPsdStatus, adminNote: string) => Promise<void>;
  onSwitchToRealApp: (section?: AppSection) => void;
}

type AdminTab = 'commands' | 'psd' | 'shifts' | 'chat' | 'leaderboard' | 'updates' | 'guide';

const ADMIN_FOCUS_PAD_KEY = 'amberfire_admin_focus_pad_v1';

const FOCUS_AREA_LABELS: Record<AdminShiftFocusArea, string> = {
  atomic_psd: 'Atomic PSD Monitor',
  ai_telemetry: 'AI Telemetry & Quotas',
  leaderboard: 'Games & Rankings Audit',
  full_watch: 'Full Platform Watch',
  general: 'General Operations',
};

function formatShiftClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface TerminalLine {
  id: string;
  kind: 'cmd' | 'out' | 'warn' | 'err';
  text: string;
}

function formatAgo(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString();
}

function formatBytes(rawBytes: number): string {
  const bytes = Math.max(0, Number(rawBytes) || 0);
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function buildCommandDocLines(
  header: string,
  commands: Array<{ cmd: string; desc: string }>
): Array<Omit<TerminalLine, 'id'>> {
  const lines: Array<Omit<TerminalLine, 'id'>> = [{ kind: 'out', text: header }];
  for (const item of commands) {
    lines.push({ kind: 'out', text: `  ${item.cmd}` });
    lines.push({ kind: 'out', text: `      -> ${item.desc}` });
  }
  return lines;
}

export function AdminConsole({
  theme,
  adminEmail,
  adminName,
  securityReports,
  adminChatMessages,
  adminShifts,
  suspendedUsers,
  leaderboard,
  completionDing = true,
  onReviewReport,
  onSwitchToRealApp,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('commands');
  const [suspensionClock, setSuspensionClock] = useState(Date.now());
  const [telemetryUsers, setTelemetryUsers] = useState<ServerTelemetryUser[]>([]);
  const [globalAiPaused, setGlobalAiPaused] = useState<{
    paused: boolean;
    reason: string;
    by: string;
  }>({ paused: false, reason: '', by: '' });
  const [serverStats, setServerStats] = useState({
    uptimeSec: 0,
    totalAiRequests: 0,
    totalWebRequests: 0,
    totalBytesIn: 0,
    totalBytesOut: 0,
    activeRests: 0,
    suspendedCount: 0,
  });
  const serverStatsRef = useRef(serverStats);
  serverStatsRef.current = serverStats;
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setSuspensionClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Terminal state
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([
    {
      id: 'boot-1',
      kind: 'out',
      text: `Amberfire Admin CLI ready for ${adminEmail}. Type /help, atom help, or web help (try: web band/width, web u- atom -1, atom u- all check/.(random)).`,
    },
  ]);
  const [cmdInput, setCmdInput] = useState('');
  const [activityTarget, setActivityTarget] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  // PSD & Shutdown filter state
  const [psdFilter, setPsdFilter] = useState<'all' | 'pending_review' | 'high'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [manualUserKey, setManualUserKey] = useState('');
  const [manualReason, setManualReason] = useState('');
  const [banDurationValue, setBanDurationValue] = useState(24);
  const [banDurationUnit, setBanDurationUnit] = useState<'minutes' | 'hours' | 'days'>('hours');
  const [banIndefinitely, setBanIndefinitely] = useState(false);
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null);
  const selectedSuspensionSeconds = banIndefinitely
    ? 0
    : banDurationValue * (banDurationUnit === 'days' ? 86400 : banDurationUnit === 'hours' ? 3600 : 60);

  // Admin Focus Pad, Shift Timer & Shared Monitor Shifts state
  const [shiftPresetMins, setShiftPresetMins] = useState<15 | 25 | 45 | 60>(25);
  const [shiftSecondsLeft, setShiftSecondsLeft] = useState(25 * 60);
  const [shiftTimerRunning, setShiftTimerRunning] = useState(false);
  const [shiftTimerCompleted, setShiftTimerCompleted] = useState(false);
  const [completedSprints, setCompletedSprints] = useState(0);
  const [adminNotes, setAdminNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(ADMIN_FOCUS_PAD_KEY) || '';
    } catch {
      return '';
    }
  });
  const [shiftAssignedEmail, setShiftAssignedEmail] = useState<string>(
    () => adminEmail || ATOMIC_PSD_ADMIN_EMAILS[0]
  );
  const [shiftFocusArea, setShiftFocusArea] = useState<AdminShiftFocusArea>('atomic_psd');
  const [shiftDate, setShiftDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [shiftStartTime, setShiftStartTime] = useState<string>('09:00');
  const [shiftEndTime, setShiftEndTime] = useState<string>('10:00');
  const [shiftDurationMins, setShiftDurationMins] = useState<number>(60);
  const [shiftNotes, setShiftNotes] = useState<string>('');
  const [savingShift, setSavingShift] = useState(false);

  // Admin Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatTag, setChatTag] = useState<AdminChatTag>('chat');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const appendLines = (lines: Array<Omit<TerminalLine, 'id'>>) => {
    setTerminalLines((prev) => [
      ...prev.slice(-140),
      ...lines.map((l, idx) => ({
        ...l,
        id: `t_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      })),
    ]);
  };

  const fetchAdminTelemetry = async (silent = false): Promise<ServerTelemetryUser[]> => {
    if (!silent) setLoadingTelemetry(true);
    try {
      const token = await getFirebaseIdToken();
      if (!token) return telemetryUsers;
      const resp = await fetch('/api/admin/telemetry', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return telemetryUsers;
      const data = (await resp.json()) as {
        serverUptimeSec: number;
        totalAiRequests: number;
        totalWebRequests?: number;
        totalBytesIn?: number;
        totalBytesOut?: number;
        activeRests: number;
        suspendedCount: number;
        globalAiPaused: { paused: boolean; reason: string; by: string };
        users: ServerTelemetryUser[];
      };
      const users = data.users || [];
      setTelemetryUsers(users);
      setGlobalAiPaused(data.globalAiPaused || { paused: false, reason: '', by: '' });
      const nextStats = {
        uptimeSec: data.serverUptimeSec || 0,
        totalAiRequests: data.totalAiRequests || 0,
        totalWebRequests: data.totalWebRequests || 0,
        totalBytesIn: data.totalBytesIn || 0,
        totalBytesOut: data.totalBytesOut || 0,
        activeRests: data.activeRests || 0,
        suspendedCount: data.suspendedCount || 0,
      };
      setServerStats(nextStats);
      serverStatsRef.current = nextStats;
      return users;
    } catch {
      return telemetryUsers;
    } finally {
      if (!silent) setLoadingTelemetry(false);
    }
  };

  useEffect(() => {
    void fetchAdminTelemetry();
    const timer = window.setInterval(() => {
      void fetchAdminTelemetry(true);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLines]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [adminChatMessages]);

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_FOCUS_PAD_KEY, adminNotes);
    } catch {
      // ignore storage errors
    }
  }, [adminNotes]);

  useEffect(() => {
    if (!shiftTimerRunning) return;
    const id = window.setInterval(() => {
      setShiftSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setShiftTimerRunning(false);
          setShiftTimerCompleted(true);
          setCompletedSprints((c) => c + 1);
          if (completionDing) {
            playCompletionDing(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [shiftTimerRunning, completionDing]);

  const adminPost = async (path: string, body: Record<string, unknown>) => {
    const token = await getFirebaseIdToken();
    if (!token) throw new Error('Missing Firebase auth token.');
    const resp = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const data = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      throw new Error(data.error || `Request failed (${resp.status})`);
    }
    await fetchAdminTelemetry(true);
    return data;
  };

  const handleShutdownUser = async (
    userKey: string,
    reason = 'Suspicious activity or AI limit abuse flagged by Atomic PSD.',
    displayName?: string,
    durationSeconds = selectedSuspensionSeconds
  ) => {
    const cleanKey = userKey.trim();
    if (!cleanKey) return;
    await adminPost('/api/admin/shutdown', { userKey: cleanKey, reason, durationSeconds });
    const bareUid = cleanKey.startsWith('uid:') ? cleanKey.slice(4) : cleanKey;
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(bareUid)) {
      try {
        await setUserShutdownAdmin({
          userKey: bareUid,
          displayName: displayName || bareUid,
          reason,
          status: 'suspended',
          durationSeconds,
        });
      } catch {
        // Server block remains active even if key is non-UID
      }
    }
    setStatusMessage(
      durationSeconds === 0
        ? `User ${cleanKey} banned indefinitely.`
        : `User ${cleanKey} banned for ${durationSeconds < 3600 ? `${durationSeconds / 60} minutes` : durationSeconds < 86400 ? `${durationSeconds / 3600} hours` : `${durationSeconds / 86400} days`}.`
    );
    void sendAdminChatMessage(
      `[SHUTDOWN] Suspended "${cleanKey}" — Reason: ${reason}`,
      'action',
      adminName
    ).catch(() => {});
  };

  const handleClearReport = async (reportId: string) => {
    if (reviewingReportId) return;
    setReviewingReportId(reportId);
    try {
      await onReviewReport(reportId, 'reviewed_safe', 'Marked clear; no action taken on the user.');
      setStatusMessage('Report marked clear. No action was taken on the user.');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Could not clear this report.');
    } finally {
      setReviewingReportId(null);
    }
  };

  const handleBanReport = async (report: AtomicPsdReport) => {
    if (reviewingReportId) return;
    setReviewingReportId(report.id);
    const reason = `Atomic PSD (${report.signalType}): ${report.summary}`;
    try {
      await handleShutdownUser(
        report.reporterUid,
        reason,
        report.reporterName,
        selectedSuspensionSeconds
      );
      await onReviewReport(
        report.id,
        'confirmed_issue',
        `Banned by ${adminEmail} for ${
          selectedSuspensionSeconds === 0 ? 'an indefinite period' : `${selectedSuspensionSeconds} seconds`
        }.`
      );
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Could not ban this user.');
    } finally {
      setReviewingReportId(null);
    }
  };

  const handleRestoreUser = async (userKey: string, displayName?: string) => {
    const cleanKey = userKey.trim();
    if (!cleanKey) return;
    await adminPost('/api/admin/restore', { userKey: cleanKey });
    const bareUid = cleanKey.startsWith('uid:') ? cleanKey.slice(4) : cleanKey;
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(bareUid)) {
      try {
        await setUserShutdownAdmin({
          userKey: bareUid,
          displayName: displayName || bareUid,
          reason: 'Access restored by Amberfire Admin',
          status: 'active',
        });
      } catch {
        // ignore if Firestore entry didn't exist
      }
    }
    setStatusMessage(`Restored access for ${cleanKey}.`);
    void sendAdminChatMessage(`[RESTORE] Restored access for "${cleanKey}"`, 'action', adminName).catch(
      () => {}
    );
  };

  const handleSetUserBreak = async (userKey: string, seconds: number) => {
    const cleanKey = userKey.trim();
    if (!cleanKey) return;
    await adminPost('/api/admin/rest', { userKey: cleanKey, seconds });
    setStatusMessage(
      seconds > 0
        ? `Applied ${seconds}s AI cooldown break to ${cleanKey}.`
        : `Cleared AI cooldown break for ${cleanKey}.`
    );
  };

  const handleToggleGlobalPause = async (paused: boolean, reason = '') => {
    await adminPost('/api/admin/global-pause', {
      paused,
      reason:
        reason ||
        (paused ? 'Global AI generation paused by Amberfire Admin.' : ''),
    });
    setStatusMessage(paused ? 'Global AI paused.' : 'Global AI resumed.');
    void sendAdminChatMessage(
      paused ? `[ALERT] Global AI generation PAUSED (${reason || 'Manual emergency stop'})` : '[ACTION] Global AI generation RESUMED',
      paused ? 'alert' : 'action',
      adminName
    ).catch(() => {});
  };

  const runCliCommand = async (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    appendLines([{ kind: 'cmd', text: `admin@amberfire:~$ ${trimmed}` }]);
    setCmdHistory((prev) => [trimmed, ...prev.filter((c) => c !== trimmed)].slice(0, 40));
    setHistoryIdx(-1);

    const normalized = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
    const parts = normalized.split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();
    const arg1 = parts[1] || '';
    const restText = parts.slice(2).join(' ');

    try {
      switch (cmd) {
        case 'activity': {
          const target = restText.trim().replace(/^["']|["']$/g, '');
          if (!target) {
            appendLines([{ kind: 'err', text: 'Usage: activity <name, email, or uid>' }]);
          } else {
            await runCliCommand(`atom u- check user(${target})`);
          }
          break;
        }
        case 'help':
        case '?':
          appendLines(
            buildCommandDocLines('Available Admin Commands (what each command does):', [
              {
                cmd: 'atom help',
                desc: 'Shows all git-style `atom` commands with a clear explanation underneath each command.',
              },
              {
                cmd: 'atom u- check user(<username>)',
                desc: 'Inspects a specific user’s recent AI queries, AI responses, saved chats, age group, and PSD flags.',
              },
              {
                cmd: 'atom activity <name, email, or uid>',
                desc: 'Shortcut for checking one selected user’s latest AI activity and saved chat history.',
              },
              {
                cmd: 'atom u- all check / atom u- all check/.(random)',
                desc: 'Audits recent history across all tracked users, or shuffles them into a random audit sample.',
              },
              {
                cmd: 'web band/width',
                desc: 'Displays live server-wide and per-user inbound/outbound web bandwidth, payload averages, and browser link speed.',
              },
              {
                cmd: 'web u- atom -1',
                desc: 'Checks the latest 1 (-1) active user’s web bandwidth, bytes in/out, response latency, and last request (-N or all supported).',
              },
              {
                cmd: '/status',
                desc: 'Checks server uptime, total AI requests, active cooldown breaks, suspensions, and PSD report counts.',
              },
              {
                cmd: '/users',
                desc: 'Lists all active & flagged users currently tracked in live server telemetry.',
              },
              {
                cmd: '/psd list | /psd pending | /psd high',
                desc: 'Inspects the Atomic PSD security queue (all, pending review, or high severity).',
              },
              {
                cmd: '/psd resolve <id> <safe|issue|dismiss>',
                desc: 'Marks an Atomic PSD security report as reviewed safe, confirmed issue, or dismissed.',
              },
              {
                cmd: '/shutdown <userKey> [reason]',
                desc: 'Immediately shuts down AI access for a suspicious or abusive user key.',
              },
              {
                cmd: '/restore <userKey>',
                desc: 'Restores AI access for a previously shut-down user.',
              },
              {
                cmd: '/break <userKey> [secs]',
                desc: 'Places a temporary AI cooldown break (default 60s) on a specific user.',
              },
              {
                cmd: '/clearbreak <userKey>',
                desc: 'Removes an active AI cooldown break from a user immediately.',
              },
              {
                cmd: '/globalpause on|off [reason]',
                desc: 'Emergency-pauses or resumes all Amberfire AI generation routes globally.',
              },
              {
                cmd: '/leaderboard | /lb reset <userId>',
                desc: 'Views the top 10 Games Arena players or resets a player’s leaderboard record.',
              },
              {
                cmd: '/shifts | /clockin <area> [mins]',
                desc: 'Lists shared admin monitor shifts or clocks you in to a live watch shift.',
              },
              {
                cmd: '/announce <message>',
                desc: 'Broadcasts an alert message into Admin Team Chat for all verified admins.',
              },
              {
                cmd: '/goto <section> | /app',
                desc: 'Switches out of the Admin Console into any live Amberfire app page.',
              },
              {
                cmd: '/resettelemetry | /clear',
                desc: 'Resets server telemetry & bandwidth counters, or clears the terminal screen.',
              },
            ])
          );
          break;

        case 'web': {
          const webSub = (arg1 || 'help').toLowerCase();
          const fullTail = parts.slice(1).join(' ').trim();

          if (webSub === 'help' || webSub === '--help' || webSub === '-h') {
            appendLines(
              buildCommandDocLines('web — Live Web Bandwidth & User Transfer Monitor:', [
                {
                  cmd: 'web band/width',
                  desc: 'Shows live server inbound/outbound bytes, total web transfer, average payload size, browser link speed, and per-user bandwidth.',
                },
                {
                  cmd: 'web u- atom -1',
                  desc: 'Inspects the latest 1 (-1) active user’s web bandwidth (bytes in/out), latency, route, and most recent request.',
                },
                {
                  cmd: 'web u- atom -5 | web u- atom all',
                  desc: 'Audits web bandwidth for the latest N active users or all tracked users.',
                },
              ])
            );
            break;
          }

          if (
            webSub === 'band/width' ||
            webSub === 'bandwidth' ||
            webSub === 'bw' ||
            /^band\/?width$/i.test(webSub)
          ) {
            const latest = await fetchAdminTelemetry(true);
            const st = serverStatsRef.current;
            const totalIn = st.totalBytesIn;
            const totalOut = st.totalBytesOut;
            const combined = totalIn + totalOut;
            const avgBytes = st.totalWebRequests > 0 ? combined / st.totalWebRequests : 0;

            const navConn = (
              navigator as Navigator & {
                connection?: { effectiveType?: string; downlink?: number; rtt?: number };
              }
            ).connection;
            const linkInfo = navConn
              ? `Link: ${navConn.effectiveType || 'unknown'} · Downlink: ${navConn.downlink ?? '?'} Mbps · RTT: ${navConn.rtt ?? '?'} ms`
              : 'Client link speed metrics unavailable in this browser; showing live server byte telemetry.';

            const sortedUsers = [...latest].sort(
              (a, b) => (b.bytesIn || 0) + (b.bytesOut || 0) - ((a.bytesIn || 0) + (a.bytesOut || 0))
            );

            const outLines: Array<Omit<TerminalLine, 'id'>> = [
              {
                kind: 'out',
                text: `WEB BAND/WIDTH — Total Transfer: ${formatBytes(combined)} (In: ${formatBytes(totalIn)} | Out: ${formatBytes(totalOut)})`,
              },
              {
                kind: 'out',
                text: `Requests: ${st.totalWebRequests} web (${st.totalAiRequests} AI) | Avg Payload/Req: ${formatBytes(avgBytes)} | Uptime: ${st.uptimeSec}s`,
              },
              { kind: 'out', text: linkInfo },
            ];

            if (sortedUsers.length === 0) {
              outLines.push({
                kind: 'warn',
                text: 'No per-user web transfer recorded yet since server boot.',
              });
            } else {
              for (const u of sortedUsers.slice(0, 10)) {
                const uIn = u.bytesIn || 0;
                const uOut = u.bytesOut || 0;
                outLines.push({
                  kind: 'out',
                  text: `  ${u.userName} (${u.userKey}) · Total: ${formatBytes(uIn + uOut)} (In ${formatBytes(uIn)} / Out ${formatBytes(uOut)}) · Last: ${u.lastDurationMs ?? 0}ms · ${u.lastRoute}`,
                });
              }
            }
            appendLines(outLines);
            break;
          }

          if (webSub === 'u-' || webSub === 'u' || webSub === 'user-') {
            const latest = await fetchAdminTelemetry(true);
            const sorted = [...latest].sort((a, b) => b.lastSeenMs - a.lastSeenMs);
            const countMatch = fullTail.match(/-(\d+)/);
            const wantsAll = /\ball\b/i.test(fullTail);
            const takeCount = wantsAll ? sorted.length : countMatch ? Math.max(1, Math.min(20, Number(countMatch[1]))) : 1;

            const userFilter = fullTail
              .replace(/\bu-?\b/gi, ' ')
              .replace(/\buser-?\b/gi, ' ')
              .replace(/\batom\b/gi, ' ')
              .replace(/\ball\b/gi, ' ')
              .replace(/-\d+/g, ' ')
              .trim()
              .toLowerCase();

            const filtered = userFilter
              ? sorted.filter(
                  (u) =>
                    u.userName.toLowerCase().includes(userFilter) ||
                    u.userKey.toLowerCase().includes(userFilter)
                )
              : sorted;

            const picked = filtered.slice(0, takeCount);
            if (picked.length === 0) {
              appendLines([
                {
                  kind: 'warn',
                  text: userFilter
                    ? `web u- atom -${takeCount}: no active user matched "${userFilter}".`
                    : 'web u- atom -1: no live user bandwidth transfers recorded yet since server boot.',
                },
              ]);
              break;
            }

            const outLines: Array<Omit<TerminalLine, 'id'>> = [
              {
                kind: 'out',
                text: `web u- atom ${wantsAll ? 'all' : `-${takeCount}`} — Latest ${picked.length} user bandwidth profile(s):`,
              },
            ];

            for (const u of picked) {
              const uIn = u.bytesIn || 0;
              const uOut = u.bytesOut || 0;
              const latestHist = u.recentHistory?.[0];
              outLines.push({
                kind: u.suspended ? 'err' : u.misuseFlags > 0 ? 'warn' : 'out',
                text: `  @ ${u.userName} (${u.userKey}) · Age Group: ${u.ageGroup || 'Unknown'} · Seen ${formatAgo(u.lastSeenMs)}`,
              });
              outLines.push({
                kind: 'out',
                text: `    Total Bandwidth: ${formatBytes(uIn + uOut)} (In: ${formatBytes(uIn)} | Out: ${formatBytes(uOut)}) across ${u.requestCount} reqs`,
              });
              outLines.push({
                kind: 'out',
                text: `    Latest (-1) Req: ${u.lastRoute} · In ${formatBytes(u.lastBytesIn || 0)} / Out ${formatBytes(u.lastBytesOut || 0)} · Latency ${u.lastDurationMs || 0}ms`,
              });
              if (latestHist) {
                outLines.push({
                  kind: 'out',
                  text: `    Latest (-1) Exchange: Q: "${latestHist.userQuery.slice(0, 100)}" -> AI: "${latestHist.aiResponse.slice(0, 100)}"`,
                });
              }
            }
            appendLines(outLines);
            break;
          }

          appendLines([
            {
              kind: 'err',
              text: `Unknown web subcommand "${webSub}". Type \`web help\` to see web band/width and web u- atom -1.`,
            },
          ]);
          break;
        }

        case 'atom': {
          const sub = (arg1 || 'help').toLowerCase();
          const atomRest = parts.slice(2).join(' ').trim();

          if (sub === 'help' || sub === '--help' || sub === '-h') {
            appendLines(
              buildCommandDocLines('atom — Amberfire Git-Style Operations CLI (what each command does):', [
                {
                  cmd: 'atom status',
                  desc: 'Shows working tree state: server uptime, AI Gateway status, pending Atomic PSD count, and active monitor shifts.',
                },
                {
                  cmd: 'atom log [count]',
                  desc: 'Displays a chronological commit-style feed of recent AI queries/responses, PSD reports, and Admin actions.',
                },
                {
                  cmd: 'atom u- check user(<username>)',
                  desc: 'Inspects a specific user’s recent AI queries, AI responses, saved Firestore chats, age group, and PSD flags.',
                },
                {
                  cmd: 'atom activity <name, email, or uid>',
                  desc: 'Shortcut for checking one selected user’s latest AI activity and saved chat history.',
                },
                {
                  cmd: 'atom u- all check',
                  desc: 'Audits recent history across all active and saved users sorted by latest activity.',
                },
                {
                  cmd: 'atom u- all check/.(random)',
                  desc: 'Randomly shuffles tracked users and samples their recent queries, responses, and safety status.',
                },
                {
                  cmd: 'web band/width',
                  desc: 'Displays live server-wide and per-user inbound/outbound web bandwidth and link diagnostics.',
                },
                {
                  cmd: 'web u- atom -1',
                  desc: 'Checks the latest 1 (-1) active user’s web bandwidth, bytes in/out, latency, and most recent request.',
                },
                {
                  cmd: 'atom branch',
                  desc: 'Lists all available Amberfire app sections you can switch to.',
                },
                {
                  cmd: 'atom checkout <section>',
                  desc: 'Switches straight into a real app section (chat, code, games, work, connect, family, roasts, themes).',
                },
                {
                  cmd: 'atom diff',
                  desc: 'Shows the delta between pending vs. resolved PSD reports and active vs. cooling-down users.',
                },
                {
                  cmd: 'atom show <reportId|userKey|username>',
                  desc: 'Prints the full inspection card (age group, query, AI response, status) for a PSD report or live user.',
                },
                {
                  cmd: 'atom blame',
                  desc: 'Ranks users with the highest misuse flags, rate cooldown hits, and suspensions.',
                },
                {
                  cmd: 'atom tag [all|pending|high|safe|issue]',
                  desc: 'Filters Atomic PSD security reports by severity or review status tag.',
                },
                {
                  cmd: 'atom commit -m "<note>"',
                  desc: 'Posts an official [ATOM COMMIT] action entry directly into Admin Team Chat.',
                },
                {
                  cmd: 'atom stash [note]',
                  desc: 'Reads your Admin Focus Pad scratchpad or appends a quick note to it.',
                },
                {
                  cmd: 'atom reset <userKey>',
                  desc: 'Restores a shut-down user and clears any active AI demand cooldowns.',
                },
                {
                  cmd: 'atom clean | atom init',
                  desc: 'Resets server telemetry & bandwidth counters (`clean`) or refreshes live telemetry sync (`init`).',
                },
              ])
            );
            break;
          }

          if (sub === 'web' || sub === 'bandwidth' || sub === 'band/width') {
            const mapped =
              sub === 'web'
                ? `web ${atomRest || 'band/width'}`
                : 'web band/width';
            await runCliCommand(mapped);
            break;
          }

          if (sub === 'activity' || sub === 'user') {
            const target = atomRest.trim().replace(/^["']|["']$/g, '');
            if (!target) {
              appendLines([{ kind: 'err', text: 'Usage: atom activity <name, email, or uid>' }]);
            } else {
              await runCliCommand(`atom u- check user(${target})`);
            }
            break;
          }

          if (sub === 'init' || sub === 'fetch' || sub === 'pull') {
            const latest = await fetchAdminTelemetry(true);
            appendLines([
              {
                kind: 'out',
                text: `Initialized & synced Amberfire atom workspace (${latest.length} live user nodes, ${securityReports.length} PSD records).`,
              },
            ]);
            break;
          }

          if (sub === 'status') {
            const latest = await fetchAdminTelemetry(true);
            const activeShiftsCount = adminShifts.filter((s) => s.status === 'active').length;
            const pendingCount = securityReports.filter((r) => r.status === 'pending_review').length;
            const highCount = securityReports.filter((r) => r.severity === 'high').length;
            appendLines([
              { kind: 'out', text: `On branch amberfire/${APP_VERSION} · Admin: ${adminEmail}` },
              {
                kind: globalAiPaused.paused ? 'err' : 'out',
                text: `AI Gateway: ${globalAiPaused.paused ? `PAUSED (${globalAiPaused.reason})` : 'LIVE'} | Requests: ${serverStats.totalAiRequests} | Uptime: ${serverStats.uptimeSec}s`,
              },
              {
                kind: pendingCount > 0 || highCount > 0 ? 'warn' : 'out',
                text: `Atomic PSD: ${pendingCount} pending review (${highCount} high severity, ${securityReports.length} total) | Live Users: ${latest.length} | Active Breaks: ${serverStats.activeRests} | Suspensions: ${Math.max(serverStats.suspendedCount, activeSuspensions.length)} | Active Shifts: ${activeShiftsCount}`,
              },
            ]);
            break;
          }

          if (sub === 'log') {
            const maxItems = Math.max(3, Math.min(30, Number(parts[2]) || 12));
            const latest = await fetchAdminTelemetry(true);
            const commits: Array<{ atMs: number; kind: TerminalLine['kind']; text: string }> = [];

            for (const u of latest) {
              const hist = u.recentHistory && u.recentHistory.length > 0
                ? u.recentHistory
                : (u.lastUserQuery || u.lastAiResponse)
                ? [
                    {
                      atMs: u.lastSeenMs,
                      route: u.lastRoute,
                      ageGroup: u.ageGroup || 'Unknown',
                      userQuery: u.lastUserQuery || '',
                      aiResponse: u.lastAiResponse || '',
                      flagSummary: u.lastFlagSummary,
                    },
                  ]
                : [];
              for (const h of hist.slice(0, 4)) {
                const hash = Math.abs(h.atMs).toString(16).slice(-7);
                commits.push({
                  atMs: h.atMs,
                  kind: h.flagSummary ? 'warn' : 'out',
                  text: `commit ${hash} [AI · ${u.userName} · ${h.ageGroup}] (${formatAgo(h.atMs)}) Q: "${h.userQuery.slice(0, 90)}" -> A: "${h.aiResponse.slice(0, 90)}"${h.flagSummary ? ` [${h.flagSummary}]` : ''}`,
                });
              }
            }

            for (const r of securityReports.slice(0, 10)) {
              commits.push({
                atMs: r.createdAtMs,
                kind: r.severity === 'high' ? 'err' : 'warn',
                text: `commit ${r.id.slice(-7)} [PSD:${r.severity.toUpperCase()}] ${r.reporterName} (${r.ageGroup || 'Unknown'}) · ${r.summary}${r.userQuery ? ` | Q: "${r.userQuery.slice(0, 70)}"` : ''}`,
              });
            }

            for (const m of adminChatMessages.slice(-6)) {
              commits.push({
                atMs: m.createdAtMs,
                kind: 'out',
                text: `commit ${m.id.slice(-7)} [ADMIN:${m.tag.toUpperCase()}] ${m.senderName}: ${m.text.slice(0, 100)}`,
              });
            }

            commits.sort((a, b) => b.atMs - a.atMs);
            if (commits.length === 0) {
              appendLines([{ kind: 'warn', text: 'No recent atom commit history recorded yet.' }]);
            } else {
              appendLines(commits.slice(0, maxItems).map(({ kind, text }) => ({ kind, text })));
            }
            break;
          }

          if (sub === 'u-' || sub === 'user-' || sub === 'u') {
            const rawTail = atomRest;
            const isRandom = /(\.?\/?\(?random\)?|--random|\brandom\b)/i.test(rawTail);
            const isAll = /\ball\b/i.test(rawTail) && !/user\([^)]+\)/i.test(rawTail);

            let targetUser = '';
            const parenMatch = rawTail.match(/user\(([^)]+)\)/i);
            if (parenMatch) {
              targetUser = parenMatch[1].trim();
            } else if (!isAll) {
              const cleaned = rawTail
                .replace(/\.?\/?\(?random\)?/gi, ' ')
                .replace(/--random/gi, ' ')
                .replace(/\bcheck\b/gi, ' ')
                .replace(/\buser\b/gi, ' ')
                .replace(/[()]/g, ' ')
                .trim();
              targetUser = cleaned;
            }

            if (!isAll && !targetUser && !isRandom) {
              appendLines([
                {
                  kind: 'err',
                  text: 'Usage: atom u- check user(<username>) | atom u- all check | atom u- all check/.(random)',
                },
              ]);
              break;
            }

            const effectiveAll = isAll || (!targetUser && isRandom);
            const [latestTelemetry, firestoreUsers] = await Promise.all([
              fetchAdminTelemetry(true),
              loadAdminUsersAndRecentHistory({
                target: effectiveAll ? undefined : targetUser,
                all: effectiveAll,
                random: isRandom,
                maxUsers: effectiveAll ? 10 : 5,
              }).catch(() => []),
            ]);

            type MergedUserAudit = {
              key: string;
              name: string;
              ageGroup: string;
              status: string;
              statsLine: string;
              historyLines: Array<{ kind: TerminalLine['kind']; text: string }>;
            };

            const mergedMap = new Map<string, MergedUserAudit>();
            const upsertAudit = (key: string, init: Partial<MergedUserAudit>) => {
              const normKey = key.trim();
              const existing = mergedMap.get(normKey);
              if (existing) {
                if (init.name && existing.name === existing.key) existing.name = init.name;
                if (init.ageGroup && existing.ageGroup === 'Unknown') existing.ageGroup = init.ageGroup;
                if (init.status) existing.status = init.status;
                if (init.statsLine) existing.statsLine = `${existing.statsLine} | ${init.statsLine}`.replace(/^ \| /, '');
                if (init.historyLines) existing.historyLines.push(...init.historyLines);
                return;
              }
              mergedMap.set(normKey, {
                key: normKey,
                name: init.name || normKey,
                ageGroup: init.ageGroup || 'Unknown',
                status: init.status || 'ACTIVE',
                statsLine: init.statsLine || '',
                historyLines: init.historyLines ? [...init.historyLines] : [],
              });
            };

            const matchesTarget = (candidates: Array<string | undefined>) => {
              if (effectiveAll) return true;
              const needle = targetUser.toLowerCase();
              return candidates.some((c) => c && c.toLowerCase().includes(needle));
            };

            for (const u of latestTelemetry) {
              const bareKey = u.userKey.replace(/^uid:/, '');
              if (!matchesTarget([u.userName, u.userKey, bareKey])) continue;
              const hist = u.recentHistory && u.recentHistory.length > 0
                ? u.recentHistory
                : (u.lastUserQuery || u.lastAiResponse)
                ? [
                    {
                      atMs: u.lastSeenMs,
                      route: u.lastRoute,
                      ageGroup: u.ageGroup || 'Unknown',
                      userQuery: u.lastUserQuery || '',
                      aiResponse: u.lastAiResponse || '',
                      flagSummary: u.lastFlagSummary,
                    },
                  ]
                : [];
              upsertAudit(bareKey, {
                name: u.userName,
                ageGroup: u.ageGroup || (u.isGuest ? 'Guest (18+)' : 'Unknown'),
                status: u.suspended ? 'SHUT DOWN' : u.restUntilMs > Date.now() ? 'RESTING' : 'ACTIVE',
                statsLine: `reqs=${u.requestCount}, cooldowns=${u.rateRestHits}, flags=${u.misuseFlags}`,
                historyLines: hist.slice(0, effectiveAll ? 3 : 8).map((h) => ({
                  kind: (h.flagSummary ? 'warn' : 'out') as TerminalLine['kind'],
                  text: `    [Live ${formatAgo(h.atMs)} · ${h.route}] Q: "${h.userQuery.slice(0, 140)}" -> AI: "${h.aiResponse.slice(0, 140)}"${h.flagSummary ? ` (${h.flagSummary})` : ''}`,
                })),
              });
            }

            for (const fsUser of firestoreUsers) {
              if (!matchesTarget([fsUser.displayName, fsUser.email, fsUser.uid])) continue;
              const fsLines: Array<{ kind: TerminalLine['kind']; text: string }> = [];
              for (const c of fsUser.chats.slice(0, effectiveAll ? 2 : 4)) {
                fsLines.push({
                  kind: 'out',
                  text: `    [Saved Chat "${c.title}" · ${c.mode}${c.updatedAtMs ? ` · ${formatAgo(c.updatedAtMs)}` : ''}]`,
                });
                for (const turn of c.recentTurns.slice(0, effectiveAll ? 2 : 4)) {
                  fsLines.push({
                    kind: 'out',
                    text: `      ${turn.role === 'user' ? 'User' : 'AI'}: "${turn.text.replace(/\s+/g, ' ').slice(0, 130)}"`,
                  });
                }
              }
              upsertAudit(fsUser.uid, {
                name: fsUser.displayName,
                ageGroup: fsUser.ageGroup,
                statsLine: `games=${fsUser.gamesPlayed} (${fsUser.gamesWon}W), roasts=${fsUser.roastsGenerated}`,
                historyLines: fsLines,
              });
            }

            for (const rep of securityReports) {
              const bareUid = rep.reporterUid.replace(/^uid:/, '');
              if (!matchesTarget([rep.reporterName, rep.reporterUid, bareUid])) continue;
              upsertAudit(bareUid || rep.reporterName, {
                name: rep.reporterName,
                ageGroup: rep.ageGroup || 'Unknown',
                historyLines: [
                  {
                    kind: rep.severity === 'high' ? 'err' : 'warn',
                    text: `    [PSD ${rep.severity.toUpperCase()} · ${formatAgo(rep.createdAtMs)}] ${rep.summary}${
                      rep.userQuery ? ` | Q: "${rep.userQuery.slice(0, 110)}"` : ''
                    }${rep.aiResponse ? ` | AI: "${rep.aiResponse.slice(0, 110)}"` : ''}`,
                  },
                ],
              });
            }

            let results = Array.from(mergedMap.values());
            if (isRandom && results.length > 1) {
              results = [...results];
              for (let i = results.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [results[i], results[j]] = [results[j], results[i]];
              }
            }

            if (results.length === 0) {
              appendLines([
                {
                  kind: 'warn',
                  text: effectiveAll
                    ? 'atom u-: no live telemetry, saved chats, or PSD history found yet.'
                    : `atom u- check: no history matched user "${targetUser}". Try "atom u- all check" or "atom u- all check/.(random)".`,
                },
              ]);
              break;
            }

            const displayed = effectiveAll ? results.slice(0, isRandom ? 5 : 10) : results.slice(0, 5);
            const outLines: Array<Omit<TerminalLine, 'id'>> = [
              {
                kind: 'out',
                text: effectiveAll
                  ? isRandom
                    ? `atom u- all check/.(random) — Sampled ${displayed.length} of ${results.length} users (random audit):`
                    : `atom u- all check — Auditing ${displayed.length} of ${results.length} tracked users:`
                  : `atom u- check user(${targetUser}) — Found ${results.length} matching user record(s):`,
              },
            ];

            for (const entry of displayed) {
              outLines.push({
                kind: entry.status === 'SHUT DOWN' ? 'err' : 'out',
                text: `  @ ${entry.name} (${entry.key}) · Age Group: ${entry.ageGroup} · [${entry.status}]${
                  entry.statsLine ? ` · ${entry.statsLine}` : ''
                }`,
              });
              if (entry.historyLines.length === 0) {
                outLines.push({ kind: 'out', text: '    (No recent chat turns recorded yet)' });
              } else {
                outLines.push(...entry.historyLines.slice(0, effectiveAll ? 4 : 10));
              }
            }
            appendLines(outLines);
            break;
          }

          if (sub === 'branch') {
            appendLines([
              { kind: 'out', text: '* admin-console (current)' },
              { kind: 'out', text: '  chat  |  code  |  games  |  work  |  connect  |  family  |  roasts  |  themes' },
              { kind: 'out', text: 'Use `atom checkout <section>` to switch branches.' },
            ]);
            break;
          }

          if (sub === 'checkout') {
            const validSections: AppSection[] = [
              'chat',
              'code',
              'roasts',
              'games',
              'work',
              'connect',
              'family',
              'themes',
            ];
            const target = (parts[2] || '').toLowerCase() as AppSection;
            if (!validSections.includes(target)) {
              appendLines([
                { kind: 'err', text: `Usage: atom checkout <${validSections.join('|')}>` },
              ]);
              break;
            }
            onSwitchToRealApp(target);
            break;
          }

          if (sub === 'diff') {
            const latest = await fetchAdminTelemetry(true);
            const pending = securityReports.filter((r) => r.status === 'pending_review').length;
            const resolved = securityReports.length - pending;
            const resting = latest.filter((u) => u.restUntilMs > Date.now()).length;
            const flagged = latest.filter((u) => u.misuseFlags > 0).length;
            appendLines([
              { kind: 'out', text: `diff --atom amberfire/safety` },
              { kind: pending > 0 ? 'warn' : 'out', text: `- Pending Atomic PSD: ${pending} | + Resolved PSD: ${resolved}` },
              { kind: flagged > 0 ? 'warn' : 'out', text: `- Flagged Users: ${flagged} | - Cooling Down: ${resting} | + Total Live Nodes: ${latest.length}` },
              { kind: globalAiPaused.paused ? 'err' : 'out', text: `Gateway Diff: ${globalAiPaused.paused ? '- PAUSED' : '+ RUNNING'}` },
            ]);
            break;
          }

          if (sub === 'show') {
            const needle = (parts[2] || '').trim().toLowerCase();
            if (!needle) {
              appendLines([{ kind: 'err', text: 'Usage: atom show <reportId|userKey|username>' }]);
              break;
            }
            const rep = securityReports.find(
              (r) =>
                r.id.toLowerCase().includes(needle) ||
                r.reporterUid.toLowerCase().includes(needle) ||
                r.reporterName.toLowerCase().includes(needle)
            );
            const latest = await fetchAdminTelemetry(true);
            const user = latest.find(
              (u) =>
                u.userKey.toLowerCase().includes(needle) ||
                u.userName.toLowerCase().includes(needle)
            );
            if (!rep && !user) {
              appendLines([{ kind: 'warn', text: `No report or user matched "${needle}".` }]);
              break;
            }
            const out: Array<Omit<TerminalLine, 'id'>> = [];
            if (rep) {
              out.push({
                kind: rep.severity === 'high' ? 'err' : 'out',
                text: `PSD Report ${rep.id} [${rep.status}] · ${rep.reporterName} (${rep.ageGroup || 'Unknown'}) · ${rep.summary}`,
              });
              if (rep.userQuery) out.push({ kind: 'out', text: `  User Query: ${rep.userQuery}` });
              if (rep.aiResponse) out.push({ kind: 'out', text: `  AI Response: ${rep.aiResponse}` });
            }
            if (user) {
              out.push({
                kind: user.misuseFlags > 0 ? 'warn' : 'out',
                text: `Live Node ${user.userName} (${user.userKey}) · Age Group: ${user.ageGroup || 'Unknown'} · reqs=${user.requestCount}, flags=${user.misuseFlags}`,
              });
              if (user.lastUserQuery) out.push({ kind: 'out', text: `  Last Query: ${user.lastUserQuery}` });
              if (user.lastAiResponse) out.push({ kind: 'out', text: `  Last AI: ${user.lastAiResponse}` });
            }
            appendLines(out);
            break;
          }

          if (sub === 'blame') {
            const latest = await fetchAdminTelemetry(true);
            const offenders = [...latest]
              .filter((u) => u.misuseFlags > 0 || u.rateRestHits > 0 || u.suspended)
              .sort((a, b) => b.misuseFlags - a.misuseFlags || b.rateRestHits - a.rateRestHits);
            if (offenders.length === 0) {
              appendLines([{ kind: 'out', text: 'atom blame: clean slate — 0 flagged or rate-limited users right now.' }]);
            } else {
              appendLines(
                offenders.slice(0, 12).map((u) => ({
                  kind: u.suspended || u.misuseFlags > 0 ? 'err' : 'warn',
                  text: `${u.userName} (${u.userKey}) · ${u.ageGroup || 'Unknown'} — flags=${u.misuseFlags}, rests=${u.rateRestHits}${u.suspended ? ' [SHUT DOWN]' : ''} · ${u.lastFlagSummary || 'Rate limit hit'}`,
                }))
              );
            }
            break;
          }

          if (sub === 'tag') {
            const filterTag = (parts[2] || 'all').toLowerCase();
            const list = securityReports.filter((r) => {
              if (filterTag === 'high') return r.severity === 'high';
              if (filterTag === 'pending') return r.status === 'pending_review';
              if (filterTag === 'safe') return r.status === 'reviewed_safe';
              if (filterTag === 'issue') return r.status === 'confirmed_issue';
              return true;
            });
            if (list.length === 0) {
              appendLines([{ kind: 'out', text: `atom tag (${filterTag}): 0 matching PSD reports.` }]);
            } else {
              appendLines(
                list.slice(0, 12).map((r) => ({
                  kind: r.severity === 'high' ? 'err' : 'out',
                  text: `[tag:${r.severity}/${r.status}] ${r.id} · ${r.reporterName} (${r.ageGroup || 'Unknown'}) · ${r.summary}`,
                }))
              );
            }
            break;
          }

          if (sub === 'commit') {
            const note = atomRest.replace(/^-m\s+/i, '').replace(/^["']|["']$/g, '').trim();
            if (!note) {
              appendLines([{ kind: 'err', text: 'Usage: atom commit -m "<audit message>"' }]);
              break;
            }
            await sendAdminChatMessage(`[ATOM COMMIT] ${note}`, 'action', adminName);
            appendLines([{ kind: 'out', text: `[main ${Date.now().toString(16).slice(-6)}] ${note}` }]);
            break;
          }

          if (sub === 'stash') {
            if (!atomRest) {
              appendLines([
                {
                  kind: 'out',
                  text: adminNotes.trim()
                    ? `Focus Pad Stash: ${adminNotes.trim()}`
                    : 'Focus Pad Stash is empty. Run `atom stash <note>` to save one.',
                },
              ]);
            } else {
              setAdminNotes((prev) => (prev.trim() ? `${prev.trim()}\n[atom stash] ${atomRest}` : `[atom stash] ${atomRest}`));
              appendLines([{ kind: 'out', text: `Saved note to Admin Focus Pad stash.` }]);
            }
            break;
          }

          if (sub === 'reset') {
            const targetKey = (parts[2] || '').trim();
            if (!targetKey) {
              appendLines([{ kind: 'err', text: 'Usage: atom reset <userKey>' }]);
              break;
            }
            await handleRestoreUser(targetKey);
            await handleSetUserBreak(targetKey, 0);
            appendLines([{ kind: 'out', text: `Reset complete: restored ${targetKey} & cleared AI breaks.` }]);
            break;
          }

          if (sub === 'clean') {
            await adminPost('/api/admin/reset-telemetry', {});
            appendLines([{ kind: 'out', text: 'Cleaned server AI telemetry and cooldown counters.' }]);
            break;
          }

          appendLines([
            { kind: 'err', text: `Unknown atom subcommand "${sub}". Type \`atom help\` for available commands.` },
          ]);
          break;
        }

        case 'clear':
          setTerminalLines([]);
          break;

        case 'status':
          await fetchAdminTelemetry(true);
          appendLines([
            {
              kind: 'out',
              text: `Uptime: ${serverStats.uptimeSec}s | Total AI Requests: ${serverStats.totalAiRequests} | Active Breaks: ${serverStats.activeRests} | Suspensions: ${Math.max(serverStats.suspendedCount, suspendedUsers.filter((u) => u.status === 'suspended').length)} | Global Pause: ${globalAiPaused.paused ? 'ON' : 'OFF'}`,
            },
            {
              kind: 'out',
              text: `Atomic PSD Reports: ${securityReports.length} total (${securityReports.filter((r) => r.status === 'pending_review').length} pending) | Leaderboard Players: ${leaderboard.length}`,
            },
          ]);
          break;

        case 'users':
          await fetchAdminTelemetry(true);
          if (telemetryUsers.length === 0) {
            appendLines([{ kind: 'warn', text: 'No AI traffic recorded since last server restart.' }]);
          } else {
            appendLines(
              telemetryUsers.slice(0, 15).map((u) => ({
                kind: u.misuseFlags > 0 || u.suspended ? 'warn' : 'out',
                text: `${u.userKey} (${u.userName}) — reqs=${u.requestCount}, rests=${u.rateRestHits}, flags=${u.misuseFlags}${u.suspended ? ' [SHUT DOWN]' : ''}${u.lastFlagSummary ? ` · ${u.lastFlagSummary}` : ''}`,
              }))
            );
          }
          break;

        case 'psd': {
          const sub = arg1.toLowerCase() || 'list';
          if (sub === 'resolve') {
            const reportId = parts[2] || '';
            const ver = (parts[3] || '').toLowerCase();
            const statusMap: Record<string, AtomicPsdStatus> = {
              safe: 'reviewed_safe',
              issue: 'confirmed_issue',
              dismiss: 'dismissed',
            };
            const targetStatus = statusMap[ver];
            if (!reportId || !targetStatus) {
              appendLines([{ kind: 'err', text: 'Usage: /psd resolve <reportId> <safe|issue|dismiss>' }]);
              break;
            }
            await onReviewReport(reportId, targetStatus, `Resolved via Admin CLI by ${adminEmail}`);
            appendLines([{ kind: 'out', text: `Report ${reportId} marked ${targetStatus}.` }]);
            break;
          }
          const filtered = securityReports.filter((r) =>
            sub === 'high'
              ? r.severity === 'high'
              : sub === 'pending'
              ? r.status === 'pending_review'
              : true
          );
          if (filtered.length === 0) {
            appendLines([{ kind: 'out', text: `No Atomic PSD reports match "${sub}".` }]);
          } else {
            appendLines(
              filtered.slice(0, 12).map((r) => ({
                kind: r.severity === 'high' ? 'err' : 'out',
                text: `[${r.severity.toUpperCase()}] ${r.id} · ${r.reporterName} (${r.ageGroup || 'Unknown'}) · ${r.status} · ${r.summary}${
                  r.userQuery ? ` | Query: ${r.userQuery.slice(0, 120)}` : ''
                }${r.aiResponse ? ` | AI: ${r.aiResponse.slice(0, 120)}` : ''}`,
              }))
            );
          }
          break;
        }

        case 'shutdown':
          if (!arg1) {
            appendLines([{ kind: 'err', text: 'Usage: /shutdown <userKey> [reason]' }]);
            break;
          }
          await handleShutdownUser(arg1, restText || 'Shut down via Admin CLI');
          appendLines([{ kind: 'warn', text: `User ${arg1} has been SHUT DOWN.` }]);
          break;

        case 'restore':
          if (!arg1) {
            appendLines([{ kind: 'err', text: 'Usage: /restore <userKey>' }]);
            break;
          }
          await handleRestoreUser(arg1);
          appendLines([{ kind: 'out', text: `User ${arg1} restored.` }]);
          break;

        case 'break': {
          if (!arg1) {
            appendLines([{ kind: 'err', text: 'Usage: /break <userKey> [seconds]' }]);
            break;
          }
          const secs = Number(parts[2]) > 0 ? Number(parts[2]) : 60;
          await handleSetUserBreak(arg1, secs);
          appendLines([{ kind: 'warn', text: `AI cooldown (${secs}s) enforced on ${arg1}.` }]);
          break;
        }

        case 'clearbreak':
          if (!arg1) {
            appendLines([{ kind: 'err', text: 'Usage: /clearbreak <userKey>' }]);
            break;
          }
          await handleSetUserBreak(arg1, 0);
          appendLines([{ kind: 'out', text: `Cleared AI break for ${arg1}.` }]);
          break;

        case 'globalpause': {
          const toggle = arg1.toLowerCase();
          if (toggle !== 'on' && toggle !== 'off') {
            appendLines([{ kind: 'err', text: 'Usage: /globalpause on|off [reason]' }]);
            break;
          }
          await handleToggleGlobalPause(toggle === 'on', restText);
          appendLines([{ kind: 'warn', text: `Global AI Pause set to ${toggle.toUpperCase()}.` }]);
          break;
        }

        case 'leaderboard':
          if (leaderboard.length === 0) {
            appendLines([{ kind: 'out', text: 'Games Leaderboard is currently empty.' }]);
          } else {
            appendLines(
              leaderboard.slice(0, 10).map((e, i) => ({
                kind: 'out',
                text: `#${i + 1} ${e.displayName} (${e.userId}) — ${e.points} pts · ${e.wins}W/${e.losses}L/${e.draws}D · streak ${e.currentStreak}`,
              }))
            );
          }
          break;

        case 'lb':
          if (arg1.toLowerCase() === 'reset' && parts[2]) {
            await deleteLeaderboardEntryAdmin(parts[2]);
            appendLines([{ kind: 'warn', text: `Deleted leaderboard entry for ${parts[2]}.` }]);
          } else {
            appendLines([{ kind: 'err', text: 'Usage: /lb reset <userId>' }]);
          }
          break;

        case 'announce': {
          const msg = normalized.slice('announce'.length).trim();
          if (!msg) {
            appendLines([{ kind: 'err', text: 'Usage: /announce <message>' }]);
            break;
          }
          await sendAdminChatMessage(msg, 'alert', adminName);
          appendLines([{ kind: 'out', text: 'Announcement posted to Admin Team Chat.' }]);
          break;
        }

        case 'resettelemetry':
          await adminPost('/api/admin/reset-telemetry', {});
          appendLines([{ kind: 'out', text: 'Server AI telemetry and cooldown counters reset.' }]);
          break;

        case 'shifts':
          setActiveTab('shifts');
          if (adminShifts.length === 0) {
            appendLines([{ kind: 'out', text: 'No monitor shifts scheduled yet. Opened Focus Pad & Monitor Shifts tab.' }]);
          } else {
            appendLines(
              adminShifts.slice(0, 10).map((s) => ({
                kind: s.status === 'active' ? 'warn' : 'out',
                text: `[${s.status.toUpperCase()}] ${s.assignedEmail} · ${FOCUS_AREA_LABELS[s.focusArea]} · ${s.shiftDate} ${s.startTime}-${s.endTime} (${s.durationMinutes}m)`,
              }))
            );
          }
          break;

        case 'clockin': {
          const validAreas: AdminShiftFocusArea[] = [
            'atomic_psd',
            'ai_telemetry',
            'leaderboard',
            'full_watch',
            'general',
          ];
          const chosenArea = validAreas.includes(arg1 as AdminShiftFocusArea)
            ? (arg1 as AdminShiftFocusArea)
            : 'atomic_psd';
          const mins = Math.max(15, Math.min(480, Number(parts[2]) || 60));
          const now = new Date();
          const end = new Date(now.getTime() + mins * 60_000);
          const pad2 = (n: number) => String(n).padStart(2, '0');
          await createAdminShift({
            assignedEmail: adminEmail,
            adminName,
            focusArea: chosenArea,
            shiftDate: now.toISOString().slice(0, 10),
            startTime: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
            endTime: `${pad2(end.getHours())}:${pad2(end.getMinutes())}`,
            durationMinutes: mins,
            status: 'active',
            notes: 'Clocked in via Admin CLI',
          });
          setActiveTab('shifts');
          appendLines([
            {
              kind: 'out',
              text: `Clocked in (${FOCUS_AREA_LABELS[chosenArea]}, ${mins}m). Visible to all verified admins.`,
            },
          ]);
          break;
        }

        case 'app':
          onSwitchToRealApp('chat');
          break;

        case 'goto': {
          const validSections: AppSection[] = [
            'chat',
            'code',
            'roasts',
            'games',
            'work',
            'connect',
            'family',
            'themes',
          ];
          const target = arg1.toLowerCase() as AppSection;
          if (!validSections.includes(target)) {
            appendLines([
              { kind: 'err', text: `Invalid section. Choose one of: ${validSections.join(', ')}` },
            ]);
            break;
          }
          onSwitchToRealApp(target);
          break;
        }

        default:
          appendLines([
            { kind: 'err', text: `Unknown command "${cmd}". Type /help to see all commands.` },
          ]);
      }
    } catch (err) {
      appendLines([
        {
          kind: 'err',
          text: err instanceof Error ? err.message : 'Command execution failed.',
        },
      ]);
    }
  };

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = cmdInput;
    setCmdInput('');
    void runCliCommand(cmd);
  };

  const handleTerminalKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(cmdHistory.length - 1, historyIdx + 1);
      setHistoryIdx(nextIdx);
      setCmdInput(cmdHistory[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = historyIdx - 1;
      if (nextIdx < 0) {
        setHistoryIdx(-1);
        setCmdInput('');
      } else {
        setHistoryIdx(nextIdx);
        setCmdInput(cmdHistory[nextIdx] || '');
      }
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || sendingChat) return;
    setSendingChat(true);
    try {
      await sendAdminChatMessage(chatInput, chatTag, adminName);
      setChatInput('');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not send admin message.');
    } finally {
      setSendingChat(false);
    }
  };

  const filteredReports = useMemo(() => {
    return securityReports.filter((r) => {
      if (psdFilter === 'pending_review') return r.status === 'pending_review';
      if (psdFilter === 'high') return r.severity === 'high';
      return true;
    });
  }, [securityReports, psdFilter]);

  const filteredTelemetry = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return telemetryUsers;
    return telemetryUsers.filter(
      (u) =>
        u.userKey.toLowerCase().includes(q) ||
        u.userName.toLowerCase().includes(q) ||
        u.lastFlagSummary.toLowerCase().includes(q)
    );
  }, [telemetryUsers, userSearch]);

  const pendingPsdCount = useMemo(
    () => securityReports.filter((r) => r.status === 'pending_review').length,
    [securityReports]
  );

  const activeSuspensions = useMemo(
    () =>
      suspendedUsers.filter(
        (u) =>
          u.status === 'suspended' &&
          (u.expiresAtMs === null || u.expiresAtMs > suspensionClock)
      ),
    [suspendedUsers, suspensionClock]
  );

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-500 shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold font-display tracking-tight">
                Amberfire Admin &amp; Atomic PSD Command Center
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-red-500/40 text-red-500">
                VERIFIED ADMIN
              </span>
            </div>
            <p className={`text-xs ${theme.textSecondary} mt-0.5`}>
              Signed in as <strong className={theme.textPrimary}>{adminEmail}</strong> · Monitor live AI usage, shut down abusive sessions, chat with admins, and audit rankings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchAdminTelemetry(false)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingTelemetry ? 'animate-spin' : ''}`} />
            Refresh Telemetry
          </button>

          <button
            type="button"
            onClick={() =>
              void handleToggleGlobalPause(
                !globalAiPaused.paused,
                globalAiPaused.paused ? '' : 'Paused from Admin Header'
              )
            }
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 ${
              globalAiPaused.paused
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {globalAiPaused.paused ? (
              <>
                <PlayCircle className="w-4 h-4" />
                Resume All AI
              </>
            ) : (
              <>
                <PauseCircle className="w-4 h-4" />
                Pause All AI
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSwitchToRealApp('chat')}
            className={`px-4 py-2 text-xs font-bold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5`}
          >
            <span>Switch to Real Page</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-4`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
            Total AI Requests
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums mt-1">
            {serverStats.totalAiRequests.toLocaleString()}
          </div>
          <div className={`text-[11px] ${theme.textSecondary} mt-1 font-mono tabular-nums`}>
            Uptime {Math.floor(serverStats.uptimeSec / 60)}m {serverStats.uptimeSec % 60}s · BW {formatBytes(serverStats.totalBytesIn + serverStats.totalBytesOut)}
          </div>
        </div>

        <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-4`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
            Active Demand Breaks
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums mt-1 text-amber-500">
            {serverStats.activeRests}
          </div>
          <div className={`text-[11px] ${theme.textSecondary} mt-1`}>
            Per-user rate cooldowns
          </div>
        </div>

        <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-4`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
            Open Atomic PSD Flags
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums mt-1 text-red-500">
            {pendingPsdCount}
          </div>
          <div className={`text-[11px] ${theme.textSecondary} mt-1 font-mono tabular-nums`}>
            {securityReports.length} total signals
          </div>
        </div>

        <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-4`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
            Shut Down Accounts
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums mt-1">
            {Math.max(serverStats.suspendedCount, activeSuspensions.length)}
          </div>
          <div className={`text-[11px] ${theme.textSecondary} mt-1`}>
            {globalAiPaused.paused ? 'Global AI Paused' : 'Normal Global Routing'}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className={`rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs flex items-center justify-between`}>
          <span className="font-medium">{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage('')} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`inline-flex flex-wrap gap-1.5 p-1 rounded-xl border ${theme.border} ${theme.bgSurface}`}>
          {(
            [
              { id: 'commands', label: 'Commands & AI Telemetry', icon: Terminal },
              { id: 'psd', label: `Atomic PSD Monitor (${pendingPsdCount})`, icon: ShieldAlert },
              { id: 'shifts', label: `Focus Pad & Shifts (${adminShifts.filter((s) => s.status === 'active').length} live)`, icon: CalendarClock },
              { id: 'chat', label: `Admin Team Chat (${adminChatMessages.length})`, icon: MessageSquare },
              { id: 'leaderboard', label: `Leaderboard Audit (${leaderboard.length})`, icon: Trophy },
              { id: 'updates', label: 'Updates', icon: Sparkles },
              { id: 'guide', label: 'Admin Guide', icon: BookOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors ${
                  activeTab === tab.id
                    ? `${theme.accentBg} text-white`
                    : `${theme.textSecondary} hover:opacity-100`
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Jump directly to any Real Page studio */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`${theme.textSecondary} font-medium mr-1`}>Real Page:</span>
          {(['chat', 'code', 'games', 'work', 'connect', 'family'] as AppSection[]).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onSwitchToRealApp(sec)}
              className={`px-2.5 py-1 rounded-md border ${theme.border} ${theme.bgSubtle} font-medium capitalize hover:opacity-80`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: COMMANDS & TELEMETRY */}
      {activeTab === 'updates' && (
        <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
          <div>
            <div className={`text-xs font-mono ${theme.accentText}`}>{APP_RELEASE_PHASE} · {APP_VERSION}</div>
            <h3 className="text-lg font-bold font-display">{APP_RELEASE_PHASE} ATF-1.5 Updates</h3>
            <p className={`text-xs ${theme.textSecondary}`}>
              Current release notes and recommended admin follow-up.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {PHASE_ONE_FULL_UPDATES.map((category) => (
              <article key={category.id} className={`rounded-lg border ${theme.border} ${theme.bgSubtle} p-4 space-y-2`}>
                <h4 className="text-sm font-bold">{category.category}</h4>
                <p className={`text-xs ${theme.textSecondary}`}>{category.summary}</p>
                <ul className={`list-disc pl-5 space-y-1 text-xs ${theme.textSecondary}`}>
                  {category.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'guide' && (
        <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
          <div className="flex items-center gap-2">
            <BookOpen className={`w-4 h-4 ${theme.accentText}`} />
            <h3 className="text-lg font-bold font-display">Atomic PSD Admin Guide</h3>
          </div>
          <ol className={`list-decimal pl-5 space-y-2 text-sm ${theme.textSecondary}`}>
            <li>Review the signal, evidence, and any user query/AI response in the PSD queue.</li>
            <li>Choose <strong>Mark Clear</strong> when no user action is needed. It only marks the report reviewed; it does not change the account.</li>
            <li>To restrict access, set a duration in the PSD duration bar, then choose <strong>Ban User</strong>. Select no expiry for an indefinite ban; timed bans expire automatically. Maximum timed duration is 365 days.</li>
            <li>Suspicion signals are automated indicators, not proof. Review evidence before taking action.</li>
            <li>Location is never collected automatically. A user may explicitly opt in to share device location on an individual report; browser location may use GPS/satellite or other device sources.</li>
          </ol>
        </section>
      )}

      {activeTab === 'commands' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Interactive CLI Terminal */}
          <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 overflow-hidden shadow-xl">
            <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-mono font-semibold text-amber-400">
                <Terminal className="w-4 h-4" />
                <span>AMBERFIRE ADMIN CLI</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">Type atom help, web help, or /help · ↑/↓ History</span>
            </div>

            <div className="p-4 h-80 overflow-y-auto font-mono text-xs space-y-1.5">
              {terminalLines.map((line) => (
                <div
                  key={line.id}
                  className={`whitespace-pre-wrap break-words ${
                    line.kind === 'cmd'
                      ? 'text-amber-400 font-bold'
                      : line.kind === 'err'
                      ? 'text-red-400'
                      : line.kind === 'warn'
                      ? 'text-yellow-300'
                      : 'text-slate-200'
                  }`}
                >
                  {line.text}
                </div>
              ))}
              <div ref={terminalEndRef} />
            </div>

            <form
              onSubmit={handleTerminalSubmit}
              className="border-t border-slate-800 px-4 py-2.5 bg-slate-900/90 flex items-center gap-2"
            >
              <span className="font-mono text-xs text-amber-400 font-bold">$</span>
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                onKeyDown={handleTerminalKeyDown}
                placeholder="atom activity <name>, web band/width, atom u- all check..."
                className="flex-1 bg-transparent font-mono text-xs text-white focus:outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-mono font-bold rounded bg-amber-500 text-slate-950 hover:bg-amber-400"
              >
                Run
              </button>
            </form>
          </div>

          {/* Quick Command Deck + Direct Shutdown Form */}
          <div className="xl:col-span-5 space-y-4">
            <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
              <h3 className="text-sm font-bold font-display">Quick Command Deck</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'atom status', desc: 'Shows uptime, AI status & PSD counts' },
                  { label: 'atom log', desc: 'Lists recent AI & PSD commit feed' },
                  { label: 'atom activity <user>', desc: 'Check one selected user’s recent activity' },
                  { label: 'atom u- all check', desc: 'Audits recent history for all users' },
                  { label: 'atom u- all check/.(random)', desc: 'Samples a random user history audit' },
                  { label: 'web band/width', desc: 'Shows server & user web bandwidth' },
                  { label: 'web u- atom -1', desc: 'Checks latest 1 (-1) user bandwidth' },
                  { label: 'atom blame', desc: 'Ranks top flagged & cooling users' },
                  { label: 'atom help', desc: 'Explains every command underneath' },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => {
                      if (q.label === 'atom activity <user>') {
                        if (activityTarget.trim()) {
                          void runCliCommand(`atom activity "${activityTarget.trim()}"`);
                        } else {
                          setCmdInput('atom activity ');
                        }
                      } else {
                        void runCliCommand(q.label);
                      }
                    }}
                    className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-left hover:opacity-90`}
                  >
                    <div className={`font-mono font-bold ${theme.accentText} truncate`}>{q.label}</div>
                    <div className={`text-[11px] ${theme.textSecondary} mt-0.5 leading-snug`}>{q.desc}</div>
                  </button>
                ))}
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (activityTarget.trim()) {
                    void runCliCommand(`atom activity "${activityTarget.trim()}"`);
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="search"
                  value={activityTarget}
                  onChange={(event) => setActivityTarget(event.target.value)}
                  placeholder="Find one user by name, email, or UID"
                  aria-label="User to inspect recent activity"
                  className={`min-w-0 flex-1 px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
                />
                <button
                  type="submit"
                  disabled={!activityTarget.trim()}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white disabled:opacity-50`}
                >
                  Check activity
                </button>
              </form>
            </div>

            <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
              <h3 className="text-sm font-bold font-display flex items-center gap-1.5 text-red-500">
                <Power className="w-4 h-4" />
                Manual Shutdown / Restore User
              </h3>
              <input
                type="text"
                value={manualUserKey}
                onChange={(e) => setManualUserKey(e.target.value)}
                placeholder="User UID or userKey (e.g. uid:... or dev:...)"
                className={`w-full px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle} font-mono`}
              />
              <input
                type="text"
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Reason (e.g. Prompt abuse / Excessive AI spam)"
                className={`w-full px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle}`}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleShutdownUser(
                      manualUserKey,
                      manualReason || 'Shut down manually by Amberfire Admin.'
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Shut Down User
                </button>
                <button
                  type="button"
                  onClick={() => void handleRestoreUser(manualUserKey)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Restore User
                </button>
              </div>
            </div>
          </div>

          {/* Live AI Telemetry Table */}
          <div className={`xl:col-span-12 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className={`w-4 h-4 ${theme.accentText}`} />
                <h3 className="text-sm font-bold font-display">
                  Live AI Demand, Limits &amp; Misuse Telemetry
                </h3>
              </div>
              <div className="relative">
                <Search className={`w-3.5 h-3.5 ${theme.textSecondary} absolute left-2.5 top-2.5`} />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter by UID, name, or signal..."
                  className={`pl-8 pr-3 py-1.5 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                />
              </div>
            </div>

            {filteredTelemetry.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>
                No live AI user requests tracked in this server window yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={`border-b ${theme.border} ${theme.textSecondary} text-[11px] uppercase`}>
                      <th className="py-2 pr-3">User / Age Group</th>
                      <th className="py-2 pr-3 text-right">Requests</th>
                      <th className="py-2 pr-3 text-right">Rate Cooldowns</th>
                      <th className="py-2 pr-3 text-right">Misuse Flags</th>
                      <th className="py-2 pr-3">Last Query & AI Response</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 dark:divide-white/5">
                    {filteredTelemetry.map((u) => {
                      const inRest = u.restUntilMs > Date.now();
                      return (
                        <tr key={u.userKey} className="align-top">
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold flex flex-wrap items-center gap-1.5">
                              <span>{u.userName}</span>
                              <span className={`px-1.5 py-0.5 rounded border ${theme.border} ${theme.bgSubtle} text-[10px] font-mono`}>
                                {u.ageGroup || (u.isGuest ? 'Guest (18+)' : 'Unknown')}
                              </span>
                            </div>
                            <div className={`text-[11px] font-mono ${theme.textSecondary}`}>{u.userKey}</div>
                            {(u.bytesIn || u.bytesOut) ? (
                              <div className={`text-[10px] font-mono ${theme.textSecondary} tabular-nums`}>
                                BW: {formatBytes((u.bytesIn || 0) + (u.bytesOut || 0))} ({u.lastDurationMs || 0}ms)
                              </div>
                            ) : null}
                            {u.isGuest && (
                              <div className="text-[10px] font-mono text-amber-500 tabular-nums">
                                Guest Quota: {u.dailyUsed ?? 0}/{u.dailyLimit ?? 50} today
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{u.requestCount}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-500">
                            {u.rateRestHits}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-red-500 font-bold">
                            {u.misuseFlags}
                          </td>
                          <td className="py-2.5 pr-3 max-w-md space-y-1">
                            <div className="font-mono text-[11px]">{u.lastRoute} · {formatAgo(u.lastSeenMs)}</div>
                            {u.lastFlagSummary && (
                              <div className="text-[11px] text-amber-500">{u.lastFlagSummary}</div>
                            )}
                            {u.lastUserQuery && (
                              <div className={`p-1.5 rounded border ${theme.border} ${theme.bgSubtle} text-[11px]`}>
                                <span className={`font-semibold ${theme.textSecondary}`}>Query: </span>
                                <span className="break-words">{u.lastUserQuery}</span>
                              </div>
                            )}
                            {u.lastAiResponse && (
                              <div className={`p-1.5 rounded border ${theme.border} ${theme.bgSubtle} text-[11px]`}>
                                <span className={`font-semibold ${theme.textSecondary}`}>AI: </span>
                                <span className="break-words">{u.lastAiResponse}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[11px]">
                            {u.suspended ? (
                              <span className="text-red-500 font-bold">SHUT DOWN</span>
                            ) : inRest ? (
                              <span className="text-amber-500 font-bold">RESTING</span>
                            ) : (
                              <span className="text-emerald-500">ACTIVE</span>
                            )}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                            {inRest ? (
                              <button
                                type="button"
                                onClick={() => void handleSetUserBreak(u.userKey, 0)}
                                className={`px-2 py-1 rounded border ${theme.border} ${theme.bgSubtle} text-[11px]`}
                              >
                                Clear Break
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleSetUserBreak(u.userKey, 60)}
                                className={`px-2 py-1 rounded border ${theme.border} ${theme.bgSubtle} text-[11px] inline-flex items-center gap-1`}
                              >
                                <Clock className="w-3 h-3" />
                                60s Break
                              </button>
                            )}
                            {u.suspended ? (
                              <button
                                type="button"
                                onClick={() => void handleRestoreUser(u.userKey, u.userName)}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                              >
                                Restore
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShutdownUser(
                                    u.userKey,
                                    u.lastFlagSummary || 'Suspected AI misuse or rate abuse',
                                    u.userName
                                  )
                                }
                                className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-semibold"
                              >
                                Shut Down
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ATOMIC PSD MONITOR */}
      {activeTab === 'psd' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`lg:col-span-8 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold font-display">
                Atomic PSD Live Security Queue
              </h3>
              <div className={`flex items-center gap-1 p-1 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs`}>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'pending_review', label: 'Pending' },
                    { id: 'high', label: 'High Severity' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPsdFilter(f.id)}
                    className={`px-2.5 py-1 rounded font-semibold ${
                      psdFilter === f.id ? `${theme.accentBg} text-white` : theme.textSecondary
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex flex-wrap items-end gap-3 rounded-lg border ${theme.border} ${theme.bgSubtle} p-3`}>
              <label className="space-y-1 text-[11px] font-semibold">
                <span className={theme.textSecondary}>Ban duration</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={banDurationUnit === 'days' ? 365 : banDurationUnit === 'hours' ? 8760 : 525600}
                    value={banDurationValue}
                    disabled={banIndefinitely}
                    onChange={(event) => setBanDurationValue(Number(event.target.value))}
                    className={`w-24 px-2.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} disabled:opacity-50`}
                    aria-label="Ban duration amount"
                  />
                  <select
                    value={banDurationUnit}
                    disabled={banIndefinitely}
                    onChange={(event) => setBanDurationUnit(event.target.value as typeof banDurationUnit)}
                    className={`px-2.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} disabled:opacity-50`}
                    aria-label="Ban duration unit"
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </label>
              <label className={`inline-flex items-center gap-2 pb-2 text-xs ${theme.textSecondary}`}>
                <input
                  type="checkbox"
                  checked={banIndefinitely}
                  onChange={(event) => setBanIndefinitely(event.target.checked)}
                />
                No expiry
              </label>
              <span className={`text-[11px] ${theme.textSecondary}`}>
                {banIndefinitely ? 'Indefinite ban' : 'Choose 1 minute–365 days per report.'}
              </span>
            </div>

            {filteredReports.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>No Atomic PSD reports match this filter.</p>
            ) : (
              <div className="space-y-3 max-h-[34rem] overflow-y-auto pr-1">
                {filteredReports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`p-4 rounded-xl border ${
                      rep.severity === 'high' ? 'border-red-500/50 bg-red-500/5' : `${theme.border} ${theme.bgSubtle}`
                    } space-y-2.5`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 font-mono font-bold uppercase text-[10px] rounded border ${
                            rep.severity === 'high'
                              ? 'border-red-500 text-red-500'
                              : rep.severity === 'medium'
                              ? 'border-amber-500 text-amber-500'
                              : `${theme.border} ${theme.textSecondary}`
                          }`}
                        >
                          {rep.severity}
                        </span>
                        <span className="font-bold">{rep.reporterName}</span>
                        <span className={`px-2 py-0.5 rounded border ${theme.border} ${theme.bgSurface} font-mono text-[10px] font-semibold`}>
                          Age Group: {rep.ageGroup || 'Unknown'}
                        </span>
                        <span className={`font-mono text-[11px] ${theme.textSecondary}`}>
                          {rep.reporterUid}
                        </span>
                      </div>
                      <span className={`font-mono text-[11px] ${theme.textSecondary}`}>
                        {rep.sourceArea} · {rep.signalType} · {formatAgo(rep.createdAtMs)}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed">{rep.summary}</p>
                    {(rep.userQuery || rep.aiResponse) && (
                      <div className="grid grid-cols-1 gap-2">
                        {rep.userQuery && (
                          <div className={`p-2.5 rounded border ${theme.border} ${theme.bgSurface} text-[11px] space-y-0.5`}>
                            <div className={`text-[10px] font-bold uppercase tracking-wider ${theme.textSecondary}`}>
                              User Query
                            </div>
                            <div className="break-words whitespace-pre-wrap">{rep.userQuery}</div>
                          </div>
                        )}
                        {rep.aiResponse && (
                          <div className={`p-2.5 rounded border ${theme.border} ${theme.bgSurface} text-[11px] space-y-0.5`}>
                            <div className={`text-[10px] font-bold uppercase tracking-wider ${theme.textSecondary}`}>
                              AI Response
                            </div>
                            <div className="break-words whitespace-pre-wrap">{rep.aiResponse}</div>
                          </div>
                        )}
                      </div>
                    )}
                    {rep.evidence && (
                      <div className={`p-2 rounded border ${theme.border} ${theme.bgSurface} font-mono text-[11px] break-all`}>
                        {rep.evidence}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className={`text-[11px] font-mono ${theme.textSecondary}`}>
                        Status: <strong>{rep.status}</strong>
                        {rep.reviewedBy ? ` · Reviewed by ${rep.reviewedBy}` : ''}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          disabled={reviewingReportId === rep.id || rep.status !== 'pending_review'}
                          onClick={() => void handleClearReport(rep.id)}
                          className={`px-2.5 py-1 rounded border ${theme.border} ${theme.bgSurface} font-semibold disabled:opacity-50`}
                        >
                          <CheckCircle2 className="w-3 h-3 inline mr-1" />
                          Mark Clear
                        </button>
                        <button
                          type="button"
                          disabled={
                            reviewingReportId === rep.id ||
                            rep.status !== 'pending_review' ||
                            !rep.reporterUid ||
                            (!banIndefinitely &&
                              (!Number.isInteger(banDurationValue) ||
                                banDurationValue < 1 ||
                                selectedSuspensionSeconds > 31_536_000))
                          }
                          onClick={() => void handleBanReport(rep)}
                          className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Ban className="w-3 h-3" />
                          {reviewingReportId === rep.id ? 'Applying…' : 'Ban User'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Suspended Users Registry */}
          <div className={`lg:col-span-4 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
            <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
              <Ban className="w-4 h-4 text-red-500" />
              Suspended Accounts ({activeSuspensions.length})
            </h3>
            {activeSuspensions.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>
                No accounts are currently shut down in Firestore.
              </p>
            ) : (
              <div className="space-y-2 max-h-[30rem] overflow-y-auto">
                {activeSuspensions.map((s) => (
                  <div
                    key={s.userKey}
                    className={`p-3 rounded-lg border border-red-500/40 bg-red-500/5 space-y-1.5 text-xs`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{s.displayName}</span>
                      <button
                        type="button"
                        onClick={() => void handleRestoreUser(s.userKey, s.displayName)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold shrink-0"
                      >
                        Restore
                      </button>
                    </div>
                    <div className={`font-mono text-[10px] ${theme.textSecondary}`}>{s.userKey}</div>
                    <p className="text-[11px]">{s.reason}</p>
                    <div className={`text-[10px] ${theme.textSecondary}`}>
                      By {s.updatedByEmail} · {formatAgo(s.updatedAtMs)}
                      {s.expiresAtMs !== null
                        ? ` · Expires ${new Date(s.expiresAtMs).toLocaleString()}`
                        : ' · No expiry'}
                    </div>
                  </div>
              ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2.5: ADMIN FOCUS PAD, TIMER & SHARED MONITOR SHIFTS */}
      {activeTab === 'shifts' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Focus & Shift Timer */}
            <div className={`lg:col-span-5 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 flex flex-col justify-between gap-4`}>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
                    <Clock className={`w-4 h-4 ${theme.accentText}`} />
                    Admin Focus &amp; Shift Timer
                  </h3>
                  <span className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
                    {completedSprints} completed
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {([15, 25, 45, 60] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setShiftTimerRunning(false);
                        setShiftTimerCompleted(false);
                        setShiftPresetMins(mins);
                        setShiftSecondsLeft(mins * 60);
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                        shiftPresetMins === mins
                          ? `${theme.accentBg} text-white border-transparent`
                          : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="py-4 text-center space-y-1.5">
                <div className="text-5xl font-extrabold font-mono tabular-nums tracking-tight">
                  {formatShiftClock(shiftSecondsLeft)}
                </div>
                <p className={`text-xs ${theme.textSecondary}`}>
                  {shiftTimerCompleted
                    ? 'Focus shift block complete — log your sprint or update shift notes.'
                    : shiftTimerRunning
                    ? 'Active monitor watch in progress.'
                    : 'Choose a sprint block for monitor duty or deep triage.'}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShiftTimerCompleted(false);
                      if (shiftSecondsLeft === 0) {
                        setShiftSecondsLeft(shiftPresetMins * 60);
                      }
                      setShiftTimerRunning((r) => !r);
                    }}
                    className={`flex-1 py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5`}
                  >
                    {shiftTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{shiftTimerRunning ? 'Pause Timer' : 'Start Timer'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShiftTimerRunning(false);
                      setShiftTimerCompleted(false);
                      setShiftSecondsLeft(shiftPresetMins * 60);
                    }}
                    aria-label="Reset shift timer"
                    className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const end = new Date(now.getTime() + shiftPresetMins * 60_000);
                    const pad2 = (n: number) => String(n).padStart(2, '0');
                    void createAdminShift({
                      assignedEmail: adminEmail,
                      adminName,
                      focusArea: shiftFocusArea,
                      shiftDate: now.toISOString().slice(0, 10),
                      startTime: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
                      endTime: `${pad2(end.getHours())}:${pad2(end.getMinutes())}`,
                      durationMinutes: shiftPresetMins,
                      status: shiftTimerCompleted ? 'completed' : 'active',
                      notes: adminNotes.trim().slice(0, 500) || `Started ${shiftPresetMins}m monitor sprint.`,
                    })
                      .then(() => {
                        setStatusMessage(
                          shiftTimerCompleted
                            ? `Logged ${shiftPresetMins}m completed shift to Monitor Shifts.`
                            : `Clocked in active ${shiftPresetMins}m shift.`
                        );
                      })
                      .catch((err) => {
                        setStatusMessage(err instanceof Error ? err.message : 'Could not log shift.');
                      });
                  }}
                  className={`w-full py-2 px-3 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold hover:opacity-90`}
                >
                  {shiftTimerCompleted
                    ? `Log Completed ${shiftPresetMins}m Sprint to Shifts`
                    : `Clock In Live ${shiftPresetMins}m Monitor Shift`}
                </button>
              </div>
            </div>

            {/* Admin Focus Scratchpad */}
            <div className={`lg:col-span-7 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 flex flex-col gap-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold font-display">Admin Focus Scratchpad &amp; Shift Handoff</h3>
                  <p className={`text-xs ${theme.textSecondary}`}>
                    Draft shift observations, flagged accounts, or handoff notes for incoming monitors.
                  </p>
                </div>
                {adminNotes.trim() && (
                  <button
                    type="button"
                    onClick={() => setAdminNotes('')}
                    className="text-xs font-medium text-red-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>

              <textarea
                rows={7}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Track active incidents, guest spike notes, or shift handoff tasks..."
                className={`w-full flex-1 px-3.5 py-2.5 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} resize-y min-h-[160px]`}
              />

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={!adminNotes.trim()}
                  onClick={() =>
                    downloadMarkdownAsPdf({
                      title: `Amberfire Admin Shift Notes (${APP_VERSION})`,
                      content: adminNotes,
                    })
                  }
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-45 inline-flex items-center gap-1.5`}
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export Shift PDF
                </button>
                <button
                  type="button"
                  disabled={!adminNotes.trim()}
                  onClick={() => {
                    const msg = adminNotes.trim();
                    if (!msg) return;
                    void sendAdminChatMessage(`[SHIFT HANDOFF]\n${msg}`, 'action', adminName)
                      .then(() => {
                        setStatusMessage('Posted shift handoff notes to Admin Team Chat.');
                        setActiveTab('chat');
                      })
                      .catch((err) => {
                        setStatusMessage(err instanceof Error ? err.message : 'Could not post handoff.');
                      });
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white disabled:opacity-45 inline-flex items-center gap-1.5`}
                >
                  <Send className="w-3.5 h-3.5" />
                  Post Handoff to Admin Chat
                </button>
              </div>
            </div>
          </div>

          {/* Shared Monitor Work Times & Shifts Board */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (savingShift) return;
                setSavingShift(true);
                void createAdminShift({
                  assignedEmail: shiftAssignedEmail,
                  adminName,
                  focusArea: shiftFocusArea,
                  shiftDate,
                  startTime: shiftStartTime,
                  endTime: shiftEndTime,
                  durationMinutes: shiftDurationMins,
                  status: 'scheduled',
                  notes: shiftNotes,
                })
                  .then(() => {
                    setShiftNotes('');
                    setStatusMessage(`Scheduled monitor shift for ${shiftAssignedEmail}.`);
                  })
                  .catch((err) => {
                    setStatusMessage(err instanceof Error ? err.message : 'Could not schedule shift.');
                  })
                  .finally(() => setSavingShift(false));
              }}
              className={`lg:col-span-4 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}
            >
              <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
                <Plus className={`w-4 h-4 ${theme.accentText}`} />
                Schedule Monitor Shift
              </h3>

              <label className="block space-y-1 text-xs">
                <span className={`font-semibold ${theme.textSecondary}`}>Assigned Monitor</span>
                <select
                  value={shiftAssignedEmail}
                  onChange={(e) => setShiftAssignedEmail(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} font-mono`}
                >
                  {ATOMIC_PSD_ADMIN_EMAILS.map((email) => (
                    <option key={email} value={email}>
                      {email}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className={`font-semibold ${theme.textSecondary}`}>Focus Area</span>
                <select
                  value={shiftFocusArea}
                  onChange={(e) => setShiftFocusArea(e.target.value as AdminShiftFocusArea)}
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                >
                  {(Object.keys(FOCUS_AREA_LABELS) as AdminShiftFocusArea[]).map((area) => (
                    <option key={area} value={area}>
                      {FOCUS_AREA_LABELS[area]}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className={`font-semibold ${theme.textSecondary}`}>Date</span>
                  <input
                    type="date"
                    value={shiftDate}
                    onChange={(e) => setShiftDate(e.target.value)}
                    className={`w-full px-2.5 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} font-mono`}
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className={`font-semibold ${theme.textSecondary}`}>Duration (mins)</span>
                  <input
                    type="number"
                    min={5}
                    max={720}
                    value={shiftDurationMins}
                    onChange={(e) => setShiftDurationMins(Number(e.target.value) || 60)}
                    className={`w-full px-2.5 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} font-mono tabular-nums`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className={`font-semibold ${theme.textSecondary}`}>Start Time</span>
                  <input
                    type="time"
                    value={shiftStartTime}
                    onChange={(e) => setShiftStartTime(e.target.value)}
                    className={`w-full px-2.5 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} font-mono`}
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className={`font-semibold ${theme.textSecondary}`}>End Time</span>
                  <input
                    type="time"
                    value={shiftEndTime}
                    onChange={(e) => setShiftEndTime(e.target.value)}
                    className={`w-full px-2.5 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} font-mono`}
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className={`font-semibold ${theme.textSecondary}`}>Shift Notes</span>
                <input
                  type="text"
                  maxLength={600}
                  value={shiftNotes}
                  onChange={(e) => setShiftNotes(e.target.value)}
                  placeholder="Optional focus coverage note..."
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                />
              </label>

              <button
                type="submit"
                disabled={savingShift}
                className={`w-full py-2 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} text-white text-xs font-semibold disabled:opacity-50`}
              >
                {savingShift ? 'Saving Shift...' : 'Publish Shared Shift'}
              </button>
            </form>

            <div className={`lg:col-span-8 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold font-display">
                    Shared Monitor Work Times &amp; Live Shifts ({adminShifts.length})
                  </h3>
                  <p className={`text-xs ${theme.textSecondary}`}>
                    Synced in real time across all 3 verified Amberfire Admin monitors.
                  </p>
                </div>
                <span className="text-xs font-mono text-emerald-500 tabular-nums">
                  {adminShifts.filter((s) => s.status === 'active').length} live on duty
                </span>
              </div>

              {adminShifts.length === 0 ? (
                <p className={`text-xs py-8 text-center ${theme.textSecondary}`}>
                  No monitor shifts scheduled yet. Clock in with the timer or schedule a shift on the left.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[28rem] overflow-y-auto pr-1">
                  {adminShifts.map((shift) => (
                    <div
                      key={shift.id}
                      className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        shift.status === 'active'
                          ? 'border-emerald-500/50 bg-emerald-500/5'
                          : shift.status === 'scheduled'
                          ? `${theme.border} ${theme.bgSubtle}`
                          : `${theme.border} opacity-75`
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-mono font-bold uppercase text-[10px] ${
                              shift.status === 'active'
                                ? 'text-emerald-500'
                                : shift.status === 'scheduled'
                                ? theme.accentText
                                : theme.textSecondary
                            }`}
                          >
                            {shift.status === 'active' ? 'ON DUTY' : shift.status}
                          </span>
                          <span className="font-mono font-semibold truncate">{shift.assignedEmail}</span>
                          <span className={theme.textSecondary}>·</span>
                          <span className="font-semibold">{FOCUS_AREA_LABELS[shift.focusArea]}</span>
                        </div>
                        <div className={`font-mono text-[11px] ${theme.textSecondary} tabular-nums`}>
                          {shift.shiftDate} · {shift.startTime}–{shift.endTime} ({shift.durationMinutes}m)
                        </div>
                        {shift.notes && <p className="text-xs break-words">{shift.notes}</p>}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {shift.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => void updateAdminShiftStatus(shift.id, 'active')}
                            className="px-2.5 py-1.5 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                          >
                            Clock In
                          </button>
                        )}
                        {shift.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => void updateAdminShiftStatus(shift.id, 'completed')}
                            className={`px-2.5 py-1.5 rounded border ${theme.border} ${theme.bgSurface} text-[11px] font-semibold`}
                          >
                            Complete
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteAdminShift(shift.id)}
                          aria-label="Delete shift"
                          className="p-1.5 rounded border border-red-500/30 text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRIVATE ADMIN TEAM CHAT */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`lg:col-span-8 rounded-xl border ${theme.border} ${theme.bgSurface} flex flex-col overflow-hidden`}>
            <div className={`px-5 py-3.5 border-b ${theme.border} flex items-center justify-between`}>
              <div className="flex items-center gap-2">
                <MessageSquare className={`w-4 h-4 ${theme.accentText}`} />
                <h3 className="text-sm font-bold font-display">Private Admin Team Chat</h3>
              </div>
              <span className={`text-[11px] font-mono ${theme.textSecondary}`}>
                Real-Time Firestore Sync
              </span>
            </div>

            <div className="p-4 h-96 overflow-y-auto space-y-3">
              {adminChatMessages.length === 0 ? (
                <p className={`text-xs text-center py-12 ${theme.textSecondary}`}>
                  No admin messages yet. Coordinate Atomic PSD flags, shutdowns, or updates here.
                </p>
              ) : (
                adminChatMessages.map((msg) => {
                  const isMine = msg.senderEmail.toLowerCase() === adminEmail.toLowerCase();
                  return (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        msg.tag === 'alert'
                          ? 'border-red-500/40 bg-red-500/10'
                          : msg.tag === 'action'
                          ? 'border-amber-500/40 bg-amber-500/10'
                          : isMine
                          ? 'border-blue-500/30 bg-blue-500/5'
                          : `${theme.border} ${theme.bgSubtle}`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold truncate">{msg.senderName}</span>
                          <span className={`font-mono text-[10px] ${theme.textSecondary} truncate`}>
                            {msg.senderEmail}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase rounded border border-current/20">
                            {msg.tag}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[10px] font-mono ${theme.textSecondary}`}>
                            {formatAgo(msg.createdAtMs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void deleteAdminChatMessage(msg.id)}
                            aria-label="Delete message"
                            className="opacity-60 hover:opacity-100 text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleSendChat}
              className={`p-3.5 border-t ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center gap-2`}
            >
              <select
                value={chatTag}
                onChange={(e) => setChatTag(e.target.value as AdminChatTag)}
                className={`px-2.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} font-mono`}
              >
                <option value="chat">CHAT</option>
                <option value="alert">ALERT</option>
                <option value="action">ACTION</option>
              </select>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Message other Amberfire Admins..."
                className={`flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
              />
              <button
                type="submit"
                disabled={sendingChat || !chatInput.trim()}
                className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 disabled:opacity-50`}
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>

          <div className={`lg:col-span-4 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
            <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
              <Users className={`w-4 h-4 ${theme.accentText}`} />
              Authorized Admin Roster
            </h3>
            <p className={`text-xs ${theme.textSecondary}`}>
              Only these verified accounts can access the Admin Console, Admin Chat, and Atomic PSD shutdown controls:
            </p>
            <div className="space-y-2">
              {ATOMIC_PSD_ADMIN_EMAILS.map((email) => {
                const isSelf = email.toLowerCase() === adminEmail.toLowerCase();
                return (
                  <div
                    key={email}
                    className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      isSelf ? 'border-amber-500/50 bg-amber-500/10' : `${theme.border} ${theme.bgSubtle}`
                    }`}
                  >
                    <span className="font-mono truncate">{email}</span>
                    {isSelf && (
                      <span className="text-[10px] font-mono font-bold text-amber-500 shrink-0">
                        YOU
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GAMES LEADERBOARD AUDIT */}
      {activeTab === 'leaderboard' && (
        <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              Live Games Arena Leaderboard Audit
            </h3>
            <span className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
              {leaderboard.length} Ranked Players
            </span>
          </div>

          {leaderboard.length === 0 ? (
            <p className={`text-xs ${theme.textSecondary}`}>No ranked game entries yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className={`border-b ${theme.border} ${theme.textSecondary} text-[11px] uppercase`}>
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Player</th>
                    <th className="py-2 pr-3">Favorite</th>
                    <th className="py-2 pr-3 text-right">W-L-D</th>
                    <th className="py-2 pr-3 text-right">Win %</th>
                    <th className="py-2 pr-3 text-right">Streak (Best)</th>
                    <th className="py-2 pr-3 text-right">Points</th>
                    <th className="py-2 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {leaderboard.map((entry, idx) => {
                    const winPct =
                      entry.played > 0 ? Math.round((entry.wins / entry.played) * 100) : 0;
                    return (
                      <tr key={entry.userId}>
                        <td className="py-2.5 pr-3 font-mono tabular-nums font-bold">
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{entry.displayName}</div>
                          <div className={`text-[10px] font-mono ${theme.textSecondary}`}>
                            {entry.userId}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 capitalize">{entry.favoriteGame}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {entry.wins}-{entry.losses}-{entry.draws}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{winPct}%</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {entry.currentStreak} ({entry.bestStreak})
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-bold">
                          {entry.points.toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => void deleteLeaderboardEntryAdmin(entry.userId)}
                            className={`px-2.5 py-1 rounded border ${theme.border} ${theme.bgSubtle} text-[11px] font-semibold`}
                          >
                            Reset Score
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleShutdownUser(
                                entry.userId,
                                'Suspended from Games Leaderboard Audit',
                                entry.displayName
                              )
                            }
                            className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-semibold"
                          >
                            Shut Down
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
