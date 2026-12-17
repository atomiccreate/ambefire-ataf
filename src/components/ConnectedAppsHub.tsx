import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Keyboard,
  Link2,
  MessageCircle,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Wifi,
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
  defaultHandle?: string;
  language?: AppLanguage;
  onSaveApp: (app: ConnectedAtafApp) => Promise<void> | void;
  onDeleteApp: (appId: string) => Promise<void> | void;
  onRunPrompt: (prompt: string) => void;
  onRecordAction?: (action: AtafActionRecord) => void;
}

interface SyncState {
  syncing: boolean;
  justSynced?: boolean;
  siteTitle?: string;
  siteSnippet?: string;
  bridgeLive?: boolean;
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
  defaultHandle = '',
  language = 'en',
  onSaveApp,
  onDeleteApp,
  onRunPrompt,
  onRecordAction,
}: ConnectedAppsHubProps) {
  const t = getTranslations(language);

  // Optional editor drawer (hidden by default so sync never interrupts)
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ConnectedAtafApp>>({});
  const [contactsInputMap, setContactsInputMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [syncMap, setSyncMap] = useState<Record<string, SyncState>>({});
  const [syncingAll, setSyncingAll] = useState(false);
  const [copiedActionId, setCopiedActionId] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string>('');

  // Quick 2-field Add Website form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<ConnectedAtafApp['category']>('custom');
  const [addingCustom, setAddingCustom] = useState(false);
  const [formError, setFormError] = useState('');
  const [showBridgeSpec, setShowBridgeSpec] = useState(false);

  // ChatterChap Wi-Fi quick link & contact manager
  const chatterApp = apps.find((a) => a.id === 'chatterchap');
  const [wifiUsername, setWifiUsername] = useState<string>(
    () => chatterApp?.userHandle || defaultHandle || ''
  );
  const [newContactName, setNewContactName] = useState<string>('');
  const [wifiSyncing, setWifiSyncing] = useState<boolean>(false);
  const [wifiStatusNote, setWifiStatusNote] = useState<string>('');

  useEffect(() => {
    if (chatterApp?.userHandle && !wifiUsername) {
      setWifiUsername(chatterApp.userHandle);
    } else if (!wifiUsername && defaultHandle) {
      setWifiUsername(defaultHandle);
    }
  }, [chatterApp?.userHandle, defaultHandle, wifiUsername]);

  // Quick Action Runner state
  const [selectedAppId, setSelectedAppId] = useState<string>(() => apps[0]?.id || 'chatterchap');
  const selectedRunnerApp = apps.find((a) => a.id === selectedAppId) || apps[0];
  const [runnerAction, setRunnerAction] = useState<RunnerActionType>(() =>
    getDefaultRunnerAction(apps[0])
  );
  const [runnerSender, setRunnerSender] = useState<string>(defaultHandle || '');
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
    } else if (!runnerSender && defaultHandle) {
      setRunnerSender(defaultHandle);
    }
    if (!runnerRecipient || /^@?leena$/i.test(runnerRecipient.trim())) {
      setRunnerRecipient(selectedRunnerApp.contacts[0] || 'ATAF');
    }
  }, [
    selectedRunnerApp?.id,
    selectedRunnerApp?.contacts,
    selectedRunnerApp?.userHandle,
    defaultHandle,
    runnerRecipient,
    runnerSender,
  ]);

  const handleSelectRunnerApp = (app: ConnectedAtafApp) => {
    setSelectedAppId(app.id);
    setRunnerAction(getDefaultRunnerAction(app));
    setRunnerSender(app.userHandle || defaultHandle || '');
    setRunnerRecipient(app.contacts[0] || 'ATAF');
    setRunnerError('');
  };

  const getActionStatusMeta = (status: AtafActionRecord['status']): { label: string; cls: string } => {
    switch (status) {
      case 'sent_live':
        return {
          label: t.chat.sentLive,
          cls: 'border-emerald-500/40 text-emerald-400',
        };
      case 'queued_handoff':
        return {
          label: t.chat.readyToSend,
          cls: 'border-amber-500/40 text-amber-400',
        };
      case 'synced_read':
        return {
          label: t.chat.synced,
          cls: 'border-emerald-500/40 text-emerald-400',
        };
      case 'contact_not_found':
        return {
          label: t.chat.contactNotFound,
          cls: 'border-rose-500/40 text-rose-400',
        };
      default:
        return {
          label: t.chat.needsSync,
          cls: 'border-rose-500/40 text-rose-400',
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

  // Silent background metadata probe — never interrupts user flow
  const silentProbeApp = async (targetApp: ConnectedAtafApp) => {
    const safeUrl = normalizeSafeHttpUrl(targetApp.url);
    if (!safeUrl) {
      setSyncMap((prev) => ({
        ...prev,
        [targetApp.id]: { syncing: false, justSynced: true },
      }));
      return;
    }

    try {
      const res = await fetch('/api/ataf/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: safeUrl,
          bridgeUrl: targetApp.bridgeUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        site?: { title?: string; snippet?: string } | null;
        bridge?: { reachable?: boolean };
      };
      setSyncMap((prev) => ({
        ...prev,
        [targetApp.id]: {
          syncing: false,
          justSynced: true,
          siteTitle: data.ok && data.site?.title ? data.site.title : targetApp.name,
          siteSnippet: data.ok && data.site?.snippet ? data.site.snippet.slice(0, 180) : undefined,
          bridgeLive: Boolean(data.bridge?.reachable),
        },
      }));
    } catch {
      setSyncMap((prev) => ({
        ...prev,
        [targetApp.id]: {
          syncing: false,
          justSynced: true,
          siteTitle: targetApp.name,
        },
      }));
    }
  };

  // Claude-style one-click Sync to App: zero popups, zero interruptions
  const handleOneClickSync = async (app: ConnectedAtafApp) => {
    setSyncMap((prev) => ({
      ...prev,
      [app.id]: { ...prev[app.id], syncing: true },
    }));

    const cleanDefaultHandle = defaultHandle.trim().replace(/^@/, '').slice(0, 80);
    const syncedApp: ConnectedAtafApp = {
      ...app,
      connected: true,
      userHandle: app.userHandle.trim() || cleanDefaultHandle,
      contacts: app.contacts.length > 0 ? app.contacts : ['ATAF'],
    };

    try {
      await onSaveApp(syncedApp);
      setDrafts((prev) => ({ ...prev, [app.id]: syncedApp }));
      setSelectedAppId(syncedApp.id);
      if (syncedApp.userHandle) {
        setRunnerSender(syncedApp.userHandle);
      }
    } catch {
      // Keep local sync responsive even on transient save lag
    }

    await silentProbeApp(syncedApp);
  };

  const handleSyncAllApps = async () => {
    if (syncingAll) return;
    setSyncingAll(true);
    try {
      await Promise.all(apps.map((a) => handleOneClickSync(a)));
    } finally {
      setSyncingAll(false);
    }
  };

  const handlePauseApp = async (app: ConnectedAtafApp) => {
    const updated: ConnectedAtafApp = { ...app, connected: false };
    setDrafts((prev) => ({ ...prev, [app.id]: updated }));
    setSyncMap((prev) => ({
      ...prev,
      [app.id]: { syncing: false, justSynced: false },
    }));
    await onSaveApp(updated);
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
    setConfigError('');
    const res = buildValidatedUpdatedApp(app, overrideDraft);
    if ('error' in res) {
      if (showFeedback) setConfigError(res.error);
      return null;
    }

    const changed =
      res.url !== app.url ||
      res.bridgeUrl !== app.bridgeUrl ||
      res.userHandle !== app.userHandle ||
      res.statsText !== app.statsText ||
      res.contacts.join(',') !== app.contacts.join(',') ||
      res.connected !== app.connected;

    if (!changed && !showFeedback) return res;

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
      setConfigError(err instanceof Error ? err.message : 'Could not save website settings.');
      return null;
    } finally {
      setSavingId(null);
    }
  };

  const toggleConfigure = (app: ConnectedAtafApp) => {
    setConfigError('');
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

  const handleApplyDefaultBridge = async (app: ConnectedAtafApp) => {
    const draft = getDraft(app);
    const defaultBridge = getDefaultBridgeUrl(draft.url || app.url);
    if (!defaultBridge) return;
    const nextDraft: ConnectedAtafApp = { ...draft, bridgeUrl: defaultBridge };
    setDrafts((prev) => ({ ...prev, [app.id]: nextDraft }));
    await commitDraftIfChanged(app, nextDraft, true);
  };

  const handleAddCustomApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedName = newName.trim().slice(0, 80);
    const safeUrl = normalizeSafeHttpUrl(newUrl);
    if (!trimmedName || !safeUrl) {
      setFormError('Enter a site name and valid https:// or http:// URL.');
      return;
    }

    setAddingCustom(true);
    const idBase = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const id = `${idBase || 'site'}_${Date.now().toString(36)}`;
    const cleanDefaultHandle = defaultHandle.trim().replace(/^@/, '').slice(0, 80);

    const created: ConnectedAtafApp = {
      id,
      ownerUid: apps[0]?.ownerUid || 'guest',
      name: trimmedName,
      url: safeUrl,
      category: newCategory,
      description: `Connected website · ${new URL(safeUrl).hostname}`,
      userHandle: cleanDefaultHandle,
      contacts: ['ATAF'],
      statsText: '',
      bridgeUrl: '',
      connected: true,
      isBuiltIn: false,
    };

    try {
      await onSaveApp(created);
      setNewName('');
      setNewUrl('');
      setNewCategory('custom');
      setShowAddForm(false);
      setSelectedAppId(created.id);
      setSyncMap((prev) => ({
        ...prev,
        [created.id]: { syncing: true },
      }));
      void silentProbeApp(created);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add website.');
    } finally {
      setAddingCustom(false);
    }
  };

  const buildChatPromptForApp = (app: ConnectedAtafApp): string => {
    const handle = app.userHandle.trim() || defaultHandle.trim() || 'me';
    if (app.category === 'chat') {
      return `In ${app.name}, check or help message ${app.contacts[0] || 'ATAF'} as ${handle}`;
    }
    if (app.category === 'game') {
      return `Check ${handle}'s rank and highlights on ${app.name} (${app.url})`;
    }
    if (app.category === 'typing') {
      return `Check ${handle}'s WPM stats and progress on ${app.name} (${app.url})`;
    }
    return `Read and summarize ${app.name} (${app.url})`;
  };

  const handleWifiLinkChatterChap = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatterApp || wifiSyncing) return;
    setWifiSyncing(true);
    setWifiStatusNote('');
    const cleanUser = wifiUsername.trim().replace(/^@/, '').slice(0, 80);
    const updated: ConnectedAtafApp = {
      ...chatterApp,
      connected: true,
      userHandle: cleanUser,
      contacts: chatterApp.contacts.length > 0 ? chatterApp.contacts : ['ATAF'],
    };
    try {
      await onSaveApp(updated);
      setDrafts((prev) => ({ ...prev, [chatterApp.id]: updated }));
      if (cleanUser) setRunnerSender(cleanUser);
      await silentProbeApp(updated);
      setWifiStatusNote(
        cleanUser
          ? `Linked @${cleanUser} over Wi-Fi — just say "Text <contact>" in chat!`
          : 'Linked over Wi-Fi — add contacts below and say "Text <contact>" in chat!'
      );
    } catch {
      setWifiStatusNote('Could not save Wi-Fi link settings.');
    } finally {
      setWifiSyncing(false);
    }
  };

  const handleAddChatterContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatterApp) return;
    const clean = newContactName.trim().slice(0, 80);
    if (!clean) return;
    const exists = chatterApp.contacts.some(
      (c) => c.replace(/^@/, '').toLowerCase() === clean.replace(/^@/, '').toLowerCase()
    );
    if (exists) {
      setNewContactName('');
      return;
    }
    const nextContacts = [...chatterApp.contacts, clean].slice(0, 25);
    const updated: ConnectedAtafApp = {
      ...chatterApp,
      connected: true,
      contacts: nextContacts,
    };
    setNewContactName('');
    await onSaveApp(updated);
    setDrafts((prev) => ({ ...prev, [chatterApp.id]: updated }));
    setContactsInputMap((prev) => ({ ...prev, [chatterApp.id]: nextContacts.join(', ') }));
  };

  const handleRemoveChatterContact = async (contactToRemove: string) => {
    if (!chatterApp) return;
    const nextContacts = chatterApp.contacts.filter((c) => c !== contactToRemove);
    const updated: ConnectedAtafApp = {
      ...chatterApp,
      contacts: nextContacts,
    };
    await onSaveApp(updated);
    setDrafts((prev) => ({ ...prev, [chatterApp.id]: updated }));
    setContactsInputMap((prev) => ({ ...prev, [chatterApp.id]: nextContacts.join(', ') }));
  };

  const buildChatPromptForRunner = (): string => {
    if (!selectedRunnerApp) return '';
    const sender = runnerSender.trim() || selectedRunnerApp.userHandle || 'guest';
    const recipient = runnerRecipient.trim() || selectedRunnerApp.contacts[0] || 'ATAF';
    if (runnerAction === 'send_message') {
      return `Text ${recipient} ${runnerMessage.trim() || 'Hey!'}`;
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
  const connectedCount = apps.filter((a) => a.connected).length;

  return (
    <div className="space-y-5">
      {/* Claude-Style Connectors Directory Header */}
      <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg ${theme.accentBg} text-white flex items-center justify-center shrink-0`}>
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold font-display leading-tight">{t.connect.title}</h2>
                <span className={theme.textSecondary} aria-hidden="true">·</span>
                <span className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
                  {connectedCount}/{apps.length} synced
                </span>
                <span className={theme.textSecondary} aria-hidden="true">·</span>
                <span
                  className={`text-xs font-medium ${
                    isCloudSynced ? 'text-emerald-400' : theme.textSecondary
                  }`}
                >
                  {isCloudSynced ? t.connect.cloudSynced : t.connect.savedLocally}
                </span>
              </div>
              <p className={`text-xs ${theme.textSecondary} mt-0.5`}>
                Link your ChatterChap account over Wi-Fi with zero Bridge URL setup—just name contacts in chat like Siri.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={syncingAll}
            onClick={() => void handleSyncAllApps()}
            className={`px-3.5 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 whitespace-nowrap`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${theme.accentText} ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Syncing Apps...' : 'Sync All Apps'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setShowAddForm((v) => !v);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.connect.addWebsite}</span>
          </button>
        </div>
      </section>

      {/* Easy ChatterChap Wi-Fi Account Link & Siri-Style Contacts */}
      {chatterApp && (
        <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-9 h-9 rounded-lg ${theme.bgSubtle} border ${theme.border} flex items-center justify-center shrink-0`}>
                <Wifi className={`w-4 h-4 ${chatterApp.connected ? 'text-emerald-400' : theme.accentText}`} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold font-display">ChatterChap Wi-Fi Account &amp; Contacts</h3>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      chatterApp.connected
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                        : `${theme.border} ${theme.textSecondary}`
                    }`}
                  >
                    {chatterApp.connected ? 'Linked via Wi-Fi · No Bridge URL Needed' : 'Paused'}
                  </span>
                </div>
                <p className={`text-xs ${theme.textSecondary} mt-0.5`}>
                  Save your username and contacts once—then say &ldquo;Text ATAF hey!&rdquo; in chat. Unknown names automatically reply &ldquo;Contact not found&rdquo; like Siri.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={(e) => void handleWifiLinkChatterChap(e)} className="space-y-2">
              <label className="block text-xs font-semibold">
                <span className={theme.textSecondary}>Your ChatterChap Username</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={wifiUsername}
                  onChange={(e) => setWifiUsername(e.target.value)}
                  placeholder="your_username"
                  className={`flex-1 px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} text-xs`}
                />
                <button
                  type="submit"
                  disabled={wifiSyncing}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50`}
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>{wifiSyncing ? 'Linking...' : 'Link via Wi-Fi'}</span>
                </button>
              </div>
              {wifiStatusNote && (
                <p className="text-[11px] text-emerald-400 font-medium">{wifiStatusNote}</p>
              )}
            </form>

            <div className="space-y-2">
              <form onSubmit={(e) => void handleAddChatterContact(e)} className="space-y-2">
                <label className="block text-xs font-semibold">
                  <span className={theme.textSecondary}>
                    Saved Contacts ({chatterApp.contacts.length})
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    placeholder="Add contact name (e.g. Alex, Maya)"
                    className={`flex-1 px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} text-xs`}
                  />
                  <button
                    type="submit"
                    className={`px-3.5 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap`}
                  >
                    <UserPlus className={`w-3.5 h-3.5 ${theme.accentText}`} />
                    <span>Add Contact</span>
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                {chatterApp.contacts.length === 0 ? (
                  <span className={`text-[11px] ${theme.textSecondary}`}>
                    No contacts saved yet — texting any name will say &ldquo;Contact not found&rdquo;.
                  </span>
                ) : (
                  chatterApp.contacts.map((contact) => (
                    <span
                      key={contact}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-medium`}
                    >
                      <span>{contact}</span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveChatterContact(contact)}
                        className={`${theme.textSecondary} hover:text-rose-400`}
                        aria-label={`Remove contact ${contact}`}
                        title={`Remove ${contact}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Frictionless 2-Field Add Website Panel */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddCustomApp(e)}
          className={`rounded-xl border border-amber-500/40 ${theme.bgSurface} p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold font-display">Add &amp; Sync a Website</h3>
              <p className={`text-xs ${theme.textSecondary}`}>
                Enter the site name and URL—Amberfire syncs it right away without extra setup steps.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className={`p-1.5 rounded-md ${theme.textSecondary} hover:opacity-100`}
              aria-label={t.common.cancel}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
              disabled={addingCustom}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{addingCustom ? 'Syncing...' : 'Add & Sync to App'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Claude Connectors-Style Grid (First 3 ATAF Websites + Any Custom Additions) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {apps.map((app) => {
          const Icon = getCategoryIcon(app.category);
          const syncState = syncMap[app.id];
          const safeAppHref = normalizeSafeHttpUrl(app.url);
          const isSelected = selectedRunnerApp?.id === app.id;
          const isConfiguring = configuringId === app.id;
          const builtInDesc =
            app.id === 'chatterchap' || app.id === 'janisland' || app.id === 'atomic-typing'
              ? t.connect.builtInDescs[app.id]
              : app.description;
          const isSynced = app.connected;

          return (
            <div
              key={app.id}
              className={`rounded-xl border transition-colors p-4 flex flex-col justify-between gap-4 ${
                isSelected || isConfiguring
                  ? `border-amber-500/70 ${theme.bgSurface} ring-1 ring-amber-500/30`
                  : `${theme.border} ${theme.bgSurface}`
              }`}
            >
              <div className="space-y-3">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-lg ${theme.bgSubtle} border ${theme.border} flex items-center justify-center shrink-0`}
                    >
                      <Icon className={`w-4 h-4 ${theme.accentText}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold font-display truncate">{app.name}</h3>
                        {app.isBuiltIn && (
                          <span className={`text-[10px] font-mono ${theme.accentText} shrink-0`}>
                            · ATAF
                          </span>
                        )}
                      </div>
                      {safeAppHref && (
                        <a
                          href={safeAppHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-[11px] ${theme.textSecondary} hover:underline inline-flex items-center gap-1 truncate max-w-full`}
                        >
                          <span className="truncate">{new URL(safeAppHref).hostname}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Subtle Status Indicator */}
                  <span
                    className={`text-[11px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                      !isSynced
                        ? theme.textSecondary
                        : 'text-emerald-500'
                    }`}
                  >
                    {syncState?.syncing ? (
                      'Syncing...'
                    ) : isSynced ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Synced</span>
                      </>
                    ) : (
                      <span>Paused</span>
                    )}
                  </span>
                </div>

                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>{builtInDesc}</p>

                {/* Quiet Inline Sync Metadata */}
                {(app.userHandle || app.contacts.length > 0 || syncState?.siteTitle) && (
                  <div className={`text-[11px] ${theme.textSecondary} flex flex-wrap items-center gap-x-2 gap-y-0.5`}>
                    {app.userHandle && (
                      <span>
                        Handle: <strong className={theme.textPrimary}>@{app.userHandle.replace(/^@/, '')}</strong>
                      </span>
                    )}
                    {app.contacts.length > 0 && (
                      <span>
                        {app.userHandle ? '· ' : ''}Contacts:{' '}
                        <strong className={theme.textPrimary}>
                          {app.contacts.slice(0, 3).join(', ')}
                          {app.contacts.length > 3 ? ` +${app.contacts.length - 3}` : ''}
                        </strong>
                      </span>
                    )}
                    {syncState?.justSynced && syncState.siteTitle && (
                      <span>
                        · Live: <span className={theme.textPrimary}>{syncState.siteTitle}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Claude-Style Action Row: Direct Sync to App + Quick Chat + Optional Settings */}
              <div className={`pt-3 border-t ${theme.border} flex items-center justify-between gap-2`}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    disabled={syncState?.syncing}
                    onClick={() => void handleOneClickSync(app)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      syncState?.justSynced && isSynced
                        ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                        : `${theme.accentBg} ${theme.accentHover} text-white`
                    } disabled:opacity-50`}
                  >
                    <RefreshCw className={`w-3 h-3 ${syncState?.syncing ? 'animate-spin' : ''}`} />
                    <span>
                      {syncState?.syncing
                        ? 'Syncing...'
                        : syncState?.justSynced && isSynced
                        ? 'Synced ✓'
                        : 'Sync to App'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRunPrompt(buildChatPromptForApp(app))}
                    className={`px-2.5 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap`}
                    title="Ask Amberfire AI using this synced app"
                  >
                    <Send className={`w-3 h-3 ${theme.accentText}`} />
                    <span>Chat</span>
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isSynced && (
                    <button
                      type="button"
                      onClick={() => void handlePauseApp(app)}
                      className={`p-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100`}
                      title="Pause connector"
                      aria-label={`Pause ${app.name}`}
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleConfigure(app)}
                    className={`p-1.5 rounded-md border ${
                      isConfiguring
                        ? 'border-amber-500 bg-amber-500/15 text-amber-400'
                        : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100`
                    }`}
                    title={t.connect.configureBtn}
                    aria-label={`Configure ${app.name}`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional Configuration Panel (only opens when gear icon is explicitly clicked) */}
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

            <label className="space-y-1 text-xs md:col-span-2">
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
                    ? 'e.g. Hall of Champions · Level 12'
                    : configuringApp.category === 'typing'
                    ? 'e.g. 68 WPM · 98% Accuracy'
                    : 'Optional notes for chat context'
                }
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} resize-none`}
              />
            </label>

            <details className="md:col-span-2 text-xs">
              <summary className={`cursor-pointer font-semibold ${theme.textSecondary} select-none`}>
                Advanced Developer Webhook (Optional — Bridge URL Not Required)
              </summary>
              <div className="mt-2 space-y-1">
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
            </details>
          </div>

          {configError && (
            <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {configError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingId === configuringApp.id}
                onClick={() => void commitDraftIfChanged(configuringApp, undefined, true)}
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

      {/* Interactive Quick Action Runner (Run here or send straight to AI Chat) */}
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
