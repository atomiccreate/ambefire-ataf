import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Keyboard,
  Link2,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { AppLanguage, AtafActionRecord, ConnectedAtafApp, ThemeDefinition } from '../types';
import { getDefaultBridgeUrl, normalizeSafeHttpUrl } from '../atafApps';
import { getTranslations } from '../i18n';

interface ConnectedAppsHubProps {
  theme: ThemeDefinition;
  apps: ConnectedAtafApp[];
  actions: AtafActionRecord[];
  isCloudSynced: boolean;
  language?: AppLanguage;
  onSaveApp: (app: ConnectedAtafApp) => Promise<void> | void;
  onDeleteApp: (appId: string) => Promise<void> | void;
  onRunPrompt: (prompt: string) => void;
  onRecordAction?: (action: AtafActionRecord) => void;
}

interface ProbeState {
  loading: boolean;
  ok?: boolean;
  title?: string;
  snippet?: string;
  bridgeStatus?: 'none' | 'live' | 'unreachable';
  bridgeHttpStatus?: number;
  error?: string;
}

type RunnerActionType = 'send_message' | 'check_rank' | 'check_stats' | 'open_link';

function getCategoryIcon(category: ConnectedAtafApp['category']) {
  if (category === 'chat') return MessageCircle;
  if (category === 'game') return Trophy;
  if (category === 'typing') return Keyboard;
  return Globe;
}

function getDefaultRunnerAction(app: ConnectedAtafApp | undefined): RunnerActionType {
  if (!app) return 'open_link';
  if (app.category === 'chat') return 'send_message';
  if (app.category === 'game') return 'check_rank';
  if (app.category === 'typing') return 'check_stats';
  return 'open_link';
}

export function ConnectedAppsHub({
  theme,
  apps,
  actions,
  isCloudSynced,
  language = 'en',
  onSaveApp,
  onDeleteApp,
  onRunPrompt,
  onRecordAction,
}: ConnectedAppsHubProps) {
  const t = getTranslations(language);

  // Selected card for configuration drawer (none expanded by default -> balanced card heights!)
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ConnectedAtafApp>>({});
  const [contactsInputMap, setContactsInputMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [probeMap, setProbeMap] = useState<Record<string, ProbeState>>({});
  const [testingAll, setTestingAll] = useState(false);
  const [copiedActionId, setCopiedActionId] = useState<string | null>(null);

  // Add custom website state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<ConnectedAtafApp['category']>('custom');
  const [newContacts, setNewContacts] = useState('');
  const [newBridgeUrl, setNewBridgeUrl] = useState('');
  const [formError, setFormError] = useState('');
  const [showBridgeSpec, setShowBridgeSpec] = useState(false);

  // Quick Action Runner state
  const [selectedAppId, setSelectedAppId] = useState<string>(() => apps[0]?.id || 'chatterchap');
  const selectedRunnerApp = apps.find((a) => a.id === selectedAppId) || apps[0];
  const [runnerAction, setRunnerAction] = useState<RunnerActionType>(() =>
    getDefaultRunnerAction(apps[0])
  );
  const [runnerSender, setRunnerSender] = useState<string>('');
  const [runnerRecipient, setRunnerRecipient] = useState<string>('ATAF');
  const [runnerMessage, setRunnerMessage] = useState<string>('Hey, want to play a round?');
  const [runnerQuery, setRunnerQuery] = useState<string>('');
  const [runningDirect, setRunningDirect] = useState(false);
  const [runnerError, setRunnerError] = useState('');
  const [latestOutcome, setLatestOutcome] = useState<{
    actionRecord: AtafActionRecord;
    siteTitle?: string;
    siteSnippet?: string;
    bridgeOutputText?: string;
  } | null>(null);

  useEffect(() => {
    if (!selectedRunnerApp) return;
    if (selectedRunnerApp.userHandle && (!runnerSender || /^@?leena$/i.test(runnerSender.trim()))) {
      setRunnerSender(selectedRunnerApp.userHandle);
    }
    if (
      !runnerRecipient ||
      /^@?leena$/i.test(runnerRecipient.trim())
    ) {
      setRunnerRecipient(selectedRunnerApp.contacts[0] || 'ATAF');
    }
  }, [selectedRunnerApp?.id, selectedRunnerApp?.contacts, selectedRunnerApp?.userHandle, runnerRecipient, runnerSender]);

  const handleSelectRunnerApp = (app: ConnectedAtafApp) => {
    setSelectedAppId(app.id);
    setRunnerAction(getDefaultRunnerAction(app));
    setRunnerSender(app.userHandle || '');
    setRunnerRecipient(app.contacts[0] || 'ATAF');
    setRunnerError('');
  };

  const getActionStatusMeta = (status: AtafActionRecord['status']): { label: string; cls: string } => {
    switch (status) {
      case 'sent_live':
        return {
          label: t.chat.sentLive,
          cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
        };
      case 'queued_handoff':
        return {
          label: t.chat.readyToSend,
          cls: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
        };
      case 'synced_read':
        return {
          label: t.chat.synced,
          cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
        };
      default:
        return {
          label: t.chat.needsSync,
          cls: 'bg-rose-500/15 text-rose-400 border-rose-500/40',
        };
    }
  };

  const getDraft = (app: ConnectedAtafApp): ConnectedAtafApp => drafts[app.id] ?? app;

  const updateDraftField = <K extends keyof ConnectedAtafApp>(
    app: ConnectedAtafApp,
    key: K,
    value: ConnectedAtafApp[K]
  ) => {
    const base = drafts[app.id] ?? app;
    setDrafts((prev) => ({
      ...prev,
      [app.id]: { ...base, [key]: value },
    }));
  };

  const buildValidatedUpdatedApp = (
    app: ConnectedAtafApp,
    overrideDraft?: ConnectedAtafApp
  ): ConnectedAtafApp | { error: string } => {
    const draft = overrideDraft ?? getDraft(app);
    const safeUrl = normalizeSafeHttpUrl(draft.url);
    if (!safeUrl) {
      return { error: 'Website URL must be a valid https:// or http:// address.' };
    }

    const rawBridge = draft.bridgeUrl.trim();
    const safeBridge = rawBridge ? normalizeSafeHttpUrl(rawBridge) : '';
    if (rawBridge && !safeBridge) {
      return { error: 'Bridge URL must start with https:// or http://.' };
    }

    const rawContacts = contactsInputMap[app.id] ?? draft.contacts.join(', ');
    const parsedContacts = rawContacts
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 25);

    return {
      ...draft,
      url: safeUrl,
      bridgeUrl: safeBridge,
      contacts: parsedContacts,
    };
  };

  const commitDraftIfChanged = async (
    app: ConnectedAtafApp,
    overrideDraft?: ConnectedAtafApp,
    showFeedback = false
  ): Promise<ConnectedAtafApp | null> => {
    const res = buildValidatedUpdatedApp(app, overrideDraft);
    if ('error' in res) {
      if (showFeedback) {
        setProbeMap((prev) => ({
          ...prev,
          [app.id]: { loading: false, ok: false, error: res.error },
        }));
      }
      return null;
    }

    const changed =
      res.url !== app.url ||
      res.bridgeUrl !== app.bridgeUrl ||
      res.userHandle !== app.userHandle ||
      res.statsText !== app.statsText ||
      res.contacts.join(',') !== app.contacts.join(',') ||
      res.connected !== app.connected;

    if (!changed && !showFeedback) {
      return res;
    }

    setSavingId(app.id);
    try {
      await onSaveApp(res);
      setDrafts((prev) => ({ ...prev, [app.id]: res }));
      setContactsInputMap((prev) => ({ ...prev, [app.id]: res.contacts.join(', ') }));
      setSavedId(app.id);
      if (selectedAppId === app.id && res.userHandle) {
        setRunnerSender(res.userHandle);
      }
      window.setTimeout(() => {
        setSavedId((curr) => (curr === app.id ? null : curr));
      }, 1800);
      return res;
    } catch (err) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: {
          loading: false,
          ok: false,
          error: err instanceof Error ? err.message : 'Could not save website settings.',
        },
      }));
      return null;
    } finally {
      setSavingId(null);
    }
  };

  const toggleConfigure = (app: ConnectedAtafApp) => {
    if (configuringId === app.id) {
      setConfiguringId(null);
      return;
    }
    setConfiguringId(app.id);
    setDrafts((prev) => ({ ...prev, [app.id]: { ...app } }));
    setContactsInputMap((prev) => ({
      ...prev,
      [app.id]: app.contacts.join(', '),
    }));
  };

  const handleSaveCard = async (app: ConnectedAtafApp) => {
    await commitDraftIfChanged(app, undefined, true);
  };

  const handleApplyDefaultBridge = async (app: ConnectedAtafApp) => {
    const draft = getDraft(app);
    const defaultBridge = getDefaultBridgeUrl(draft.url || app.url);
    if (!defaultBridge) return;
    const nextDraft: ConnectedAtafApp = { ...draft, bridgeUrl: defaultBridge };
    setDrafts((prev) => ({ ...prev, [app.id]: nextDraft }));
    await commitDraftIfChanged(app, nextDraft, true);
  };

  const handleToggleConnected = async (app: ConnectedAtafApp) => {
    const updated: ConnectedAtafApp = { ...app, connected: !app.connected };
    setDrafts((prev) => ({ ...prev, [app.id]: updated }));
    await onSaveApp(updated);
  };

  const handleProbe = async (app: ConnectedAtafApp) => {
    const synced =
      configuringId === app.id ? await commitDraftIfChanged(app, undefined, false) : null;
    const activeApp = synced || (configuringId === app.id ? getDraft(app) : app);
    const safeUrl = normalizeSafeHttpUrl(activeApp.url);
    if (!safeUrl) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: { loading: false, ok: false, error: 'Enter a valid https:// or http:// URL first.' },
      }));
      return;
    }

    setProbeMap((prev) => ({ ...prev, [app.id]: { loading: true } }));
    try {
      const res = await fetch('/api/ataf/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: safeUrl,
          bridgeUrl: activeApp.bridgeUrl.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        site?: { title: string; uri: string; snippet: string } | null;
        bridge?: { configured: boolean; reachable: boolean; httpStatus?: number; preview: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach site.');
      }
      if (!data.ok || !data.site) {
        setProbeMap((prev) => ({
          ...prev,
          [app.id]: {
            loading: false,
            ok: false,
            error: data.error || 'Could not fetch live site page.',
          },
        }));
        return;
      }

      const bridgeStatus: ProbeState['bridgeStatus'] = data.bridge?.configured
        ? data.bridge.reachable
          ? 'live'
          : 'unreachable'
        : 'none';

      setProbeMap((prev) => ({
        ...prev,
        [app.id]: {
          loading: false,
          ok: true,
          title: data.site?.title || app.name,
          snippet: data.site?.snippet?.slice(0, 220) || '',
          bridgeStatus,
          bridgeHttpStatus: data.bridge?.httpStatus,
        },
      }));
    } catch (err) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: {
          loading: false,
          ok: false,
          error: err instanceof Error ? err.message : 'Probe failed.',
        },
      }));
    }
  };

  const handleProbeAll = async () => {
    setTestingAll(true);
    try {
      await Promise.all(apps.map((a) => handleProbe(a)));
    } finally {
      setTestingAll(false);
    }
  };

  const handleAddCustomApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedName = newName.trim().slice(0, 80);
    const safeUrl = normalizeSafeHttpUrl(newUrl);
    if (!trimmedName || !safeUrl) {
      setFormError('Please provide a site name and valid https:// or http:// website URL.');
      return;
    }
    const safeBridge = newBridgeUrl.trim() ? normalizeSafeHttpUrl(newBridgeUrl) : '';
    if (newBridgeUrl.trim() && !safeBridge) {
      setFormError('Bridge API URL must start with https:// or http://.');
      return;
    }

    const idBase = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const id = `${idBase || 'site'}_${Date.now().toString(36)}`;
    const parsedContacts = newContacts
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 25);

    const created: ConnectedAtafApp = {
      id,
      ownerUid: apps[0]?.ownerUid || 'guest',
      name: trimmedName,
      url: safeUrl,
      category: newCategory,
      description: new URL(safeUrl).hostname,
      userHandle: '',
      contacts: parsedContacts,
      statsText: '',
      bridgeUrl: safeBridge,
      connected: true,
      isBuiltIn: false,
    };

    try {
      await onSaveApp(created);
      setNewName('');
      setNewUrl('');
      setNewContacts('');
      setNewBridgeUrl('');
      setShowAddForm(false);
      setSelectedAppId(created.id);
      setConfiguringId(created.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add website.');
    }
  };

  const buildChatPromptForRunner = (): string => {
    if (!selectedRunnerApp) return '';
    const sender = runnerSender.trim() || selectedRunnerApp.userHandle || 'guest';
    const recipient = runnerRecipient.trim() || selectedRunnerApp.contacts[0] || 'ATAF';
    if (runnerAction === 'send_message') {
      return `${sender} text ${recipient} in ${selectedRunnerApp.name} ${runnerMessage.trim() || 'Hey!'}`;
    }
    if (runnerAction === 'check_rank') {
      return `Check rank of ${sender} in ${selectedRunnerApp.name}${runnerQuery.trim() ? ` — ${runnerQuery.trim()}` : ''}`;
    }
    if (runnerAction === 'check_stats') {
      return `Check stats and WPM of ${sender} in ${selectedRunnerApp.name}${runnerQuery.trim() ? ` — ${runnerQuery.trim()}` : ''}`;
    }
    return `Read and summarize ${selectedRunnerApp.url}${runnerQuery.trim() ? ` — ${runnerQuery.trim()}` : ''}`;
  };

  const handleRunDirectly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRunnerApp || runningDirect) return;
    setRunningDirect(true);
    setRunnerError('');
    try {
      const res = await fetch('/api/ataf/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app: selectedRunnerApp,
          actionType: runnerAction,
          sender: runnerSender.trim() || selectedRunnerApp.userHandle || '',
          recipient: runnerRecipient.trim() || selectedRunnerApp.contacts[0] || 'ATAF',
          message: runnerMessage.trim(),
          query: runnerQuery.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        actionRecord?: AtafActionRecord;
        siteContext?: { title?: string; snippet?: string } | null;
        bridgeOutputText?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.actionRecord) {
        throw new Error(data.error || 'Could not execute action.');
      }
      setLatestOutcome({
        actionRecord: data.actionRecord,
        siteTitle: data.siteContext?.title,
        siteSnippet: data.siteContext?.snippet,
        bridgeOutputText: data.bridgeOutputText,
      });
      onRecordAction?.(data.actionRecord);
    } catch (err) {
      setRunnerError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setRunningDirect(false);
    }
  };

  const configuringApp = apps.find((a) => a.id === configuringId) || null;
  const configuringDraft = configuringApp ? getDraft(configuringApp) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg ${theme.accentBg} text-white flex items-center justify-center shrink-0`}>
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-display leading-tight">{t.connect.title}</h2>
              <p className={`text-xs ${theme.textSecondary}`}>{t.connect.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
              isCloudSynced
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
            }`}
          >
            {isCloudSynced ? t.connect.cloudSynced : t.connect.savedLocally}
          </span>
          <button
            type="button"
            disabled={testingAll}
            onClick={() => void handleProbeAll()}
            className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 whitespace-nowrap`}
          >
            <Activity className={`w-3.5 h-3.5 ${theme.accentText} ${testingAll ? 'animate-pulse' : ''}`} />
            {testingAll ? t.connect.testingAllBtn : t.connect.testAllBtn}
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            <Plus className="w-3.5 h-3.5" />
            {t.connect.addWebsite}
          </button>
        </div>
      </section>

      {/* Add Custom Website Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddCustomApp(e)}
          className={`rounded-xl border border-amber-500/40 ${theme.bgSurface} p-5 space-y-4`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-display">{t.connect.addFormTitle}</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className={`p-1 rounded-md ${theme.textSecondary} hover:opacity-100`}
              aria-label={t.common.cancel}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.siteName}</span>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="ATAF Film Hub"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.siteUrl}</span>
              <input
                type="text"
                required
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.vercel.app"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.category}</span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ConnectedAtafApp['category'])}
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              >
                <option value="custom">{t.connect.categories.custom}</option>
                <option value="chat">{t.connect.categories.chat}</option>
                <option value="game">{t.connect.categories.game}</option>
                <option value="typing">{t.connect.categories.typing}</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.contactsOpt}</span>
              <input
                type="text"
                value={newContacts}
                onChange={(e) => setNewContacts(e.target.value)}
                placeholder="ATAF"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>
            <label className="space-y-1 text-xs md:col-span-2">
              <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.bridgeOpt}</span>
              <input
                type="text"
                value={newBridgeUrl}
                onChange={(e) => setNewBridgeUrl(e.target.value)}
                placeholder="https://your-app.vercel.app/api/amber-bridge"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} font-mono`}
              />
            </label>
          </div>
          {formError && (
            <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {formError}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className={`px-3 py-2 rounded-lg border ${theme.border} text-xs font-semibold`}
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white`}
            >
              {t.connect.connectBtn}
            </button>
          </div>
        </form>
      )}

      {/* Uniform, Balanced App Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {apps.map((app) => {
          const Icon = getCategoryIcon(app.category);
          const probe = probeMap[app.id];
          const safeAppHref = normalizeSafeHttpUrl(app.url);
          const isSelected = selectedRunnerApp?.id === app.id;
          const isConfiguring = configuringId === app.id;
          const builtInDesc =
            app.id === 'chatterchap' || app.id === 'janisland' || app.id === 'atomic-typing'
              ? t.connect.builtInDescs[app.id]
              : app.description;

          return (
            <div
              key={app.id}
              className={`rounded-xl border transition-colors p-4 flex flex-col justify-between gap-3.5 ${
                isSelected || isConfiguring
                  ? `border-amber-500/70 ${theme.bgSurface} ring-1 ring-amber-500/30`
                  : `${theme.border} ${theme.bgSurface}`
              }`}
            >
              <div className="space-y-3">
                {/* Top App Bar */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg ${theme.bgSubtle} border ${theme.border} flex items-center justify-center shrink-0`}
                    >
                      <Icon className={`w-4 h-4 ${theme.accentText}`} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold font-display truncate">{app.name}</h3>
                      {safeAppHref && (
                        <a
                          href={safeAppHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-[11px] ${theme.accentText} hover:underline inline-flex items-center gap-1 truncate max-w-full`}
                        >
                          <span className="truncate">{new URL(safeAppHref).hostname}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleConnected(app)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 transition-colors ${
                      !app.connected
                        ? `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                        : probe?.ok === true
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                        : probe?.ok === false
                        ? 'border-red-500/40 bg-red-500/10 text-red-400'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                    }`}
                  >
                    {!app.connected
                      ? t.connect.paused
                      : probe?.loading
                      ? '...'
                      : probe?.ok === true
                      ? probe.bridgeStatus === 'live'
                        ? t.connect.bridgeLive
                        : t.connect.onlineLabel
                      : probe?.ok === false
                      ? t.connect.offlineLabel
                      : t.connect.webSyncReady}
                  </button>
                </div>

                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>{builtInDesc}</p>

                {/* Clean 2-row Profile Strip */}
                <div className={`rounded-lg border ${theme.border} ${theme.bgSubtle} px-3 py-2 text-xs space-y-1`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={theme.textSecondary}>{t.connect.handleLabel}</span>
                    <span className="font-semibold truncate">
                      {app.userHandle ? `@${app.userHandle.replace(/^@/, '')}` : t.connect.notSyncedYet}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={theme.textSecondary}>{t.connect.bridgeUrlLabel}</span>
                    <span className="font-medium truncate">
                      {app.bridgeUrl
                        ? `${t.connect.syncedLabel} (${new URL(app.bridgeUrl).hostname})`
                        : t.connect.ready}
                    </span>
                  </div>
                </div>

                {/* Live Probe Output */}
                {probe && !probe.loading && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                      probe.ok
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-red-500/40 bg-red-500/10 text-red-400'
                    }`}
                  >
                    {probe.ok ? (
                      <>
                        <div className="font-semibold text-emerald-400 truncate">
                          {probe.title}
                        </div>
                        {probe.snippet && (
                          <p className={`line-clamp-2 ${theme.textSecondary}`}>{probe.snippet}</p>
                        )}
                      </>
                    ) : (
                      <span>{probe.error || 'Could not reach website.'}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Footer Actions */}
              <div className={`pt-2.5 border-t ${theme.border} flex flex-wrap items-center justify-between gap-1.5`}>
                <button
                  type="button"
                  onClick={() => handleSelectRunnerApp(app)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                    isSelected
                      ? `${theme.accentBg} text-white`
                      : `border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} hover:opacity-90`
                  }`}
                >
                  <Play className="w-3 h-3" />
                  {t.connect.runHereBtn}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={probe?.loading}
                    onClick={() => void handleProbe(app)}
                    className={`px-2 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50`}
                    title={t.connect.testLinkBtn}
                  >
                    <RefreshCw className={`w-3 h-3 ${probe?.loading ? 'animate-spin' : ''}`} />
                    {t.connect.testLinkBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleConfigure(app)}
                    className={`px-2 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1 ${
                      isConfiguring
                        ? 'border-amber-500 bg-amber-500/15 text-amber-400'
                        : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100`
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    {isConfiguring ? t.connect.doneBtn : t.connect.configureBtn}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dedicated Configuration Panel (opens cleanly below cards so grid stays symmetrical) */}
      {configuringApp && configuringDraft && (
        <section className={`rounded-xl border border-amber-500/40 ${theme.bgSurface} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className={`w-4 h-4 ${theme.accentText}`} />
              <h3 className="text-sm font-bold font-display">
                {configuringApp.name} — {t.connect.configPanelTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setConfiguringId(null)}
              className={`p-1.5 rounded-md border ${theme.border} ${theme.textSecondary} hover:opacity-100`}
              aria-label={t.connect.doneBtn}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>
                {configuringApp.category === 'chat'
                  ? t.connect.yourUsernameLabel
                  : t.connect.yourHandleLabel}
              </span>
              <input
                type="text"
                maxLength={80}
                value={configuringDraft.userHandle}
                onChange={(e) => updateDraftField(configuringApp, 'userHandle', e.target.value)}
                onBlur={() => void commitDraftIfChanged(configuringApp)}
                placeholder={
                  configuringApp.category === 'game' || configuringApp.category === 'typing'
                    ? 'ATAF'
                    : 'your_username'
                }
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>
                {configuringApp.category === 'chat'
                  ? t.connect.textersLabel
                  : t.connect.contactsFieldLabel}
              </span>
              <input
                type="text"
                value={contactsInputMap[configuringApp.id] ?? configuringDraft.contacts.join(', ')}
                onChange={(e) =>
                  setContactsInputMap((prev) => ({ ...prev, [configuringApp.id]: e.target.value }))
                }
                onBlur={() => void commitDraftIfChanged(configuringApp)}
                placeholder="ATAF"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>
                {configuringApp.category === 'game'
                  ? t.connect.syncedRankLabel
                  : configuringApp.category === 'typing'
                  ? t.connect.syncedWpmLabel
                  : t.connect.syncedNoteLabel}
              </span>
              <textarea
                rows={2}
                maxLength={400}
                value={configuringDraft.statsText}
                onChange={(e) => updateDraftField(configuringApp, 'statsText', e.target.value)}
                onBlur={() => void commitDraftIfChanged(configuringApp)}
                placeholder={
                  configuringApp.category === 'game'
                    ? 'e.g. Hall of Champions · Level 12 · King Richard'
                    : configuringApp.category === 'typing'
                    ? 'e.g. 68 WPM · 98% Accuracy · Level 4'
                    : 'ATAF'
                }
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} resize-none`}
              />
            </label>

            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className={`font-semibold ${theme.textSecondary}`}>
                  {t.connect.liveBridgeLabel}
                </span>
                <button
                  type="button"
                  onClick={() => void handleApplyDefaultBridge(configuringApp)}
                  className={`text-[11px] font-semibold ${theme.accentText} hover:underline`}
                >
                  {t.connect.useDefaultBridge}
                </button>
              </div>
              <input
                type="text"
                maxLength={300}
                value={configuringDraft.bridgeUrl}
                onChange={(e) => updateDraftField(configuringApp, 'bridgeUrl', e.target.value)}
                onBlur={() => void commitDraftIfChanged(configuringApp)}
                placeholder={getDefaultBridgeUrl(configuringApp.url)}
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} font-mono`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingId === configuringApp.id}
                onClick={() => void handleSaveCard(configuringApp)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5`}
              >
                {savedId === configuringApp.id ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    {t.connect.syncedBtn}
                  </>
                ) : savingId === configuringApp.id ? (
                  t.connect.syncing
                ) : (
                  t.connect.saveSync
                )}
              </button>
              {normalizeSafeHttpUrl(configuringApp.url) && (
                <a
                  href={normalizeSafeHttpUrl(configuringApp.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1.5`}
                >
                  {t.connect.openApp(configuringApp.name)}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {!configuringApp.isBuiltIn && (
              <button
                type="button"
                onClick={() => {
                  const removeId = configuringApp.id;
                  setConfiguringId(null);
                  void onDeleteApp(removeId);
                }}
                className="px-3 py-2 rounded-lg border border-red-500/40 text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.common.remove}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Interactive Quick Action Studio (runs directly here OR in AI Chat) */}
      <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className={`w-4 h-4 ${theme.accentText}`} />
              <h3 className="text-sm font-bold font-display">{t.connect.runnerTitle}</h3>
            </div>
            <p className={`text-xs ${theme.textSecondary} mt-0.5`}>{t.connect.runnerDesc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {apps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => handleSelectRunnerApp(app)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedRunnerApp?.id === app.id
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100`
                }`}
              >
                {app.name}
              </button>
            ))}
          </div>
        </div>

        {/* Action Mode Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'send_message', label: t.connect.actionSendMsg },
              { id: 'check_rank', label: t.connect.actionCheckRank },
              { id: 'check_stats', label: t.connect.actionCheckStats },
              { id: 'open_link', label: t.connect.actionInspectSite },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setRunnerAction(tab.id);
                setRunnerError('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                runnerAction === tab.id
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                  : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleRunDirectly(e)} className="space-y-3">
          {runnerAction === 'send_message' ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs">
                <span className={`font-semibold ${theme.textSecondary}`}>
                  {t.connect.fromLabel.replace(':', '')}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={runnerSender}
                  onChange={(e) => setRunnerSender(e.target.value)}
                  placeholder="your_username"
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className={`font-semibold ${theme.textSecondary}`}>
                  {t.connect.toLabel.replace(':', '')}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={runnerRecipient}
                  onChange={(e) => setRunnerRecipient(e.target.value)}
                  placeholder="ATAF"
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
                />
              </label>
              <label className="space-y-1 text-xs md:col-span-2">
                <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.messageLabel}</span>
                <input
                  type="text"
                  maxLength={350}
                  value={runnerMessage}
                  onChange={(e) => setRunnerMessage(e.target.value)}
                  placeholder={t.connect.messagePlaceholder}
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.yourHandleLabel}</span>
                <input
                  type="text"
                  maxLength={60}
                  value={runnerSender}
                  onChange={(e) => setRunnerSender(e.target.value)}
                  placeholder="ATAF"
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
                />
              </label>
              <label className="space-y-1 text-xs md:col-span-2">
                <span className={`font-semibold ${theme.textSecondary}`}>{t.connect.queryLabel}</span>
                <input
                  type="text"
                  maxLength={250}
                  value={runnerQuery}
                  onChange={(e) => setRunnerQuery(e.target.value)}
                  placeholder={t.connect.queryPlaceholder}
                  className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
                />
              </label>
            </div>
          )}

          {runnerError && (
            <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {runnerError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={runningDirect || !selectedRunnerApp}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Play className="w-3.5 h-3.5" />
              {runningDirect ? t.connect.runningBtn : t.connect.runHereBtn}
            </button>
            <button
              type="button"
              disabled={!selectedRunnerApp}
              onClick={() => onRunPrompt(buildChatPromptForRunner())}
              className={`px-4 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90`}
            >
              <Send className={`w-3.5 h-3.5 ${theme.accentText}`} />
              {t.connect.askInChatBtn}
            </button>
          </div>
        </form>

        {/* Live Action Output Card */}
        {latestOutcome && (
          <div className={`rounded-xl border border-amber-500/40 ${theme.bgSubtle} p-4 space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold font-display">{t.connect.latestResultTitle}</span>
                <span className="text-xs font-semibold">{latestOutcome.actionRecord.appName}</span>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                    getActionStatusMeta(latestOutcome.actionRecord.status).cls
                  }`}
                >
                  {getActionStatusMeta(latestOutcome.actionRecord.status).label}
                </span>
              </div>
              {normalizeSafeHttpUrl(latestOutcome.actionRecord.launchUrl) && (
                <a
                  href={normalizeSafeHttpUrl(latestOutcome.actionRecord.launchUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5`}
                >
                  {t.connect.openApp(latestOutcome.actionRecord.appName)}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            <p className="text-xs font-medium">{latestOutcome.actionRecord.summary}</p>
            {latestOutcome.siteTitle && (
              <div className={`rounded-lg border ${theme.border} ${theme.bgSurface} p-3 space-y-1 text-xs`}>
                <div className="font-bold">{latestOutcome.siteTitle}</div>
                {latestOutcome.siteSnippet && (
                  <p className={`text-[11px] leading-relaxed ${theme.textSecondary} line-clamp-4`}>
                    {latestOutcome.siteSnippet}
                  </p>
                )}
              </div>
            )}
            {latestOutcome.bridgeOutputText && (
              <pre className={`rounded-lg border ${theme.border} ${theme.bgSurface} p-3 text-[11px] font-mono overflow-x-auto`}>
                {latestOutcome.bridgeOutputText}
              </pre>
            )}
          </div>
        )}
      </section>

      {/* Recent Cross-Site Actions Outbox + Optional Webhook Spec */}
      <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Send className={`w-4 h-4 ${theme.accentText}`} />
            <h3 className="text-sm font-bold font-display">{t.connect.outboxTitle(actions.length)}</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowBridgeSpec((v) => !v)}
            className={`px-2.5 py-1 rounded-md border ${theme.border} ${theme.bgSubtle} text-[11px] font-semibold inline-flex items-center gap-1`}
          >
            <Code2 className={`w-3.5 h-3.5 ${theme.accentText}`} />
            {showBridgeSpec ? t.connect.hideBridgeSpec : t.connect.showBridgeSpec}
          </button>
        </div>

        {showBridgeSpec && (
          <div className={`rounded-lg border ${theme.border} ${theme.bgSubtle} p-3.5 text-xs font-mono space-y-2 overflow-x-auto`}>
            <div className={`font-sans ${theme.textSecondary}`}>{t.connect.bridgeSpecDesc}</div>
            <pre className="leading-relaxed">{`POST https://your-ataf-site/api/amber-bridge
{
  "source": "amberfire",
  "appId": "chatterchap | janisland | atomic-typing",
  "action": "send_message | check_rank | check_stats | open_link",
  "username": "your_username",
  "to": "ATAF",
  "message": "Hey, want to play?"
}`}</pre>
          </div>
        )}

        {actions.length === 0 ? (
          <p className={`text-xs ${theme.textSecondary}`}>{t.connect.emptyActions}</p>
        ) : (
          <div className="space-y-2">
            {actions.slice(0, 12).map((act) => {
              const meta = getActionStatusMeta(act.status);
              const safeLaunch = normalizeSafeHttpUrl(act.launchUrl);
              return (
                <div
                  key={act.id}
                  className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold">{act.appName}</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${meta.cls}`}>
                        {meta.label}
                      </span>
                      {act.actionType === 'send_message' && (
                        <>
                          <span className={`text-xs ${theme.textSecondary}`}>
                            {t.connect.fromLabel}{' '}
                            <strong className={theme.textPrimary}>{act.sender || 'guest'}</strong>
                          </span>
                          <span className={`text-xs ${theme.textSecondary}`}>
                            {t.connect.toLabel}{' '}
                            <strong className={theme.textPrimary}>{act.recipient || 'Friend'}</strong>
                          </span>
                        </>
                      )}
                    </div>
                    {act.payload && act.actionType === 'send_message' && (
                      <div className="text-xs font-medium break-words">&ldquo;{act.payload}&rdquo;</div>
                    )}
                    <p className={`text-xs ${theme.textSecondary} break-words`}>{act.summary}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {act.payload && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(act.payload);
                          setCopiedActionId(act.id);
                          window.setTimeout(() => {
                            setCopiedActionId((curr) => (curr === act.id ? null : curr));
                          }, 1500);
                        }}
                        className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSurface} text-xs font-medium inline-flex items-center gap-1`}
                      >
                        {copiedActionId === act.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedActionId === act.id ? t.common.copied : t.common.copy}
                      </button>
                    )}
                    {safeLaunch && (
                      <a
                        href={safeLaunch}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1`}
                      >
                        {t.connect.openApp(act.appName)}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
