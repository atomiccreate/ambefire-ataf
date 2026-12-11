import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Keyboard,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { AtafActionRecord, ConnectedAtafApp, ThemeDefinition } from '../types';
import { normalizeSafeHttpUrl } from '../atafApps';

interface ConnectedAppsHubProps {
  theme: ThemeDefinition;
  apps: ConnectedAtafApp[];
  actions: AtafActionRecord[];
  isCloudSynced: boolean;
  onSaveApp: (app: ConnectedAtafApp) => Promise<void> | void;
  onDeleteApp: (appId: string) => Promise<void> | void;
  onRunPrompt: (prompt: string) => void;
}

interface ProbeState {
  loading: boolean;
  ok?: boolean;
  title?: string;
  snippet?: string;
  bridgeStatus?: string;
  error?: string;
}

function getCategoryIcon(category: ConnectedAtafApp['category']) {
  if (category === 'chat') return MessageCircle;
  if (category === 'game') return Trophy;
  if (category === 'typing') return Keyboard;
  return Globe;
}

function getActionStatusMeta(status: AtafActionRecord['status']): { label: string; cls: string } {
  switch (status) {
    case 'sent_live':
      return {
        label: 'Sent Live',
        cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
      };
    case 'queued_handoff':
      return {
        label: 'Ready to Send',
        cls: 'bg-blue-500/15 text-blue-400 border-blue-500/40',
      };
    case 'synced_read':
      return {
        label: 'Synced',
        cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
      };
    default:
      return {
        label: 'Needs Sync',
        cls: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
      };
  }
}

export function ConnectedAppsHub({
  theme,
  apps,
  actions,
  isCloudSynced,
  onSaveApp,
  onDeleteApp,
  onRunPrompt,
}: ConnectedAppsHubProps) {
  const [editingId, setEditingId] = useState<string | null>('chatterchap');
  const [drafts, setDrafts] = useState<Record<string, ConnectedAtafApp>>({});
  const [contactsInputMap, setContactsInputMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [probeMap, setProbeMap] = useState<Record<string, ProbeState>>({});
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

  const getDraft = (app: ConnectedAtafApp): ConnectedAtafApp => drafts[app.id] ?? app;

  const startEditing = (app: ConnectedAtafApp) => {
    setEditingId((prev) => (prev === app.id ? null : app.id));
    setDrafts((prev) => ({ ...prev, [app.id]: prev[app.id] ?? { ...app } }));
    setContactsInputMap((prev) => ({
      ...prev,
      [app.id]: prev[app.id] ?? app.contacts.join(', '),
    }));
  };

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

  const handleSaveCard = async (app: ConnectedAtafApp) => {
    const draft = getDraft(app);
    const safeUrl = normalizeSafeHttpUrl(draft.url);
    if (!safeUrl) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: { loading: false, error: 'Website URL must be a valid https:// or http:// address.' },
      }));
      return;
    }

    const rawBridge = draft.bridgeUrl.trim();
    const safeBridge = rawBridge ? normalizeSafeHttpUrl(rawBridge) : '';
    if (rawBridge && !safeBridge) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: { loading: false, error: 'Bridge URL must start with https:// or http://.' },
      }));
      return;
    }

    const rawContacts = contactsInputMap[app.id] ?? draft.contacts.join(', ');
    const parsedContacts = rawContacts
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 25);

    const updated: ConnectedAtafApp = {
      ...draft,
      url: safeUrl,
      bridgeUrl: safeBridge,
      contacts: parsedContacts,
    };

    setSavingId(app.id);
    try {
      await onSaveApp(updated);
      setDrafts((prev) => ({ ...prev, [app.id]: updated }));
      setContactsInputMap((prev) => ({ ...prev, [app.id]: updated.contacts.join(', ') }));
      setSavedId(app.id);
      window.setTimeout(() => {
        setSavedId((curr) => (curr === app.id ? null : curr));
      }, 1800);
    } catch (err) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: {
          loading: false,
          error: err instanceof Error ? err.message : 'Could not save website settings.',
        },
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleConnected = async (app: ConnectedAtafApp) => {
    const updated: ConnectedAtafApp = { ...app, connected: !app.connected };
    setDrafts((prev) => ({ ...prev, [app.id]: updated }));
    await onSaveApp(updated);
  };

  const handleProbe = async (app: ConnectedAtafApp) => {
    const draft = getDraft(app);
    const safeUrl = normalizeSafeHttpUrl(draft.url);
    if (!safeUrl) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: { loading: false, error: 'Enter a valid https:// or http:// URL first.' },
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
          bridgeUrl: draft.bridgeUrl.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        site?: { title: string; uri: string; snippet: string } | null;
        bridge?: { configured: boolean; reachable: boolean; preview: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not probe link.');
      }

      const bridgeMsg = data.bridge?.configured
        ? data.bridge.reachable
          ? 'Bridge endpoint reachable'
          : 'Bridge endpoint did not answer'
        : 'No bridge URL configured';

      setProbeMap((prev) => ({
        ...prev,
        [app.id]: {
          loading: false,
          ok: Boolean(data.ok),
          title: data.site?.title || app.name,
          snippet:
            data.site?.snippet?.slice(0, 260) ||
            'Website responded cleanly, though no static summary text was exposed.',
          bridgeStatus: bridgeMsg,
        },
      }));
    } catch (err) {
      setProbeMap((prev) => ({
        ...prev,
        [app.id]: {
          loading: false,
          error: err instanceof Error ? err.message : 'Probe failed.',
        },
      }));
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
      description: `Connected custom site (${new URL(safeUrl).hostname})`,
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
      setEditingId(created.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add website.');
    }
  };

  const quickCommands = [
    {
      label: 'Text Leena in ChatterChap',
      prompt: 'Text Leena in ChatterChap saying hey, want to play a round?',
    },
    {
      label: 'Check my rank in Janisland',
      prompt: 'Tell me my rank in Janisland',
    },
    {
      label: 'Check stats in Atomic Typing',
      prompt: 'What are my stats and WPM in Atomic Typing?',
    },
    {
      label: 'Read Janisland site link',
      prompt: 'Read and summarize https://v0-janisland.vercel.app',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <Link2 className="w-5 h-5 text-blue-500 shrink-0" />
              <h2 className="text-lg font-bold font-display">ATAF Connect &amp; Website Links</h2>
            </div>
            <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
              Link VEXEL AI to ChatterChap, Janisland, Atomic Typing, or any website. Save your contacts, synced
              ranks/stats, or an optional Bridge API URL so chat commands run directly.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                isCloudSynced
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                  : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
              }`}
            >
              {isCloudSynced ? 'Synced to Cloud' : 'Saved Locally'}
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white flex items-center gap-1.5 whitespace-nowrap`}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Website
            </button>
          </div>
        </div>

        {/* One-Click Chat Commands */}
        <div className={`pt-3 border-t ${theme.border} space-y-2`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wide ${theme.textSecondary}`}>
            Try in AI Chat right now
          </div>
          <div className="flex flex-wrap gap-2">
            {quickCommands.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onRunPrompt(item.prompt)}
                className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-medium hover:opacity-95 inline-flex items-center gap-1.5`}
              >
                <Zap className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Add Custom Website Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddCustomApp(e)}
          className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-display">Connect Another ATAF Site or Website</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className={`text-xs ${theme.textSecondary} hover:opacity-100`}
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>Site Name</span>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. ATAF Film Hub"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>Website URL</span>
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
              <span className={`font-semibold ${theme.textSecondary}`}>Category</span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ConnectedAtafApp['category'])}
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              >
                <option value="custom">Custom Website</option>
                <option value="chat">Chat / Messaging</option>
                <option value="game">Game / Leaderboard</option>
                <option value="typing">Typing / Learning</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className={`font-semibold ${theme.textSecondary}`}>Contacts (comma-separated, optional)</span>
              <input
                type="text"
                value={newContacts}
                onChange={(e) => setNewContacts(e.target.value)}
                placeholder="e.g. Leena, Kai"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>
            <label className="space-y-1 text-xs md:col-span-2">
              <span className={`font-semibold ${theme.textSecondary}`}>
                Live Bridge API URL (optional HTTPS webhook for silent sends &amp; live stats)
              </span>
              <input
                type="text"
                value={newBridgeUrl}
                onChange={(e) => setNewBridgeUrl(e.target.value)}
                placeholder="https://your-app.vercel.app/api/vexel-bridge"
                className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </label>
          </div>
          {formError && (
            <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {formError}
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white`}
            >
              Connect Website
            </button>
          </div>
        </form>
      )}

      {/* Connected Apps Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {apps.map((app) => {
          const Icon = getCategoryIcon(app.category);
          const draft = getDraft(app);
          const isEditing = editingId === app.id;
          const probe = probeMap[app.id];
          const safeAppHref = normalizeSafeHttpUrl(app.url);

          return (
            <div
              key={app.id}
              className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-4 flex flex-col justify-between gap-4`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-lg ${theme.bgSubtle} border ${theme.border} flex items-center justify-center shrink-0`}>
                      <Icon className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold font-display truncate">{app.name}</h3>
                      {safeAppHref && (
                        <a
                          href={safeAppHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-blue-500 hover:underline inline-flex items-center gap-1 truncate max-w-full"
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
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border shrink-0 transition-colors ${
                      app.connected
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                        : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                    }`}
                  >
                    {app.connected ? 'Connected' : 'Paused'}
                  </button>
                </div>

                <p className={`text-xs ${theme.textSecondary}`}>{app.description}</p>

                {/* Quick Summary Stats */}
                <div className={`rounded-lg border ${theme.border} ${theme.bgSubtle} p-2.5 space-y-1 text-xs`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={theme.textSecondary}>Handle:</span>
                    <span className="font-medium truncate">
                      {app.userHandle || 'Not synced yet'}
                    </span>
                  </div>
                  {app.category === 'chat' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className={theme.textSecondary}>Contacts:</span>
                      <span className="font-medium truncate">
                        {app.contacts.length > 0 ? app.contacts.join(', ') : 'None'}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className={theme.textSecondary}>
                      {app.category === 'game' ? 'Rank / Stats:' : app.category === 'typing' ? 'Typing Stats:' : 'Live Bridge:'}
                    </span>
                    <span className="font-medium truncate max-w-[170px]">
                      {app.statsText
                        ? app.statsText
                        : app.bridgeUrl
                        ? 'Bridge URL active'
                        : 'Link + handoff'}
                    </span>
                  </div>
                </div>

                {/* Live Probe Output */}
                {probe && !probe.loading && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                      probe.error
                        ? 'border-red-500/40 bg-red-500/10 text-red-400'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    }`}
                  >
                    {probe.error ? (
                      <span>{probe.error}</span>
                    ) : (
                      <>
                        <div className="font-semibold">
                          Live check: {probe.title} ({probe.bridgeStatus})
                        </div>
                        {probe.snippet && (
                          <div className={`line-clamp-3 ${theme.textPrimary} opacity-85`}>
                            {probe.snippet}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Expanded Edit & Sync Fields */}
                {isEditing && (
                  <div className={`pt-2 border-t ${theme.border} space-y-2.5`}>
                    <label className="block space-y-1 text-[11px]">
                      <span className={`font-semibold ${theme.textSecondary}`}>Your Handle / Player Name</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={draft.userHandle}
                        onChange={(e) => updateDraftField(app, 'userHandle', e.target.value)}
                        placeholder={
                          app.category === 'game'
                            ? 'e.g. King Richard / @player'
                            : 'e.g. @alex'
                        }
                        className={`w-full px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} text-xs`}
                      />
                    </label>

                    <label className="block space-y-1 text-[11px]">
                      <span className={`font-semibold ${theme.textSecondary}`}>Contacts (comma-separated)</span>
                      <input
                        type="text"
                        value={contactsInputMap[app.id] ?? draft.contacts.join(', ')}
                        onChange={(e) =>
                          setContactsInputMap((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder="e.g. Leena, Kai"
                        className={`w-full px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} text-xs`}
                      />
                    </label>

                    <label className="block space-y-1 text-[11px]">
                      <span className={`font-semibold ${theme.textSecondary}`}>
                        {app.category === 'game'
                          ? 'Synced Rank & Champion Stats'
                          : app.category === 'typing'
                          ? 'Synced WPM, Accuracy & Classroom Stats'
                          : 'Synced Profile Note / Status'}
                      </span>
                      <textarea
                        rows={2}
                        maxLength={400}
                        value={draft.statsText}
                        onChange={(e) => updateDraftField(app, 'statsText', e.target.value)}
                        placeholder={
                          app.category === 'game'
                            ? 'e.g. Rank #4 · 19 Wins · Story Chapter 3'
                            : app.category === 'typing'
                            ? 'e.g. Best 94 WPM · 98% accuracy · 12 certificates'
                            : 'e.g. Active room: ATAF Squad'
                        }
                        className={`w-full px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} text-xs resize-none`}
                      />
                    </label>

                    <label className="block space-y-1 text-[11px]">
                      <span className={`font-semibold ${theme.textSecondary}`}>
                        Live Bridge API URL (optional)
                      </span>
                      <input
                        type="text"
                        maxLength={300}
                        value={draft.bridgeUrl}
                        onChange={(e) => updateDraftField(app, 'bridgeUrl', e.target.value)}
                        placeholder={`${app.url}/api/vexel-bridge`}
                        className={`w-full px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} text-xs`}
                      />
                    </label>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={savingId === app.id}
                        onClick={() => void handleSaveCard(app)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1`}
                      >
                        {savedId === app.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Saved
                          </>
                        ) : savingId === app.id ? (
                          'Saving...'
                        ) : (
                          'Save Sync'
                        )}
                      </button>

                      {!app.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => void onDeleteApp(app.id)}
                          className="px-2.5 py-1.5 rounded-md border border-red-500/40 text-red-400 text-xs font-medium inline-flex items-center gap-1 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Card Action Bar */}
              <div className={`pt-2 border-t ${theme.border} flex flex-wrap items-center justify-between gap-2`}>
                <button
                  type="button"
                  onClick={() => startEditing(app)}
                  className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-semibold hover:opacity-95`}
                >
                  {isEditing ? 'Done' : 'Sync & Contacts'}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={probe?.loading}
                    onClick={() => void handleProbe(app)}
                    className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-semibold inline-flex items-center gap-1 hover:opacity-95 disabled:opacity-50`}
                  >
                    <RefreshCw className={`w-3 h-3 ${probe?.loading ? 'animate-spin' : ''}`} />
                    Test Link
                  </button>
                  {safeAppHref && (
                    <a
                      href={safeAppHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-semibold text-blue-500 inline-flex items-center gap-1 hover:opacity-95`}
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Cross-Site Actions / Outbox */}
      <section className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-bold font-display">Cross-Site Outbox &amp; Activity ({actions.length})</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowBridgeSpec((v) => !v)}
            className={`px-2.5 py-1 rounded-md border ${theme.border} ${theme.bgSubtle} text-[11px] font-semibold inline-flex items-center gap-1`}
          >
            <Code2 className="w-3.5 h-3.5 text-blue-500" />
            {showBridgeSpec ? 'Hide Bridge JSON Spec' : 'Live Bridge API Spec'}
          </button>
        </div>

        {showBridgeSpec && (
          <div className={`rounded-lg border ${theme.border} bg-[#090D16] text-slate-200 p-3.5 text-xs font-mono space-y-2 overflow-x-auto`}>
            <div className="text-slate-400">
              Add a POST endpoint on ChatterChap, Janisland, or Atomic Typing and paste its URL into &ldquo;Live Bridge API URL&rdquo; above for zero-click sending &amp; live rank reads:
            </div>
            <pre className="leading-relaxed">{`POST https://your-ataf-site/api/vexel-bridge
{
  "source": "vexel-ai",
  "appId": "chatterchap | janisland | atomic-typing",
  "action": "send_message | check_rank | check_stats | ping",
  "handle": "@your-handle",
  "recipient": "Leena",
  "message": "Hey, want to play?"
}`}</pre>
          </div>
        )}

        {actions.length === 0 ? (
          <p className={`text-xs ${theme.textSecondary}`}>
            No cross-site actions yet. Try asking VEXEL AI in Chat: &ldquo;Text Leena in ChatterChap saying hey!&rdquo; or
            &ldquo;Tell me my rank in Janisland&rdquo;.
          </p>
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
                      {act.recipient && (
                        <span className={`text-xs ${theme.textSecondary}`}>To: {act.recipient}</span>
                      )}
                    </div>
                    <p className={`text-xs ${theme.textSecondary} break-words`}>{act.summary}</p>
                    {act.payload && act.actionType === 'send_message' && (
                      <div className="text-xs font-medium break-words">&ldquo;{act.payload}&rdquo;</div>
                    )}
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
                        {copiedActionId === act.id ? 'Copied' : 'Copy'}
                      </button>
                    )}
                    {safeLaunch && (
                      <a
                        href={safeLaunch}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1`}
                      >
                        Open {act.appName}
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
