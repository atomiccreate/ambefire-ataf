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
} from 'lucide-react';
import {
  ATOMIC_PSD_ADMIN_EMAILS,
  deleteAdminChatMessage,
  deleteLeaderboardEntryAdmin,
  getFirebaseIdToken,
  sendAdminChatMessage,
  setUserShutdownAdmin,
} from '../firebase';
import {
  AdminChatMessage,
  AdminChatTag,
  AppSection,
  AtomicPsdReport,
  AtomicPsdStatus,
  LeaderboardEntry,
  ServerTelemetryUser,
  SuspendedUserRecord,
  ThemeDefinition,
} from '../types';

interface AdminConsoleProps {
  theme: ThemeDefinition;
  adminEmail: string;
  adminName: string;
  securityReports: AtomicPsdReport[];
  adminChatMessages: AdminChatMessage[];
  suspendedUsers: SuspendedUserRecord[];
  leaderboard: LeaderboardEntry[];
  onReviewReport: (reportId: string, status: AtomicPsdStatus, adminNote: string) => Promise<void>;
  onSwitchToRealApp: (section?: AppSection) => void;
}

type AdminTab = 'commands' | 'psd' | 'chat' | 'leaderboard';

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

export function AdminConsole({
  theme,
  adminEmail,
  adminName,
  securityReports,
  adminChatMessages,
  suspendedUsers,
  leaderboard,
  onReviewReport,
  onSwitchToRealApp,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('commands');
  const [telemetryUsers, setTelemetryUsers] = useState<ServerTelemetryUser[]>([]);
  const [globalAiPaused, setGlobalAiPaused] = useState<{
    paused: boolean;
    reason: string;
    by: string;
  }>({ paused: false, reason: '', by: '' });
  const [serverStats, setServerStats] = useState({
    uptimeSec: 0,
    totalAiRequests: 0,
    activeRests: 0,
    suspendedCount: 0,
  });
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Terminal state
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([
    {
      id: 'boot-1',
      kind: 'out',
      text: `Amberfire Admin Console ready for ${adminEmail}. Type /help to list all admin commands.`,
    },
  ]);
  const [cmdInput, setCmdInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  // PSD & Shutdown filter state
  const [psdFilter, setPsdFilter] = useState<'all' | 'pending_review' | 'high'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [manualUserKey, setManualUserKey] = useState('');
  const [manualReason, setManualReason] = useState('');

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

  const fetchAdminTelemetry = async (silent = false) => {
    if (!silent) setLoadingTelemetry(true);
    try {
      const token = await getFirebaseIdToken();
      if (!token) return;
      const resp = await fetch('/api/admin/telemetry', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        serverUptimeSec: number;
        totalAiRequests: number;
        activeRests: number;
        suspendedCount: number;
        globalAiPaused: { paused: boolean; reason: string; by: string };
        users: ServerTelemetryUser[];
      };
      setTelemetryUsers(data.users || []);
      setGlobalAiPaused(data.globalAiPaused || { paused: false, reason: '', by: '' });
      setServerStats({
        uptimeSec: data.serverUptimeSec || 0,
        totalAiRequests: data.totalAiRequests || 0,
        activeRests: data.activeRests || 0,
        suspendedCount: data.suspendedCount || 0,
      });
    } catch {
      // ignore transient network errors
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
    displayName?: string
  ) => {
    const cleanKey = userKey.trim();
    if (!cleanKey) return;
    await adminPost('/api/admin/shutdown', { userKey: cleanKey, reason });
    const bareUid = cleanKey.startsWith('uid:') ? cleanKey.slice(4) : cleanKey;
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(bareUid)) {
      try {
        await setUserShutdownAdmin({
          userKey: bareUid,
          displayName: displayName || bareUid,
          reason,
          status: 'suspended',
        });
      } catch {
        // Server block remains active even if key is non-UID
      }
    }
    setStatusMessage(`User ${cleanKey} shut down.`);
    void sendAdminChatMessage(
      `[SHUTDOWN] Suspended "${cleanKey}" — Reason: ${reason}`,
      'action',
      adminName
    ).catch(() => {});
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
        case 'help':
        case '?':
          appendLines([
            { kind: 'out', text: 'Available Admin Commands:' },
            { kind: 'out', text: '  /status                         — Server health, AI requests, cooldowns, PSD counts' },
            { kind: 'out', text: '  /users                          — List active & flagged users from server telemetry' },
            { kind: 'out', text: '  /psd list | pending | high      — Inspect Atomic PSD security queue' },
            { kind: 'out', text: '  /psd resolve <id> <safe|issue|dismiss> — Review an Atomic PSD report' },
            { kind: 'out', text: '  /shutdown <userKey> [reason]    — Shut down a suspicious/abusing account' },
            { kind: 'out', text: '  /restore <userKey>              — Restore a shut-down account' },
            { kind: 'out', text: '  /break <userKey> [secs]         — Put user on AI demand break (default 60s)' },
            { kind: 'out', text: '  /clearbreak <userKey>           — Clear active AI demand break' },
            { kind: 'out', text: '  /globalpause on|off [reason]    — Emergency pause or resume all AI routes' },
            { kind: 'out', text: '  /leaderboard                    — Show top 10 ranked players in Games Arena' },
            { kind: 'out', text: '  /lb reset <userId>              — Remove player entry from Games Leaderboard' },
            { kind: 'out', text: '  /announce <message>             — Broadcast message into Admin Team Chat' },
            { kind: 'out', text: '  /goto <chat|code|games|work|connect|family|roasts|themes> | /app — Switch to real app' },
            { kind: 'out', text: '  /resettelemetry | /clear        — Reset counters or clear terminal output' },
          ]);
          break;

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
                text: `[${r.severity.toUpperCase()}] ${r.id} · ${r.reporterName} (${r.reporterUid}) · ${r.status} · ${r.summary}`,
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
    () => suspendedUsers.filter((u) => u.status === 'suspended'),
    [suspendedUsers]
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
            Uptime {Math.floor(serverStats.uptimeSec / 60)}m {serverStats.uptimeSec % 60}s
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
              { id: 'chat', label: `Admin Team Chat (${adminChatMessages.length})`, icon: MessageSquare },
              { id: 'leaderboard', label: `Leaderboard Audit (${leaderboard.length})`, icon: Trophy },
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
      {activeTab === 'commands' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Interactive CLI Terminal */}
          <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 overflow-hidden shadow-xl">
            <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-mono font-semibold text-amber-400">
                <Terminal className="w-4 h-4" />
                <span>AMBERFIRE ADMIN CLI</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">Type /help · ↑/↓ History</span>
            </div>

            <div className="p-4 h-80 overflow-y-auto font-mono text-xs space-y-1.5">
              {terminalLines.map((line) => (
                <div
                  key={line.id}
                  className={
                    line.kind === 'cmd'
                      ? 'text-amber-400 font-bold'
                      : line.kind === 'err'
                      ? 'text-red-400'
                      : line.kind === 'warn'
                      ? 'text-yellow-300'
                      : 'text-slate-200'
                  }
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
                placeholder="/status, /users, /psd pending, /shutdown <userKey>, /globalpause on..."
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
                  { label: '/status', desc: 'System & demand check' },
                  { label: '/users', desc: 'Active AI traffic' },
                  { label: '/psd pending', desc: 'Pending PSD flags' },
                  { label: '/psd high', desc: 'High-severity alerts' },
                  { label: '/leaderboard', desc: 'Top 10 game ranks' },
                  { label: '/resettelemetry', desc: 'Reset counters' },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => void runCliCommand(q.label)}
                    className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-left hover:opacity-90`}
                  >
                    <div className={`font-mono font-bold ${theme.accentText}`}>{q.label}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>{q.desc}</div>
                  </button>
                ))}
              </div>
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
                      <th className="py-2 pr-3">User / Key</th>
                      <th className="py-2 pr-3 text-right">Requests</th>
                      <th className="py-2 pr-3 text-right">Rate Cooldowns</th>
                      <th className="py-2 pr-3 text-right">Misuse Flags</th>
                      <th className="py-2 pr-3">Last Route / Signal</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 dark:divide-white/5">
                    {filteredTelemetry.map((u) => {
                      const inRest = u.restUntilMs > Date.now();
                      return (
                        <tr key={u.userKey}>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold">{u.userName}</div>
                            <div className={`text-[11px] font-mono ${theme.textSecondary}`}>{u.userKey}</div>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{u.requestCount}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-500">
                            {u.rateRestHits}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-red-500 font-bold">
                            {u.misuseFlags}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-mono text-[11px]">{u.lastRoute} · {formatAgo(u.lastSeenMs)}</div>
                            {u.lastFlagSummary && (
                              <div className="text-[11px] text-amber-500">{u.lastFlagSummary}</div>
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
                        <span className={`font-mono text-[11px] ${theme.textSecondary}`}>
                          {rep.reporterUid}
                        </span>
                      </div>
                      <span className={`font-mono text-[11px] ${theme.textSecondary}`}>
                        {rep.sourceArea} · {rep.signalType} · {formatAgo(rep.createdAtMs)}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed">{rep.summary}</p>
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
                          onClick={() => void onReviewReport(rep.id, 'reviewed_safe', 'Marked safe by Admin')}
                          className={`px-2.5 py-1 rounded border ${theme.border} ${theme.bgSurface} font-semibold`}
                        >
                          Mark Safe
                        </button>
                        <button
                          type="button"
                          onClick={() => void onReviewReport(rep.id, 'confirmed_issue', 'Confirmed in Admin Console')}
                          className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold"
                        >
                          Confirm Issue
                        </button>
                        <button
                          type="button"
                          onClick={() => void onReviewReport(rep.id, 'dismissed', 'Dismissed by Admin')}
                          className={`px-2.5 py-1 rounded border ${theme.border} font-semibold`}
                        >
                          Dismiss
                        </button>
                        {rep.reporterUid && rep.reporterUid !== 'guest' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleShutdownUser(
                                rep.reporterUid,
                                `Atomic PSD (${rep.signalType}): ${rep.summary}`,
                                rep.reporterName
                              )
                            }
                            className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <Ban className="w-3 h-3" />
                            Shut Down User
                          </button>
                        )}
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
                    </div>
                  </div>
                ))}
              </div>
            )}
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
