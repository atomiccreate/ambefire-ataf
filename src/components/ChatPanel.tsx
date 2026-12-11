import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Globe,
  Clock,
  ExternalLink,
  Zap,
  Brain,
  Square,
  Paperclip,
  X,
  Copy,
  Check,
  RefreshCw,
  MessageSquarePlus,
  History,
  Trash2,
  SlidersHorizontal,
  Settings,
  Link2,
} from 'lucide-react';
import {
  AccountMode,
  AiActStyle,
  AiBehaviorConfig,
  AiMood,
  AppLanguage,
  AppSettings,
  AtafActionRecord,
  ChatMessage,
  ChatSession,
  ConnectedAtafApp,
  ThemeDefinition,
  ThinkMode,
} from '../types';
import { normalizeSafeHttpUrl } from '../atafApps';
import { getLanguageOption, getTranslations } from '../i18n';
import {
  ExpressionFaceIcon,
  getMoodMeta,
  MascotAvatar,
  VexelThunderboltLogo,
} from './Branding';
import { RichMessage } from './RichMessage';
import {
  deleteSavedChatFromFirestore,
  loadSavedChats,
  saveChatTurnToFirestore,
} from '../firebase';
import { playCompletionDing, warmUpAudio } from '../utils/sound';
import { DEFAULT_APP_SETTINGS } from '../settings';

function LiveClock({ locale, theme }: { locale: string; theme: ThemeDefinition }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const formattedTime = now.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const formattedDate = now.toLocaleDateString(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div
      className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-2`}
      aria-label="Current time and date"
    >
      <Clock className="w-4 h-4 text-blue-500 shrink-0" />
      <div className="leading-tight">
        <div className="text-xs sm:text-sm font-mono font-bold tabular-nums">{formattedTime}</div>
        <div className={`text-[10px] ${theme.textSecondary}`}>{formattedDate}</div>
      </div>
    </div>
  );
}

interface ChatPanelProps {
  mode: AccountMode;
  theme: ThemeDefinition;
  userName: string;
  language: AppLanguage;
  storageKey: string;
  cloudUid: string | null;
  settings: AppSettings;
  atafApps: ConnectedAtafApp[];
  pendingAtafPrompt?: { id: number; prompt: string } | null;
  onConsumePendingPrompt?: () => void;
  onRecordAtafActions: (actions: AtafActionRecord[]) => void;
  onOpenConnectHub: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onOpenSettings: () => void;
  clearChatsNonce: number;
  onLogActivityMinutes: (mins: number) => void;
}

interface AttachedFile {
  name: string;
  content: string;
}

const CHAT_STORAGE_PREFIX = 'vexel_ai_chats_v1_';
const BEHAVIOR_STORAGE_PREFIX = 'vexel_ai_behavior_v1_';
const THINK_MODE_STORAGE_PREFIX = 'vexel_ai_think_v1_';

const DEFAULT_BEHAVIOR: AiBehaviorConfig = {
  style: 'balanced',
  customInstruction: '',
};

const ACTING_PRESETS: Array<{ id: AiActStyle; label: string; hint: string }> = [
  { id: 'balanced', label: 'Adaptive', hint: 'Expressive when needed, sharp on facts' },
  { id: 'concise', label: 'Direct & Short', hint: 'Brief, crisp, zero filler' },
  { id: 'expressive', label: 'Warm & Lively', hint: 'Enthusiastic, personable, vivid' },
  { id: 'teacher', label: 'Patient Teacher', hint: 'Step-by-step with clear analogies' },
  { id: 'creative', label: 'Creative Spark', hint: 'Bold brainstorming & fresh angles' },
  { id: 'analyst', label: 'Deep Analyst', hint: 'Rigorous logic, trade-offs & edge cases' },
];

function loadLocalBehavior(storageKey: string): AiBehaviorConfig {
  try {
    const raw = localStorage.getItem(`${BEHAVIOR_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return DEFAULT_BEHAVIOR;
    const parsed = JSON.parse(raw) as Partial<AiBehaviorConfig>;
    const validStyles = new Set<AiActStyle>(ACTING_PRESETS.map((p) => p.id));
    return {
      style: parsed.style && validStyles.has(parsed.style) ? parsed.style : 'balanced',
      customInstruction:
        typeof parsed.customInstruction === 'string' ? parsed.customInstruction.slice(0, 400) : '',
    };
  } catch {
    return DEFAULT_BEHAVIOR;
  }
}

function loadLocalThinkMode(storageKey: string): ThinkMode {
  try {
    const raw = localStorage.getItem(`${THINK_MODE_STORAGE_PREFIX}${storageKey}`);
    return raw === 'deep' ? 'deep' : 'fast';
  } catch {
    return 'fast';
  }
}

function loadLocalSessions(storageKey: string): ChatSession[] {
  try {
    const raw = localStorage.getItem(`${CHAT_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
  } catch {
    return [];
  }
}

function saveLocalSessions(storageKey: string, sessions: ChatSession[]) {
  try {
    localStorage.setItem(`${CHAT_STORAGE_PREFIX}${storageKey}`, JSON.stringify(sessions.slice(0, 25)));
  } catch {
    // ignore storage quota errors
  }
}

function deriveChatTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Saved Chat';
  return clean.length > 48 ? `${clean.slice(0, 48)}...` : clean;
}

export function ChatPanel({
  mode,
  theme,
  userName,
  language,
  storageKey,
  cloudUid,
  settings,
  atafApps,
  pendingAtafPrompt,
  onConsumePendingPrompt,
  onRecordAtafActions,
  onOpenConnectHub,
  onUpdateSettings,
  onOpenSettings,
  clearChatsNonce,
  onLogActivityMinutes,
}: ChatPanelProps) {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadLocalSessions(storageKey));
  const [activeChatId, setActiveChatId] = useState<string>(() => {
    const initial = loadLocalSessions(storageKey);
    return initial[0]?.id || `chat_${Date.now()}`;
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const initial = loadLocalSessions(storageKey);
    return initial[0]?.messages || [];
  });

  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showBehaviorDrawer, setShowBehaviorDrawer] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [researchStatus, setResearchStatus] = useState('');
  const [error, setError] = useState('');
  const [searchNotice, setSearchNotice] = useState('');
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(settings.defaultWebSearch);
  const [attachment, setAttachment] = useState<AttachedFile | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [copiedAtafId, setCopiedAtafId] = useState<string | null>(null);

  const thinkMode: ThinkMode = settings.defaultThinkMode;
  const behavior: AiBehaviorConfig = settings.behavior;

  const setThinkMode = (nextMode: ThinkMode) => {
    onUpdateSettings({ ...settings, defaultThinkMode: nextMode });
  };

  const setBehavior = (updater: AiBehaviorConfig | ((prev: AiBehaviorConfig) => AiBehaviorConfig)) => {
    const nextBehavior = typeof updater === 'function' ? updater(settings.behavior) : updater;
    onUpdateSettings({ ...settings, behavior: nextBehavior });
  };

  const endRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const langOpt = getLanguageOption(language);
  const t = getTranslations(language);

  // Sync defaultWebSearch setting when changed from Settings
  useEffect(() => {
    setWebSearchEnabled(settings.defaultWebSearch);
  }, [settings.defaultWebSearch]);

  // Clear local chats immediately if requested from Settings
  useEffect(() => {
    if (clearChatsNonce <= 0) return;
    setSessions([]);
    setActiveChatId(`chat_${Date.now()}`);
    setMessages([]);
  }, [clearChatsNonce]);

  // Reload saved chats whenever account/guest storageKey changes
  useEffect(() => {
    const local = loadLocalSessions(storageKey);
    setSessions(local);
    if (local.length > 0) {
      setActiveChatId(local[0].id);
      setMessages(local[0].messages);
    } else {
      setActiveChatId(`chat_${Date.now()}`);
      setMessages([]);
    }
    setError('');
    setSearchNotice('');
  }, [storageKey]);

  // Sync saved chats from Firestore when signed in & verified
  useEffect(() => {
    if (!cloudUid) return;
    let cancelled = false;
    void loadSavedChats(cloudUid)
      .then((cloudChats) => {
        if (cancelled || cloudChats.length === 0) return;
        setSessions((prev) => {
          const mergedMap = new Map<string, ChatSession>();
          for (const s of prev) mergedMap.set(s.id, s);
          for (const cs of cloudChats) {
            const existing = mergedMap.get(cs.id);
            if (!existing || cs.messages.length >= existing.messages.length) {
              mergedMap.set(cs.id, {
                ...cs,
                messages: cs.messages.map((cm, i) => ({
                  ...cm,
                  sources: existing?.messages[i]?.sources || cm.sources,
                })),
              });
            }
          }
          const merged = Array.from(mergedMap.values())
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, 25);
          saveLocalSessions(storageKey, merged);
          return merged;
        });
      })
      .catch((err) => console.error('Cloud chats load error:', err));

    return () => {
      cancelled = true;
    };
  }, [cloudUid, storageKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const persistSessionUpdate = useCallback(
    (chatId: string, updatedMsgs: ChatMessage[], firstTitleText: string) => {
      if (updatedMsgs.length === 0) return;
      setSessions((prev) => {
        const existing = prev.find((s) => s.id === chatId);
        const title = existing?.title || deriveChatTitle(firstTitleText);
        const nextSession: ChatSession = {
          id: chatId,
          title,
          mode,
          updatedAt: Date.now(),
          messages: updatedMsgs,
        };
        const rest = prev.filter((s) => s.id !== chatId);
        const nextList = [nextSession, ...rest].slice(0, 25);
        saveLocalSessions(storageKey, nextList);
        return nextList;
      });
    },
    [mode, storageKey]
  );

  const handleNewChat = () => {
    if (loading) handleStop();
    const freshId = `chat_${Date.now()}`;
    setActiveChatId(freshId);
    setMessages([]);
    setError('');
    setSearchNotice('');
    setShowSavedDrawer(false);
  };

  const handleSelectSession = (session: ChatSession) => {
    if (loading) handleStop();
    setActiveChatId(session.id);
    setMessages(session.messages);
    setError('');
    setSearchNotice('');
    setShowSavedDrawer(false);
  };

  const handleDeleteSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      saveLocalSessions(storageKey, next);
      return next;
    });
    if (cloudUid) {
      void deleteSavedChatFromFirestore(cloudUid, sessionId).catch((err) =>
        console.error('Delete chat error:', err)
      );
    }
    if (activeChatId === sessionId) {
      const freshId = `chat_${Date.now()}`;
      setActiveChatId(freshId);
      setMessages([]);
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 300_000) {
      setError('Attached file must be under 300 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        setError('Attached file appears to be empty.');
        return;
      }
      setError('');
      setAttachment({ name: file.name, content: content.slice(0, 15_000) });
    };
    reader.onerror = () => {
      setError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const streamChatRequest = async (
    trimmed: string,
    userMsg: ChatMessage,
    historySnapshot: ChatMessage[],
    attachedSnapshot: AttachedFile | null,
    targetChatId: string,
    isNewChatSession: boolean
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    warmUpAudio(settings.completionDing);
    setLoading(true);
    setResearchStatus('');
    setError('');
    setSearchNotice('');

    const aiMsgId = `m_${Date.now()}`;
    let finalAiMsg: ChatMessage | null = null;
    let accumulatedText = '';
    let finalSources: Array<{ title: string; uri: string }> = [];
    let finalAtafActions: AtafActionRecord[] = [];
    let currentMood: AiMood = 'neutral';

    try {
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot.map((m) => ({ role: m.role, text: m.text })),
          mode,
          personaName: theme.name,
          userName,
          language: langOpt.aiLanguageName,
          webSearch: webSearchEnabled,
          thinkMode,
          behavior,
          expressionLevel: settings.expressionLevel,
          attachment: attachedSnapshot ?? undefined,
          atafApps: atafApps.map((a) => ({
            id: a.id,
            name: a.name,
            url: a.url,
            category: a.category,
            description: a.description,
            userHandle: a.userHandle,
            contacts: a.contacts,
            statsText: a.statsText,
            bridgeUrl: a.bridgeUrl,
            connected: a.connected,
          })),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'VEXEL AI request failed.');
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const fallback = await res.json();
        const fbMood: AiMood = fallback.mood || 'neutral';
        const fbActions: AtafActionRecord[] = Array.isArray(fallback.atafActions)
          ? fallback.atafActions
          : [];
        const aiMsg: ChatMessage = {
          id: aiMsgId,
          role: 'model',
          text: fallback.reply,
          timestamp: new Date().toLocaleTimeString(langOpt.locale, { hour: '2-digit', minute: '2-digit' }),
          sources: Array.isArray(fallback.sources) ? fallback.sources : [],
          ...(fbActions.length > 0 ? { atafActions: fbActions } : {}),
          ...(fbMood !== 'neutral' ? { mood: fbMood } : {}),
        };
        finalAiMsg = aiMsg;
        if (fbActions.length > 0) {
          onRecordAtafActions(fbActions);
        }
        const completed = [...historySnapshot, userMsg, aiMsg];
        setMessages(completed);
        persistSessionUpdate(targetChatId, completed, userMsg.text);
        onLogActivityMinutes(1);
      } else {
        let hasCreatedBubble = false;
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;
            const payload = JSON.parse(jsonStr) as {
              chunk?: string;
              status?: string;
              done?: boolean;
              mood?: AiMood;
              sources?: Array<{ title: string; uri: string }>;
              atafActions?: AtafActionRecord[];
              searchFallbackNotice?: string;
              error?: string;
            };

            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.status) {
              setResearchStatus(payload.status);
            }
            if (payload.searchFallbackNotice) {
              setSearchNotice(payload.searchFallbackNotice);
            }
            if (payload.mood && payload.mood !== 'neutral') {
              currentMood = payload.mood;
            }
            if (Array.isArray(payload.atafActions) && payload.atafActions.length > 0) {
              finalAtafActions = payload.atafActions;
            }

            if (payload.chunk) {
              setResearchStatus('');
              accumulatedText += payload.chunk;
              const ts = new Date().toLocaleTimeString(langOpt.locale, {
                hour: '2-digit',
                minute: '2-digit',
              });
              finalAiMsg = {
                id: aiMsgId,
                role: 'model',
                text: accumulatedText,
                timestamp: ts,
                sources: finalSources,
                ...(finalAtafActions.length > 0 ? { atafActions: finalAtafActions } : {}),
                ...(currentMood !== 'neutral' ? { mood: currentMood } : {}),
              };
              if (!hasCreatedBubble) {
                hasCreatedBubble = true;
                setMessages((prev) => [...prev, finalAiMsg!]);
              } else {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === aiMsgId
                      ? {
                          ...m,
                          text: accumulatedText,
                          ...(finalAtafActions.length > 0 ? { atafActions: finalAtafActions } : {}),
                          ...(currentMood !== 'neutral' ? { mood: currentMood } : {}),
                        }
                      : m
                  )
                );
              }
            }

            if (payload.done) {
              finalSources = Array.isArray(payload.sources) ? payload.sources : [];
              if (Array.isArray(payload.atafActions) && payload.atafActions.length > 0) {
                finalAtafActions = payload.atafActions;
              }
              if (payload.mood && payload.mood !== 'neutral') {
                currentMood = payload.mood;
              }
              if (finalAiMsg) {
                finalAiMsg = {
                  ...finalAiMsg,
                  sources: finalSources,
                  ...(finalAtafActions.length > 0 ? { atafActions: finalAtafActions } : {}),
                  ...(currentMood !== 'neutral' ? { mood: currentMood } : {}),
                };
              }
              if (hasCreatedBubble) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === aiMsgId
                      ? {
                          ...m,
                          sources: finalSources,
                          ...(finalAtafActions.length > 0 ? { atafActions: finalAtafActions } : {}),
                          ...(currentMood !== 'neutral' ? { mood: currentMood } : {}),
                        }
                      : m
                  )
                );
              }
            }
          }
        }

        if (hasCreatedBubble && finalAiMsg) {
          if (finalAtafActions.length > 0) {
            onRecordAtafActions(finalAtafActions);
          }
          const completed = [...historySnapshot, userMsg, finalAiMsg];
          persistSessionUpdate(targetChatId, completed, userMsg.text);
          onLogActivityMinutes(1);
          playCompletionDing(settings.completionDing);
        }
      }

      if (cloudUid && finalAiMsg) {
        const title = deriveChatTitle(historySnapshot[0]?.text || userMsg.text);
        void saveChatTurnToFirestore(
          cloudUid,
          targetChatId,
          title,
          mode,
          isNewChatSession,
          [userMsg, finalAiMsg]
        ).catch((err) => console.error('Cloud chat save error:', err));
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        const partial = finalAiMsg
          ? [...historySnapshot, userMsg, finalAiMsg]
          : [...historySnapshot, userMsg];
        persistSessionUpdate(targetChatId, partial, userMsg.text);
        return;
      }
      persistSessionUpdate(targetChatId, [...historySnapshot, userMsg], userMsg.text);
      setError(err instanceof Error ? err.message : 'Unable to reach VEXEL AI.');
    } finally {
      abortControllerRef.current = null;
      setResearchStatus('');
      setLoading(false);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if ((!trimmed && !attachment) || loading) return;

    const effectivePrompt = trimmed || `Analyze the attached file: ${attachment?.name}`;
    const displayPrompt = attachment
      ? `${effectivePrompt}\n\n[Attached: ${attachment.name}]`
      : effectivePrompt;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: displayPrompt,
      timestamp: new Date().toLocaleTimeString(langOpt.locale, { hour: '2-digit', minute: '2-digit' }),
    };

    const historySnapshot = [...messages];
    const isNewChat = historySnapshot.length === 0 && !sessions.some((s) => s.id === activeChatId);
    const attachedSnapshot = attachment;
    const nextMsgs = [...historySnapshot, userMsg];

    setMessages(nextMsgs);
    persistSessionUpdate(activeChatId, nextMsgs, displayPrompt);
    setInput('');
    setAttachment(null);

    await streamChatRequest(
      effectivePrompt,
      userMsg,
      historySnapshot,
      attachedSnapshot,
      activeChatId,
      isNewChat
    );
  };

  useEffect(() => {
    if (!pendingAtafPrompt?.prompt || loading) return;
    const text = pendingAtafPrompt.prompt;
    onConsumePendingPrompt?.();
    void sendMessage(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAtafPrompt?.id]);

  const handleRegenerate = async () => {
    if (loading || messages.length === 0) return;
    const lastUserIndex = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIndex === -1) return;
    const actualUserIndex = messages.length - 1 - lastUserIndex;
    const lastUserMsg = messages[actualUserIndex];
    const cleanedPrompt = lastUserMsg.text.replace(/\n\n\[Attached: [^\]]+\]$/, '').trim();
    const priorHistory = messages.slice(0, actualUserIndex);
    const trimmedMessages = messages.slice(0, actualUserIndex + 1);
    setMessages(trimmedMessages);
    await streamChatRequest(cleanedPrompt, lastUserMsg, priorHistory, null, activeChatId, false);
  };

  const handleCopyMessage = (msg: ChatMessage) => {
    navigator.clipboard?.writeText(msg.text);
    setCopiedMsgId(msg.id);
    window.setTimeout(() => {
      setCopiedMsgId((curr) => (curr === msg.id ? null : curr));
    }, 1500);
  };

  const modeTitle =
    mode === 'child'
      ? `${theme.name} Kid-Safe Chat`
      : mode === 'work'
      ? 'VEXEL Work Assistant'
      : `VEXEL AI · ${theme.name}`;

  const lastModelMsgIndex = (() => {
    for (let idx = messages.length - 1; idx >= 0; idx--) {
      if (messages[idx].role === 'model') return idx;
    }
    return -1;
  })();

  const headerMood: AiMood =
    settings.expressionLevel === 'minimal'
      ? 'neutral'
      : loading
      ? 'thinking'
      : lastModelMsgIndex >= 0
      ? messages[lastModelMsgIndex]?.mood || 'neutral'
      : 'neutral';
  const headerMoodMeta = getMoodMeta(headerMood);

  const activePreset = ACTING_PRESETS.find((p) => p.id === behavior.style) || ACTING_PRESETS[0];
  const hasCustomBehavior =
    behavior.style !== 'balanced' || behavior.customInstruction.trim().length > 0;

  return (
    <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} flex flex-col h-[680px]`}>
      {/* Chat Header: Title, Live Clock & Saved Sessions */}
      <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b ${theme.border}`}>
        <div className="flex items-center gap-3 min-w-0">
          {mode === 'child' ? (
            <MascotAvatar theme={theme} sizeClass="w-10 h-10" mood={headerMood} />
          ) : (
            <VexelThunderboltLogo className="w-10 h-10" mood={headerMood} />
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold font-display truncate">{modeTitle}</h2>
            <p className={`text-xs truncate ${theme.textSecondary}`}>
              {mode === 'child'
                ? t.chat.childSubtitle
                : mode === 'work'
                ? t.chat.workSubtitle
                : t.chat.adultSubtitle}
              {hasCustomBehavior && (
                <span className="ml-1.5 font-medium text-blue-500">
                  · {activePreset.label}
                </span>
              )}
              {headerMoodMeta && (
                <span className={`ml-1.5 font-medium ${headerMoodMeta.colorClass}`}>
                  · {headerMoodMeta.label}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Live Clock */}
          {settings.showChatClock && <LiveClock locale={langOpt.locale} theme={theme} />}

          {/* Saved Chats Drawer Button */}
          <button
            type="button"
            onClick={() => {
              setShowSavedDrawer((v) => !v);
              setShowBehaviorDrawer(false);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${
              showSavedDrawer ? `${theme.accentBg} text-white border-transparent` : `${theme.bgSubtle} ${theme.textSecondary}`
            } hover:opacity-100 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
          >
            <History className="w-3.5 h-3.5" />
            Saved ({sessions.length})
          </button>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={handleNewChat}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>
      </div>

      {/* Dedicated AI Controls Bar: Quick / Think Long, Act As, Web Search & Settings (No Sign-In Needed) */}
      <div className={`flex flex-wrap items-center justify-between gap-2.5 px-5 py-2.5 border-b ${theme.border} ${theme.bgSubtle}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-[11px] font-semibold uppercase tracking-wide ${theme.textSecondary}`}>
            Thinking:
          </span>
          {/* Quick vs Think Long Toggle */}
          <div className={`flex items-center p-0.5 rounded-lg border ${theme.border} ${theme.bgSurface}`}>
            <button
              type="button"
              onClick={() => setThinkMode('fast')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'fast'
                  ? `${theme.accentBg} text-white`
                  : `${theme.textSecondary} hover:opacity-100`
              }`}
              title="Quick answers right away"
            >
              <Zap className="w-3.5 h-3.5" />
              Quick
            </button>
            <button
              type="button"
              onClick={() => setThinkMode('deep')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'deep'
                  ? 'bg-indigo-600 text-white'
                  : `${theme.textSecondary} hover:opacity-100`
              }`}
              title="Think long and reason deeply before answering"
            >
              <Brain className="w-3.5 h-3.5" />
              Think Long
            </button>
          </div>

          {/* Act As / AI Behavior Button */}
          <button
            type="button"
            onClick={() => {
              setShowBehaviorDrawer((v) => !v);
              setShowSavedDrawer(false);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              showBehaviorDrawer || hasCustomBehavior
                ? `${theme.accentBg} text-white border-transparent`
                : `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`
            }`}
            title="Choose how VEXEL AI should act"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {hasCustomBehavior ? `Act: ${activePreset.label}` : 'Act As'}
          </button>

          {/* Web Search Toggle */}
          <button
            type="button"
            onClick={() => setWebSearchEnabled((v) => !v)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              webSearchEnabled
                ? 'bg-blue-600 text-white border-blue-600'
                : `${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            {webSearchEnabled ? t.chat.webSearchOn : t.chat.webSearchOff}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
        >
          <Settings className="w-3.5 h-3.5 text-blue-500" />
          Settings
        </button>
      </div>

      {/* AI Behavior & Thinking Speed Drawer */}
      {showBehaviorDrawer && (
        <div className={`px-5 py-4 border-b ${theme.border} ${theme.bgSubtle} space-y-3`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold font-display">How Should VEXEL Act?</h3>
              <p className={`text-[11px] ${theme.textSecondary}`}>
                Pick an acting style, write custom rules, and switch between Quick or Think Long.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {hasCustomBehavior && (
                <button
                  type="button"
                  onClick={() => setBehavior(DEFAULT_APP_SETTINGS.behavior)}
                  className="text-xs font-medium text-blue-500 hover:underline"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBehaviorDrawer(false)}
                className={`text-xs ${theme.textSecondary} hover:opacity-100`}
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {ACTING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setBehavior((prev) => ({ ...prev, style: preset.id }))}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  behavior.style === preset.id
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`
                }`}
              >
                <div className="text-xs font-semibold truncate">{preset.label}</div>
                <div
                  className={`text-[10px] line-clamp-2 ${
                    behavior.style === preset.id ? 'text-white/85' : theme.textSecondary
                  }`}
                >
                  {preset.hint}
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={400}
              value={behavior.customInstruction}
              onChange={(e) =>
                setBehavior((prev) => ({ ...prev, customInstruction: e.target.value }))
              }
              placeholder="Custom rule (optional): e.g., Act like a basketball coach, or reply in 3 short bullets..."
              className={`flex-1 px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
          </div>
        </div>
      )}

      {/* Saved Chats Drawer */}
      {showSavedDrawer && (
        <div className={`px-5 py-3 border-b ${theme.border} ${theme.bgSubtle} space-y-2 max-h-48 overflow-y-auto`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${theme.textSecondary}`}>
              Saved Chats ({cloudUid ? 'Saved locally & to cloud' : 'Saved locally'})
            </span>
            <button
              type="button"
              onClick={() => setShowSavedDrawer(false)}
              className={`text-xs ${theme.textSecondary} hover:opacity-100`}
            >
              Close
            </button>
          </div>
          {sessions.length === 0 ? (
            <p className={`text-xs ${theme.textSecondary}`}>
              Your conversations are saved automatically as soon as you send a message.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => handleSelectSession(s)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleSelectSession(s);
                  }}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                    s.id === activeChatId
                      ? 'border-blue-500 ring-1 ring-blue-500/40'
                      : theme.border
                  } ${theme.bgSurface}`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{s.title}</div>
                    <div className={`text-[10px] ${theme.textSecondary}`}>
                      {s.messages.length} msgs
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSession(e, s.id)}
                    aria-label="Delete saved chat"
                    className="p-1 text-red-400 hover:text-red-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
            {mode === 'child' ? (
              <MascotAvatar theme={theme} sizeClass="w-20 h-20" />
            ) : (
              <VexelThunderboltLogo className="w-14 h-14" />
            )}
            <div className="space-y-1">
              <h3 className="text-lg font-bold font-display">{t.chat.heyUser(userName)}</h3>
              <p className={`text-sm ${theme.textSecondary}`}>
                {mode === 'child'
                  ? t.chat.childEmptyDesc(theme.name)
                  : mode === 'work'
                  ? t.chat.workEmptyDesc
                  : t.chat.adultEmptyDesc}
              </p>
            </div>
            <div className="w-full space-y-2 pt-2">
              {t.chat.prompts[mode].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className={`w-full text-left px-4 py-2.5 text-xs font-medium rounded-lg border ${theme.border} ${theme.bgSubtle} hover:opacity-90 transition-opacity`}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={msg.id} className="space-y-1.5">
              <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? `${theme.accentBg} text-white whitespace-pre-wrap`
                      : `${theme.bgSubtle} border ${theme.border} ${theme.textPrimary}`
                  }`}
                >
                  {msg.role === 'model' ? (
                    <RichMessage text={msg.text} theme={theme} />
                  ) : (
                    <p>{msg.text}</p>
                  )}

                  {msg.atafActions && msg.atafActions.length > 0 && (
                    <div className={`mt-3 pt-2.5 border-t ${theme.border} space-y-2`}>
                      {msg.atafActions.map((act) => {
                        const safeLaunch = normalizeSafeHttpUrl(act.launchUrl);
                        const statusLabel =
                          act.status === 'sent_live'
                            ? 'Sent Live'
                            : act.status === 'queued_handoff'
                            ? 'Ready to Send'
                            : act.status === 'synced_read'
                            ? 'Synced'
                            : 'Needs Sync';
                        const statusCls =
                          act.status === 'sent_live' || act.status === 'synced_read'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                            : act.status === 'queued_handoff'
                            ? 'border-blue-500/40 bg-blue-500/10 text-blue-400'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-400';
                        return (
                          <div
                            key={act.id}
                            className={`rounded-lg border ${theme.border} ${theme.bgSurface} p-3 space-y-2 text-xs`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Link2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                <span className="font-bold font-display">{act.appName}</span>
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${statusCls}`}>
                                  {statusLabel}
                                </span>
                              </div>
                              {act.recipient && (
                                <span className={theme.textSecondary}>To: {act.recipient}</span>
                              )}
                            </div>
                            <p className={theme.textSecondary}>{act.summary}</p>
                            {act.payload && act.actionType === 'send_message' && (
                              <div className={`px-2.5 py-1.5 rounded border ${theme.border} ${theme.bgSubtle} font-medium break-words`}>
                                &ldquo;{act.payload}&rdquo;
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              {safeLaunch && (
                                <a
                                  href={safeLaunch}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1`}
                                >
                                  Open {act.appName}
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              {act.payload && act.actionType === 'send_message' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(act.payload);
                                    setCopiedAtafId(act.id);
                                    window.setTimeout(() => {
                                      setCopiedAtafId((curr) => (curr === act.id ? null : curr));
                                    }, 1500);
                                  }}
                                  className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-medium inline-flex items-center gap-1`}
                                >
                                  {copiedAtafId === act.id ? (
                                    <Check className="w-3 h-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  {copiedAtafId === act.id ? 'Copied' : 'Copy Text'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={onOpenConnectHub}
                                className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-medium inline-flex items-center gap-1`}
                              >
                                <Link2 className="w-3 h-3 text-blue-500" />
                                ATAF Connect
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <div className={`mt-3 pt-2.5 border-t ${theme.border} space-y-1.5`}>
                      <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>
                        {t.chat.webSources} ({msg.sources.slice(0, 8).length})
                      </div>
                      <div className="flex flex-col gap-1">
                        {msg.sources.slice(0, 8).map((src, i) => (
                          <a
                            key={`${src.uri}-${i}`}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-500 hover:underline inline-flex items-center gap-1.5 truncate"
                          >
                            <span className="font-mono text-[10px] opacity-75 shrink-0">[{i + 1}]</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4 mt-2 pt-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] opacity-65 font-mono tabular-nums">
                        {msg.timestamp}
                      </span>
                      {settings.expressionLevel !== 'minimal' && msg.role === 'model' && msg.mood && msg.mood !== 'neutral' && (() => {
                        const moodMeta = getMoodMeta(msg.mood);
                        return moodMeta ? (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${moodMeta.colorClass}`}>
                            <ExpressionFaceIcon mood={msg.mood} className="w-3.5 h-3.5" />
                            <span>{moodMeta.label}</span>
                          </span>
                        ) : null;
                      })()}
                    </div>
                    {msg.role === 'model' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1`}
                        >
                          {copiedMsgId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedMsgId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                        {idx === lastModelMsgIndex && !loading && (
                          <button
                            type="button"
                            onClick={() => void handleRegenerate()}
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1`}
                          >
                            <RefreshCw className="w-3 h-3" />
                            Retry
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {idx === lastModelMsgIndex && !loading && (
                <div className="flex flex-wrap items-center gap-2 pl-1">
                  {[
                    { label: 'Simpler', prompt: 'Explain that more simply in plain terms.' },
                    { label: 'Go deeper', prompt: 'Go deeper with key details, edge cases, and examples.' },
                    {
                      label: 'Make table / code',
                      prompt: 'Summarize that clearly as a structured comparison table or runnable code example.',
                    },
                  ].map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => void sendMessage(action.prompt)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 transition-opacity`}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {loading && (
          <div className="flex justify-start">
            <div className={`px-4 py-3 rounded-xl border ${theme.border} ${theme.bgSubtle} text-xs ${theme.textSecondary}`}>
              {researchStatus
                ? researchStatus
                : thinkMode === 'deep'
                ? 'Thinking long and deep...'
                : webSearchEnabled
                ? t.chat.searchingThinking
                : t.chat.thinking}
            </div>
          </div>
        )}
        {searchNotice && (
          <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 text-xs">
            {searchNotice}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Area */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className={`p-4 border-t ${theme.border} space-y-2`}
      >
        {attachment && (
          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs`}>
            <Paperclip className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="font-mono truncate max-w-[240px]">{attachment.name}</span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attached file"
              className="text-red-400 hover:text-red-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.json,.ts,.tsx,.js,.jsx,.py,.sql,.csv,.html,.css,.log"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => fileInputRef.current?.click()}
            title="Attach text or code file (max 300 KB)"
            className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 disabled:opacity-50 shrink-0 transition-opacity`}
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            placeholder={
              mode === 'child'
                ? t.chat.childPlaceholder(theme.name)
                : mode === 'work'
                ? t.chat.workPlaceholder
                : t.chat.adultPlaceholder
            }
            className={`flex-1 px-4 py-2.5 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none max-h-[140px] leading-snug`}
          />

          {loading ? (
            <button
              type="button"
              onClick={handleStop}
              className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() && !attachment}
              className={`px-4 py-2.5 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors`}
            >
              <Send className="w-4 h-4" />
              {t.chat.send}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
