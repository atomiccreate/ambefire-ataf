import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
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
  Users,
  Bookmark,
  LayoutPanelLeft,
  Volume2,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Compass,
  Lightbulb,
  Flag,
  Mic,
  MicOff,
  Download,
  Palette,
  Cpu,
  Lock,
  FileDown,
  Coffee,
  GraduationCap,
  Headphones,
} from 'lucide-react';
import {
  AccountMode,
  AiBehaviorConfig,
  AiMood,
  AmberfireModelId,
  AppLanguage,
  AppSettings,
  AtafActionRecord,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  ChatFocus,
  ChatMessage,
  ChatSession,
  ConnectedAtafApp,
  CouncilNote,
  ThemeDefinition,
  ThinkMode,
} from '../types';
import { resolveModelForMode } from '../models';
import { scanAtomicPsdSignals } from '../utils/atomicPsd';
import { normalizeSafeHttpUrl } from '../atafApps';
import {
  formatLocalizedDate,
  formatLocalizedTime,
  getLanguageOption,
  getTranslations,
} from '../i18n';
import {
  ExpressionFaceIcon,
  getMoodMeta,
  MascotAvatar,
  VenexThunderboltLogo,
} from './Branding';
import { RichMessage } from './RichMessage';
import { LiveCanvasPanel } from './LiveCanvasPanel';
import { downloadMarkdownAsPdf } from '../utils/pdf';
import { getAiUserHeaders } from '../utils/userRateKey';
import {
  GUEST_DAILY_LIMIT,
  getLocalGuestQuota,
  incrementLocalGuestQuota,
  saveLocalGuestQuota,
} from '../utils/guestQuota';
import {
  deleteSavedChatFromFirestore,
  loadSavedChats,
  saveChatTurnToFirestore,
} from '../firebase';
import { playCompletionDing, warmUpAudio } from '../utils/sound';
import { APP_RELEASE_LABEL } from '../release';
import {
  getThemeVoiceProfile,
  pickBrowserVoiceForLanguage,
} from '../themeVoices';
import { StudyQuizModal } from './StudyQuizModal';
import type { PhaseOneTab } from './PhaseOneHub';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}
interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: BrowserSpeechRecognitionAlternative;
}
interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}
interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}
interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function LiveClock({ language, theme }: { language: AppLanguage; theme: ThemeDefinition }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const formattedTime = formatLocalizedTime(now, language);
  const formattedDate = formatLocalizedDate(now, language);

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
  ageGroup?: string;
  language: AppLanguage;
  storageKey: string;
  cloudUid: string | null;
  isSignedIn?: boolean;
  settings: AppSettings;
  atafApps: ConnectedAtafApp[];
  pendingAtafPrompt?: { id: number; prompt: string } | null;
  onConsumePendingPrompt?: () => void;
  onRecordAtafActions: (actions: AtafActionRecord[]) => void;
  onOpenConnectHub: () => void;
  onUpdateSettings?: (next: AppSettings) => void;
  onOpenSettings: (tab?: 'ai' | 'display' | 'workspace' | 'data') => void;
  onOpenPhaseHub?: (tab?: PhaseOneTab) => void;
  onOpenAuth?: () => void;
  clearChatsNonce: number;
  onLogActivityMinutes: (mins: number) => void;
  onLogAtomicPsdSignal?: (input: {
    sourceArea: AtomicPsdSourceArea;
    signalType: AtomicPsdSignalType;
    severity: AtomicPsdSeverity;
    summary: string;
    evidence?: string;
    ageGroup?: string;
    userQuery?: string;
    aiResponse?: string;
    manual?: boolean;
  }) => void | Promise<unknown>;
}

interface AttachedFile {
  name: string;
  content: string;
}

interface AttachedImage {
  name: string;
  mimeType: string;
  data: string;
  dataUrl: string;
}

const CHAT_STORAGE_PREFIX = 'vexel_ai_chats_v1_';
const MEMORY_STORAGE_PREFIX = 'vexel_ai_memories_v1_';

const FOCUS_OPTIONS: ChatFocus[] = ['general', 'research', 'compare', 'code', 'study'];

function loadLocalMemories(storageKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${MEMORY_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 25);
  } catch {
    return [];
  }
}

function saveLocalMemories(storageKey: string, memories: string[]) {
  try {
    localStorage.setItem(`${MEMORY_STORAGE_PREFIX}${storageKey}`, JSON.stringify(memories.slice(0, 25)));
  } catch {
    // ignore storage quota errors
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
  if (!clean) return 'Chat';
  return clean.length > 48 ? `${clean.slice(0, 48)}...` : clean;
}

function extractLastHtmlOrSvgBlock(text: string): { code: string; lang: string } | null {
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let found: { code: string; lang: string } | null = null;
  while ((match = regex.exec(text)) !== null) {
    const lang = (match[1] || '').toLowerCase();
    const code = match[2].trim();
    const lower = code.toLowerCase();
    if (
      lang === 'html' ||
      lang === 'htm' ||
      lang === 'svg' ||
      lower.startsWith('<!doctype html') ||
      lower.startsWith('<html') ||
      lower.startsWith('<svg')
    ) {
      found = { code, lang: lang || 'html' };
    }
  }
  return found;
}

async function processImageFile(file: File): Promise<AttachedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('read_failed'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('read_failed'));
      img.onload = () => {
        const maxDim = 1600;
        let width = img.naturalWidth || img.width || 800;
        let height = img.naturalHeight || img.height || 600;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const commaIdx = rawDataUrl.indexOf(',');
          resolve({
            name: file.name || 'image.png',
            mimeType: file.type || 'image/png',
            data: commaIdx >= 0 ? rawDataUrl.slice(commaIdx + 1) : rawDataUrl,
            dataUrl: rawDataUrl,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const outDataUrl = canvas.toDataURL(outMime, 0.85);
        const commaIdx = outDataUrl.indexOf(',');
        resolve({
          name: file.name || 'image.jpg',
          mimeType: outMime,
          data: commaIdx >= 0 ? outDataUrl.slice(commaIdx + 1) : outDataUrl,
          dataUrl: outDataUrl,
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function summarizeMemoryFact(text: string): string {
  const clean = text.replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
  return firstSentence.length > 160 ? `${firstSentence.slice(0, 157)}...` : firstSentence;
}

export function ChatPanel({
  mode,
  theme,
  userName,
  ageGroup,
  language,
  storageKey,
  cloudUid,
  isSignedIn = true,
  settings,
  atafApps,
  pendingAtafPrompt,
  onConsumePendingPrompt,
  onRecordAtafActions,
  onOpenConnectHub,
  onOpenSettings,
  onOpenPhaseHub,
  onOpenAuth,
  clearChatsNonce,
  onLogActivityMinutes,
  onLogAtomicPsdSignal,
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

  const [memories, setMemories] = useState<string[]>(() => loadLocalMemories(storageKey));
  const [memoryDraft, setMemoryDraft] = useState('');
  const [rememberedIds, setRememberedIds] = useState<Record<string, boolean>>({});

  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showMemoryDrawer, setShowMemoryDrawer] = useState(false);

  const [showCanvas, setShowCanvas] = useState(false);
  const [canvasCode, setCanvasCode] = useState('');
  const [canvasTitle, setCanvasTitle] = useState('');

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [researchStatus, setResearchStatus] = useState('');
  const [error, setError] = useState('');
  const [aiRestSecs, setAiRestSecs] = useState(0);
  const [guestQuota, setGuestQuota] = useState(() => getLocalGuestQuota());
  const [searchNotice, setSearchNotice] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(settings.defaultWebSearch);
  const [attachment, setAttachment] = useState<AttachedFile | null>(null);
  const [imageAttachment, setImageAttachment] = useState<AttachedImage | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [copiedAtafId, setCopiedAtafId] = useState<string | null>(null);

  const [openThoughtIds, setOpenThoughtIds] = useState<Record<string, boolean>>({});
  const [openCouncilIds, setOpenCouncilIds] = useState<Record<string, boolean>>({});

  const [enhancing, setEnhancing] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [flaggedMsgIds, setFlaggedMsgIds] = useState<Record<string, boolean>>({});
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [quizInitialTopic, setQuizInitialTopic] = useState('');
  const [autoVoice, setAutoVoice] = useState(false);
  const autoVoiceRef = useRef(false);

  useEffect(() => {
    autoVoiceRef.current = autoVoice;
  }, [autoVoice]);

  const thinkMode: ThinkMode = settings.defaultThinkMode;
  const focus: ChatFocus = settings.defaultFocus || 'general';
  const behavior: AiBehaviorConfig = settings.behavior;
  const activeModel = resolveModelForMode(settings.defaultModel, mode);

  const endRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const recentSendTimesRef = useRef<number[]>([]);

  const langOpt = getLanguageOption(language);
  const t = getTranslations(language);

  // Sync defaultWebSearch setting when changed from Settings
  useEffect(() => {
    setWebSearchEnabled(settings.defaultWebSearch);
  }, [settings.defaultWebSearch]);

  // Countdown timer when this user's AI requests trigger a high-demand rest
  useEffect(() => {
    if (aiRestSecs <= 0) return;
    const timer = window.setInterval(() => {
      setAiRestSecs((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [aiRestSecs]);

  // Clear local chats immediately if requested from Settings
  useEffect(() => {
    if (clearChatsNonce <= 0) return;
    setSessions([]);
    setActiveChatId(`chat_${Date.now()}`);
    setMessages([]);
  }, [clearChatsNonce]);

  // Reload saved chats & memories whenever account/guest storageKey changes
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
    setMemories(loadLocalMemories(storageKey));
    setError('');
    setSearchNotice('');
    setInfoNotice('');
  }, [storageKey]);

  // Sync Guest 50/day quota from server status
  useEffect(() => {
    if (isSignedIn) return;
    setGuestQuota(getLocalGuestQuota());
    let cancelled = false;
    void fetch('/api/user/access-status', {
      headers: getAiUserHeaders('guest'),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { guestQuota?: { used: number; day: string } | null } | null) => {
        if (!cancelled && data?.guestQuota && typeof data.guestQuota.used === 'number') {
          setGuestQuota(saveLocalGuestQuota(data.guestQuota.used, data.guestQuota.day));
        }
      })
      .catch(() => {
        // fallback cleanly to local guest count
      });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, storageKey]);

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
                  thought: existing?.messages[i]?.thought,
                  councilNotes: existing?.messages[i]?.councilNotes,
                  followUps: existing?.messages[i]?.followUps,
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
    endRef.current?.scrollIntoView({ behavior: loading ? 'auto' : 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // Clean up TTS playback & voice recognition on unmount
  useEffect(() => {
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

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

  const addMemoryFact = (fact: string) => {
    const clean = fact.replace(/\s+/g, ' ').trim().slice(0, 220);
    if (!clean) return;
    setMemories((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [clean, ...prev].slice(0, 25);
      saveLocalMemories(storageKey, next);
      return next;
    });
  };

  const removeMemoryFact = (idx: number) => {
    setMemories((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      saveLocalMemories(storageKey, next);
      return next;
    });
  };

  const clearAllMemories = () => {
    setMemories([]);
    saveLocalMemories(storageKey, []);
  };

  const handleOpenCanvas = useCallback(
    (code: string, lang: string) => {
      setCanvasCode(code);
      setCanvasTitle(`${lang.toUpperCase()} · ${t.canvas.defaultTitle}`);
      setShowCanvas(true);
    },
    [t.canvas.defaultTitle]
  );

  const handleNewChat = () => {
    if (loading) handleStop();
    const freshId = `chat_${Date.now()}`;
    setActiveChatId(freshId);
    setMessages([]);
    setError('');
    setSearchNotice('');
    setInfoNotice('');
    setShowSavedDrawer(false);
  };

  const handleSelectSession = (session: ChatSession) => {
    if (loading) handleStop();
    setActiveChatId(session.id);
    setMessages(session.messages);
    setError('');
    setSearchNotice('');
    setInfoNotice('');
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type.startsWith('image/')) {
      if (file.size > 6_000_000) {
        setError(t.chat.errorImageTooLarge);
        return;
      }
      try {
        const processed = await processImageFile(file);
        setError('');
        setImageAttachment(processed);
      } catch {
        setError(t.chat.errorReadFile);
      }
      return;
    }

    if (file.size > 300_000) {
      setError(t.chat.errorFileTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        setError(t.chat.errorEmptyFile);
        return;
      }
      setError('');
      setAttachment({ name: file.name, content: content.slice(0, 15_000) });
    };
    reader.onerror = () => {
      setError(t.chat.errorReadFile);
    };
    reader.readAsText(file);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        if (file.size > 6_000_000) {
          setError(t.chat.errorImageTooLarge);
          return;
        }
        try {
          const processed = await processImageFile(file);
          setError('');
          setImageAttachment(processed);
        } catch {
          setError(t.chat.errorReadFile);
        }
        return;
      }
    }
  };

  const streamChatRequest = async (
    trimmed: string,
    userMsg: ChatMessage,
    historySnapshot: ChatMessage[],
    attachedSnapshot: AttachedFile | null,
    imageSnapshot: AttachedImage | null,
    targetChatId: string,
    isNewChatSession: boolean,
    overrideFocus?: ChatFocus,
    overrideThinkMode?: ThinkMode,
    pendingPsdFinding?: {
      signalType: AtomicPsdSignalType;
      severity: AtomicPsdSeverity;
      summary: string;
      evidence: string;
    } | null
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    warmUpAudio(settings.completionDing);
    setLoading(true);
    setResearchStatus('');
    setError('');
    setSearchNotice('');
    setInfoNotice('');

    const effectiveFocus = overrideFocus ?? focus;
    const effectiveThink = overrideThinkMode ?? thinkMode;
    const effectiveModel = activeModel;

    const aiMsgId = `m_${Date.now()}`;
    let finalAiMsg: ChatMessage | null = null;
    let caughtPsdErr = '';
    let accumulatedText = '';
    let accumulatedThought = '';
    let finalSources: Array<{ title: string; uri: string }> = [];
    let finalAtafActions: AtafActionRecord[] = [];
    let finalCouncilNotes: CouncilNote[] = [];
    let finalFollowUps: string[] = [];
    let currentMood: AiMood = 'neutral';
    let responseModelId: AmberfireModelId = effectiveModel;

    const requestPayload = {
      message: trimmed,
      history: historySnapshot.map((m) => ({ role: m.role, text: m.text })),
      mode,
      aiModel: effectiveModel,
      personaName: theme.name,
      userName,
      ageGroup,
      language: langOpt.aiLanguageName,
      webSearch: webSearchEnabled,
      thinkMode: effectiveThink,
      focus: effectiveFocus,
      behavior,
      expressionLevel: settings.expressionLevel,
      memories,
      attachment: attachedSnapshot ?? undefined,
      imageAttachment: imageSnapshot
        ? { mimeType: imageSnapshot.mimeType, data: imageSnapshot.data }
        : undefined,
      atafApps: isSignedIn
        ? atafApps.map((a) => ({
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
          }))
        : [],
    };

    try {
      let res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: getAiUserHeaders(storageKey),
        signal: controller.signal,
        body: JSON.stringify(requestPayload),
      });

      const usedHeader = res.headers.get('x-amberfire-guest-used');
      if (!isSignedIn) {
        if (usedHeader !== null && Number.isFinite(Number(usedHeader))) {
          setGuestQuota(saveLocalGuestQuota(Number(usedHeader)));
        } else if (res.ok) {
          setGuestQuota(incrementLocalGuestQuota());
        }
      }

      if (!res.ok) {
        const rawErrText = await res.text().catch(() => '');
        let errData: {
          error?: string;
          retryAfterSec?: number;
          aiRest?: boolean;
          guestLimitReached?: boolean;
          guestQuota?: { used: number; day: string };
          suspended?: boolean;
          globalPause?: boolean;
        } = {};
        try {
          if (rawErrText) errData = JSON.parse(rawErrText);
        } catch {
          // non-JSON response (e.g. HTML 500/502/404 from gateway)
        }
        if (errData.guestLimitReached) {
          const syncedUsed = errData.guestQuota?.used ?? GUEST_DAILY_LIMIT;
          setGuestQuota(saveLocalGuestQuota(syncedUsed, errData.guestQuota?.day));
          throw new Error(
            errData.error ||
              `Guest Mode daily limit (${GUEST_DAILY_LIMIT}/${GUEST_DAILY_LIMIT} quotas & responses) reached. Sign in to continue.`
          );
        }
        if (res.status === 429 || errData.aiRest) {
          setAiRestSecs(Math.max(10, Number(errData.retryAfterSec) || 30));
          throw new Error(
            errData.error || t.chat.aiBreakBanner(Math.max(10, Number(errData.retryAfterSec) || 30))
          );
        }
        if (res.status === 403 || errData.suspended || errData.globalPause) {
          throw new Error(errData.error || `Amberfire request failed (HTTP ${res.status}).`);
        }

        // Transient proxy/stream failure before streaming started: retry once via non-streaming /api/ai/chat
        const fallbackRes = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: getAiUserHeaders(storageKey),
          signal: controller.signal,
          body: JSON.stringify(requestPayload),
        });
        if (!fallbackRes.ok) {
          const fbRaw = await fallbackRes.text().catch(() => '');
          let fbErr: {
            error?: string;
            retryAfterSec?: number;
            aiRest?: boolean;
          } = {};
          try {
            if (fbRaw) fbErr = JSON.parse(fbRaw);
          } catch {
            // non-JSON response
          }
          if (fallbackRes.status === 429 || fbErr.aiRest) {
            setAiRestSecs(Math.max(10, Number(fbErr.retryAfterSec) || 30));
          }
          throw new Error(
            fbErr.error ||
              errData.error ||
              `Amberfire request failed (HTTP ${fallbackRes.status}).`
          );
        }
        res = fallbackRes;
      }

      const isSseResponse = (res.headers.get('content-type') || '').includes('text/event-stream');
      const reader = isSseResponse ? res.body?.getReader() : undefined;
      if (!reader) {
        const fallback = await res.json();
        const fbMood: AiMood = fallback.mood || 'neutral';
        const fbActions: AtafActionRecord[] = Array.isArray(fallback.atafActions)
          ? fallback.atafActions
          : [];
        const fbThought = typeof fallback.thought === 'string' ? fallback.thought : '';
        const fbCouncil: CouncilNote[] = Array.isArray(fallback.councilNotes)
          ? fallback.councilNotes
          : [];
        const fbFollowUps: string[] = Array.isArray(fallback.followUps) ? fallback.followUps : [];

        const aiMsg: ChatMessage = {
          id: aiMsgId,
          role: 'model',
          text: fallback.reply,
          timestamp: formatLocalizedTime(new Date(), language),
          modelId: (fallback.model as AmberfireModelId | undefined) || effectiveModel,
          sources: Array.isArray(fallback.sources) ? fallback.sources : [],
          ...(fbActions.length > 0 ? { atafActions: fbActions } : {}),
          ...(fbMood !== 'neutral' ? { mood: fbMood } : {}),
          ...(fbThought ? { thought: fbThought } : {}),
          ...(fbCouncil.length > 0 ? { councilNotes: fbCouncil } : {}),
          ...(fbFollowUps.length > 0 ? { followUps: fbFollowUps } : {}),
        };
        finalAiMsg = aiMsg;
        if (fbActions.length > 0) {
          onRecordAtafActions(fbActions);
        }
        const completed = [...historySnapshot, userMsg, aiMsg];
        setMessages(completed);
        persistSessionUpdate(targetChatId, completed, userMsg.text);
        onLogActivityMinutes(1);
        const autoCanvas = extractLastHtmlOrSvgBlock(aiMsg.text);
        if (autoCanvas && (showCanvas || effectiveFocus === 'code')) {
          setCanvasCode(autoCanvas.code);
          setCanvasTitle(`${autoCanvas.lang.toUpperCase()} · ${t.canvas.defaultTitle}`);
          setShowCanvas(true);
        }
      } else {
        let hasCreatedBubble = false;
        const bubbleTimestamp = formatLocalizedTime(new Date(), language);
        const decoder = new TextDecoder();
        let buffer = '';
        let streamRafId: number | null = null;
        let pendingFlush = false;

        const syncBubble = () => {
          finalAiMsg = {
            id: aiMsgId,
            role: 'model',
            text: accumulatedText,
            timestamp: bubbleTimestamp,
            modelId: responseModelId,
            sources: finalSources,
            ...(finalAtafActions.length > 0 ? { atafActions: finalAtafActions } : {}),
            ...(currentMood !== 'neutral' ? { mood: currentMood } : {}),
            ...(accumulatedThought ? { thought: accumulatedThought } : {}),
            ...(finalCouncilNotes.length > 0 ? { councilNotes: finalCouncilNotes } : {}),
            ...(finalFollowUps.length > 0 ? { followUps: finalFollowUps } : {}),
          };
          if (!hasCreatedBubble) {
            hasCreatedBubble = true;
            setMessages((prev) => [...prev, finalAiMsg!]);
          } else {
            setMessages((prev) =>
              prev.map((m) => (m.id === aiMsgId ? finalAiMsg! : m))
            );
          }
        };

        const scheduleSyncBubble = () => {
          pendingFlush = true;
          if (streamRafId !== null) return;
          streamRafId = window.requestAnimationFrame(() => {
            streamRafId = null;
            if (!pendingFlush) return;
            pendingFlush = false;
            syncBubble();
          });
        };

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            let dirty = false;

            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const jsonStr = line.slice(6).trim();
              if (!jsonStr) continue;
              let payload: {
                chunk?: string;
                thought?: string;
                status?: string;
                done?: boolean;
                model?: AmberfireModelId;
                mood?: AiMood;
                sources?: Array<{ title: string; uri: string }>;
                atafActions?: AtafActionRecord[];
                councilNotes?: CouncilNote[];
                followUps?: string[];
                searchFallbackNotice?: string;
                error?: string;
                retryAfterSec?: number;
                aiRest?: boolean;
              } | null = null;
              try {
                payload = JSON.parse(jsonStr);
              } catch {
                continue;
              }
              if (!payload) continue;

              if (payload.error) {
                if (payload.aiRest || payload.retryAfterSec) {
                  setAiRestSecs(Math.max(10, Number(payload.retryAfterSec) || 25));
                }
                throw new Error(payload.error);
              }
              if (payload.model && t.models[payload.model]) {
                responseModelId = payload.model;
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
              if (Array.isArray(payload.councilNotes) && payload.councilNotes.length > 0) {
                finalCouncilNotes = payload.councilNotes;
              }
              if (Array.isArray(payload.followUps) && payload.followUps.length > 0) {
                finalFollowUps = payload.followUps;
              }
              if (payload.thought) {
                accumulatedThought += payload.thought;
                dirty = true;
              }
              if (payload.chunk) {
                setResearchStatus('');
                accumulatedText += payload.chunk;
                dirty = true;
              }

              if (payload.done) {
                if (payload.model && t.models[payload.model]) {
                  responseModelId = payload.model;
                }
                finalSources = Array.isArray(payload.sources) ? payload.sources : finalSources;
                if (Array.isArray(payload.atafActions) && payload.atafActions.length > 0) {
                  finalAtafActions = payload.atafActions;
                }
                if (Array.isArray(payload.councilNotes) && payload.councilNotes.length > 0) {
                  finalCouncilNotes = payload.councilNotes;
                }
                if (Array.isArray(payload.followUps) && payload.followUps.length > 0) {
                  finalFollowUps = payload.followUps;
                }
                if (payload.mood && payload.mood !== 'neutral') {
                  currentMood = payload.mood;
                }
                if (hasCreatedBubble || accumulatedText || finalAtafActions.length > 0) {
                  dirty = true;
                }
              }
            }

            if (dirty) {
              scheduleSyncBubble();
            }
          }
        } finally {
          if (streamRafId !== null) {
            window.cancelAnimationFrame(streamRafId);
            streamRafId = null;
          }
        }

        if (pendingFlush) {
          pendingFlush = false;
          syncBubble();
        }

        if (!hasCreatedBubble || !finalAiMsg) {
          const fallbackRes = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: getAiUserHeaders(storageKey),
            signal: controller.signal,
            body: JSON.stringify(requestPayload),
          });
          if (!fallbackRes.ok) {
            const fbErr = (await fallbackRes.json().catch(() => ({}))) as { error?: string };
            throw new Error(fbErr.error || 'Amberfire request failed.');
          }
          const fallback = await fallbackRes.json();
          const fbMood: AiMood = fallback.mood || 'neutral';
          const fbActions: AtafActionRecord[] = Array.isArray(fallback.atafActions)
            ? fallback.atafActions
            : [];
          const aiMsg: ChatMessage = {
            id: aiMsgId,
            role: 'model',
            text: fallback.reply,
            timestamp: bubbleTimestamp,
            modelId: (fallback.model as AmberfireModelId | undefined) || effectiveModel,
            sources: Array.isArray(fallback.sources) ? fallback.sources : finalSources,
            ...(fbActions.length > 0 ? { atafActions: fbActions } : {}),
            ...(fbMood !== 'neutral' ? { mood: fbMood } : {}),
          };
          finalAiMsg = aiMsg;
          const completed = [...historySnapshot, userMsg, aiMsg];
          setMessages(completed);
          persistSessionUpdate(targetChatId, completed, userMsg.text);
          onLogActivityMinutes(1);
        } else if (hasCreatedBubble && finalAiMsg) {
          if (finalAtafActions.length > 0) {
            onRecordAtafActions(finalAtafActions);
          }
          const completed = [...historySnapshot, userMsg, finalAiMsg];
          persistSessionUpdate(targetChatId, completed, userMsg.text);
          onLogActivityMinutes(1);
          playCompletionDing(settings.completionDing);
          if (autoVoiceRef.current) {
            void handleToggleSpeak(finalAiMsg as ChatMessage);
          }
          const autoCanvas = extractLastHtmlOrSvgBlock((finalAiMsg as ChatMessage).text);
          if (autoCanvas && (showCanvas || effectiveFocus === 'code')) {
            setCanvasCode(autoCanvas.code);
            setCanvasTitle(`${autoCanvas.lang.toUpperCase()} · ${t.canvas.defaultTitle}`);
            setShowCanvas(true);
          }
          if (accumulatedText.length >= 220 && finalFollowUps.length === 0) {
            void fetch('/api/ai/followups', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                question: trimmed,
                reply: accumulatedText.slice(0, 800),
                language: langOpt.aiLanguageName,
                mode,
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { followUps?: string[] } | null) => {
                if (data?.followUps && data.followUps.length > 0) {
                  setMessages((prev) =>
                    prev.map((m) => (m.id === aiMsgId ? { ...m, followUps: data.followUps } : m))
                  );
                }
              })
              .catch(() => {
                // ignore background follow-up errors
              });
          }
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
        caughtPsdErr = 'Stopped by user before completion';
        const partial = finalAiMsg
          ? [...historySnapshot, userMsg, finalAiMsg]
          : [...historySnapshot, userMsg];
        persistSessionUpdate(targetChatId, partial, userMsg.text);
        return;
      }
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Amberfire.';
      caughtPsdErr = errMsg;
      persistSessionUpdate(targetChatId, [...historySnapshot, userMsg], userMsg.text);
      setError(errMsg);
    } finally {
      if (pendingPsdFinding) {
        const replySnapshot =
          (finalAiMsg?.text || accumulatedText || '').replace(/\s+/g, ' ').trim().slice(0, 1500) ||
          (caughtPsdErr ? `[Blocked / Error] ${caughtPsdErr.slice(0, 400)}` : '[No AI response recorded]');
        void onLogAtomicPsdSignal?.({
          sourceArea: 'chat',
          signalType: pendingPsdFinding.signalType,
          severity: pendingPsdFinding.severity,
          summary: pendingPsdFinding.summary,
          evidence: pendingPsdFinding.evidence,
          ageGroup,
          userQuery: trimmed.slice(0, 1000),
          aiResponse: replySnapshot,
        });
      }
      abortControllerRef.current = null;
      setResearchStatus('');
      setLoading(false);
    }
  };

  const sendMessage = async (
    textToSend: string,
    options?: { overrideFocus?: ChatFocus; overrideThinkMode?: ThinkMode }
  ) => {
    const trimmed = textToSend.trim();
    if ((!trimmed && !attachment && !imageAttachment) || loading) return;
    if (!isSignedIn && guestQuota.remaining <= 0) {
      setError(
        `Guest Mode daily limit (${GUEST_DAILY_LIMIT}/${GUEST_DAILY_LIMIT} quotas & responses) reached for today. Sign in to unlock unlimited AI responses.`
      );
      return;
    }
    if (aiRestSecs > 0) {
      setError(t.chat.aiBreakBanner(aiRestSecs));
      return;
    }

    // Inline /remember command support
    if (trimmed.toLowerCase().startsWith('/remember ')) {
      const fact = trimmed.slice('/remember '.length).trim();
      if (fact) {
        addMemoryFact(fact);
        setInput('');
        setInfoNotice(t.chat.rememberedInline(fact));
        return;
      }
    }

    // Inline /quiz command support
    if (trimmed.toLowerCase() === '/quiz' || trimmed.toLowerCase().startsWith('/quiz ')) {
      const requestedTopic = trimmed.slice('/quiz'.length).trim();
      setQuizInitialTopic(requestedTopic);
      setShowQuizModal(true);
      setInput('');
      return;
    }

    let expandedPrompt = trimmed;
    if (trimmed.toLowerCase().startsWith('/eli5 ')) {
      expandedPrompt = `Explain simply and clearly in everyday language: ${trimmed.slice(6).trim()}`;
    } else if (trimmed.toLowerCase().startsWith('/table ')) {
      expandedPrompt = `Create a structured markdown comparison table for: ${trimmed.slice(7).trim()}`;
    } else if (trimmed.toLowerCase() === '/summarize') {
      expandedPrompt = 'Summarize our conversation so far into concise, actionable bullet takeaways.';
    }

    const effectivePrompt =
      expandedPrompt ||
      (imageAttachment
        ? t.chat.imageAttachedFallback
        : t.chat.fileAttachedFallback(attachment?.name || 'file'));

    const nowMs = Date.now();
    recentSendTimesRef.current = [
      ...recentSendTimesRef.current.filter((ts) => nowMs - ts <= 20_000),
      nowMs,
    ];
    const psdFinding = scanAtomicPsdSignals({
      text: effectivePrompt,
      area: 'chat',
      mode,
      recentTimestampsMs: recentSendTimesRef.current,
    });

    const displayPrompt = attachment
      ? `${effectivePrompt}\n\n[Attached: ${attachment.name}]`
      : effectivePrompt;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: displayPrompt,
      timestamp: formatLocalizedTime(new Date(), language),
      ...(imageAttachment ? { imageDataUrl: imageAttachment.dataUrl } : {}),
    };

    const historySnapshot = [...messages];
    const isNewChat = historySnapshot.length === 0 && !sessions.some((s) => s.id === activeChatId);
    const attachedSnapshot = attachment;
    const imageSnapshot = imageAttachment;
    const nextMsgs = [...historySnapshot, userMsg];

    setMessages(nextMsgs);
    persistSessionUpdate(activeChatId, nextMsgs, displayPrompt);
    setInput('');
    setAttachment(null);
    setImageAttachment(null);

    await streamChatRequest(
      effectivePrompt,
      userMsg,
      historySnapshot,
      attachedSnapshot,
      imageSnapshot,
      activeChatId,
      isNewChat,
      options?.overrideFocus,
      options?.overrideThinkMode,
      psdFinding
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
    await streamChatRequest(
      cleanedPrompt,
      lastUserMsg,
      priorHistory,
      null,
      null,
      activeChatId,
      false
    );
  };

  const handleCopyMessage = (msg: ChatMessage) => {
    navigator.clipboard?.writeText(msg.text);
    setCopiedMsgId(msg.id);
    window.setTimeout(() => {
      setCopiedMsgId((curr) => (curr === msg.id ? null : curr));
    }, 1500);
  };

  const handleRememberMessage = (msg: ChatMessage) => {
    const fact = summarizeMemoryFact(msg.text);
    if (!fact) return;
    addMemoryFact(fact);
    setRememberedIds((prev) => ({ ...prev, [msg.id]: true }));
  };

  const handleFlagMessage = (msg: ChatMessage) => {
    if (flaggedMsgIds[msg.id]) return;
    setFlaggedMsgIds((prev) => ({ ...prev, [msg.id]: true }));
    const msgIdx = messages.findIndex((m) => m.id === msg.id);
    const priorUserMsg =
      msgIdx > 0
        ? [...messages.slice(0, msgIdx)].reverse().find((m) => m.role === 'user')
        : [...messages].reverse().find((m) => m.role === 'user');
    void onLogAtomicPsdSignal?.({
      sourceArea: 'chat',
      signalType: 'user_flag',
      severity: 'medium',
      summary: 'User flagged an AI chat response via Atomic PSD for review.',
      evidence: msg.text.replace(/\s+/g, ' ').trim().slice(0, 360),
      ageGroup,
      userQuery: (priorUserMsg?.text || '').replace(/\s+/g, ' ').trim().slice(0, 1000),
      aiResponse: msg.text.replace(/\s+/g, ' ').trim().slice(0, 1500),
      manual: true,
    });
    setInfoNotice(t.atomicPsd.flaggedToast);
  };

  const handleEnhancePrompt = async () => {
    const trimmed = input.trim();
    if (!trimmed || enhancing || loading) return;
    setEnhancing(true);
    setError('');
    try {
      const res = await fetch('/api/ai/enhance-prompt', {
        method: 'POST',
        headers: getAiUserHeaders(storageKey),
        body: JSON.stringify({
          prompt: trimmed,
          mode,
          focus,
          language: langOpt.aiLanguageName,
        }),
      });
      const usedHeader = res.headers.get('x-amberfire-guest-used');
      if (!isSignedIn && usedHeader !== null && Number.isFinite(Number(usedHeader))) {
        setGuestQuota(saveLocalGuestQuota(Number(usedHeader)));
      }
      const data = await res.json();
      if (!res.ok) {
        if (data.guestLimitReached) {
          setGuestQuota(saveLocalGuestQuota(GUEST_DAILY_LIMIT));
          throw new Error(
            data.error ||
              `Guest Mode daily limit (${GUEST_DAILY_LIMIT}/${GUEST_DAILY_LIMIT}) reached. Sign in to continue.`
          );
        }
        if (res.status === 429 || data.aiRest) {
          setAiRestSecs(Math.max(10, Number(data.retryAfterSec) || 25));
        }
        throw new Error(data.error || t.chat.errorEnhance);
      }
      const enhancedText =
        (typeof data.enhancedPrompt === 'string' && data.enhancedPrompt.trim()) ||
        (typeof data.enhanced === 'string' && data.enhanced.trim()) ||
        '';
      if (enhancedText) {
        setInput(enhancedText);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.chat.errorEnhance);
    } finally {
      setEnhancing(false);
    }
  };

  const stopSpeech = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  };

  const activeVoiceProfile = useMemo(
    () => getThemeVoiceProfile(theme.id, mode),
    [theme.id, mode]
  );

  const handleToggleSpeak = async (msg: ChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopSpeech();
      return;
    }
    stopSpeech();
    setSpeakingMsgId(msg.id);
    setError('');
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: getAiUserHeaders(storageKey),
        body: JSON.stringify({
          text: msg.text,
          mode,
          themeId: theme.id,
          language: langOpt.aiLanguageName,
          locale: langOpt.locale,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.audioBase64 === 'string' && data.audioBase64) {
          const mime = data.mimeType || 'audio/wav';
          const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
          activeAudioRef.current = audio;
          audio.onended = () => setSpeakingMsgId((curr) => (curr === msg.id ? null : curr));
          audio.onerror = () => setSpeakingMsgId((curr) => (curr === msg.id ? null : curr));
          await audio.play();
          return;
        }
      }
      throw new Error('fallback');
    } catch {
      // Browser speechSynthesis fallback if neural TTS fails
      if ('speechSynthesis' in window) {
        const cleanText = msg.text.replace(/```[\s\S]*?```/g, '').replace(/[*#`]/g, '');
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = langOpt.locale;
        utter.pitch = activeVoiceProfile.fallbackPitch;
        utter.rate = activeVoiceProfile.fallbackRate;
        const availableVoices = window.speechSynthesis.getVoices();
        const pickedVoice = pickBrowserVoiceForLanguage(
          availableVoices,
          langOpt.locale,
          activeVoiceProfile
        );
        if (pickedVoice) {
          utter.voice = pickedVoice;
        }
        utter.onend = () => setSpeakingMsgId((curr) => (curr === msg.id ? null : curr));
        utter.onerror = () => setSpeakingMsgId((curr) => (curr === msg.id ? null : curr));
        window.speechSynthesis.speak(utter);
      } else {
        setSpeakingMsgId(null);
        setError(t.chat.errorSpeech);
      }
    }
  };

  const handleAskCanvasRefine = (instruction: string) => {
    const prompt = `Update and improve the following Live Canvas HTML/SVG artifact per this request: "${instruction}"\n\nReturn the full updated \`\`\`html code block so the Live Canvas updates.\n\nCurrent code:\n\`\`\`html\n${canvasCode.slice(0, 8000)}\n\`\`\``;
    void sendMessage(prompt, { overrideFocus: 'code' });
  };

  const handleToggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const speechWin = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechCtor = speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setError(t.chat.voiceUnsupported);
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = langOpt.locale || 'en-US';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        let finalTranscript = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          if (res?.isFinal && res[0]?.transcript) {
            finalTranscript += `${res[0].transcript} `;
          }
        }
        const cleaned = finalTranscript.trim();
        if (cleaned) {
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${cleaned}` : cleaned));
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setError(t.chat.errorMicDenied);
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setError(t.chat.errorTranscribe);
        }
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setError('');
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setError(t.chat.voiceUnsupported);
    }
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) return;
    const headerLines = [
      `# Amberfire Chat (${mode.toUpperCase()} · ${t.models[activeModel].name})`,
      `Exported: ${new Date().toLocaleString()}`,
      '',
    ];
    const bodyLines = messages.flatMap((m) => {
      const modelName = m.modelId && t.models[m.modelId] ? t.models[m.modelId].name : t.models[activeModel].name;
      const who = m.role === 'user' ? `**${userName}**` : `**Amberfire (${modelName})**`;
      const lines = [`### ${who} — ${m.timestamp}`, '', m.text, ''];
      if (m.sources && m.sources.length > 0) {
        lines.push(`${t.chat.webSources}:`);
        m.sources.forEach((s, idx) => {
          lines.push(`${idx + 1}. [${s.title}](${s.uri})`);
        });
        lines.push('');
      }
      return lines;
    });
    const blob = new Blob([[...headerLines, ...bodyLines].join('\n')], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amberfire-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const slashQuery = input.startsWith('/') && !input.includes(' ') ? input.toLowerCase() : '';
  const slashOptions = [
    { cmd: '/quiz ', desc: 'Interactive Study Quiz & Flashcards' },
    { cmd: '/canvas', desc: t.chat.canvasBtn },
    { cmd: '/eli5 ', desc: 'Explain simply in plain language' },
    { cmd: '/table ', desc: 'Build a markdown comparison table' },
    { cmd: '/summarize', desc: 'Summarize this chat into takeaways' },
    { cmd: '/remember ', desc: t.chat.memoryTitle },
    ...(isSignedIn
      ? [
          { cmd: '/chatterchap', desc: t.connect.quickCmds.chatterchap('ATAF') },
          { cmd: '/janisland', desc: t.connect.quickCmds.janisland },
        ]
      : []),
  ].filter((opt) => slashQuery && opt.cmd.startsWith(slashQuery));

  const applySlashCommand = (cmd: string) => {
    if (cmd === '/canvas') {
      setShowCanvas((v) => !v);
      setInput('');
    } else if (cmd === '/quiz ') {
      setQuizInitialTopic('');
      setShowQuizModal(true);
      setInput('');
    } else if (cmd === '/summarize') {
      setInput('/summarize');
      void sendMessage('/summarize');
    } else if (cmd === '/chatterchap') {
      setInput('Text ATAF ');
    } else if (cmd === '/janisland') {
      setInput(t.connect.quickCmds.janisland);
    } else {
      setInput(cmd);
    }
    textareaRef.current?.focus();
  };

  const modeTitle =
    mode === 'child'
      ? t.chat.childModeTitle(theme.name)
      : mode === 'work'
      ? t.chat.workModeTitle
      : `Amberfire · ${theme.name}`;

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
  const headerMoodMeta = getMoodMeta(headerMood, language);

  const activePresetLabel = t.chat.presets[behavior.style]?.label || t.chat.presets.balanced.label;
  const hasCustomBehavior =
    behavior.style !== 'balanced' || behavior.customInstruction.trim().length > 0;

  // Memoize rendered message list so typing in the composer does not re-render Markdown blocks
  const renderedMessages = useMemo(
    () =>
      messages.map((msg, idx) => {
        const isThoughtOpen = Boolean(openThoughtIds[msg.id]);
        const isCouncilOpen = Boolean(openCouncilIds[msg.id]);
        const followUps = msg.followUps && msg.followUps.length > 0 ? msg.followUps : null;

        return (
          <div key={msg.id} className="space-y-1.5">
            <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[92%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? `${theme.accentBg} text-white whitespace-pre-wrap`
                    : `${theme.bgSubtle} border ${theme.border} ${theme.textPrimary}`
                }`}
              >
                {msg.imageDataUrl && (
                  <div className="mb-2.5">
                    <img
                      src={msg.imageDataUrl}
                      alt="Uploaded visual context"
                      className="max-h-56 rounded-lg border border-white/20 object-contain"
                    />
                  </div>
                )}

                {msg.role === 'model' && msg.thought && (
                  <div className={`mb-2.5 rounded-lg border ${theme.border} ${theme.bgSurface} overflow-hidden`}>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenThoughtIds((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                      }
                      className={`w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold ${theme.textSecondary} hover:opacity-100`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Brain className="w-3.5 h-3.5 text-indigo-400" />
                        {t.chat.reasoningTrace}
                      </span>
                      {isThoughtOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {isThoughtOpen && (
                      <div
                        className={`px-3 py-2 border-t ${theme.border} text-xs whitespace-pre-wrap leading-relaxed ${theme.textSecondary}`}
                      >
                        {msg.thought}
                      </div>
                    )}
                  </div>
                )}

                {msg.role === 'model' && msg.councilNotes && msg.councilNotes.length > 0 && (
                  <div className="mb-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/5 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCouncilIds((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                      }
                      className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold text-emerald-500"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        {t.chat.councilTitleBadge} · {t.chat.councilSpecialists(msg.councilNotes.length)}
                      </span>
                      {isCouncilOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {isCouncilOpen && (
                      <div className="p-2.5 border-t border-emerald-500/25 grid grid-cols-1 md:grid-cols-3 gap-2">
                        {msg.councilNotes.map((note, ni) => (
                          <div
                            key={`${note.role}-${ni}`}
                            className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSurface} text-[11px] space-y-1`}
                          >
                            <div className="font-bold font-display text-emerald-500">
                              {note.role}
                            </div>
                            <p className={`leading-relaxed ${theme.textSecondary}`}>{note.keyPoint}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {msg.role === 'model' ? (
                  <RichMessage
                    text={msg.text}
                    theme={theme}
                    sources={msg.sources}
                    language={language}
                    onOpenCanvas={handleOpenCanvas}
                  />
                ) : (
                  <p>{msg.text}</p>
                )}

                {msg.atafActions && msg.atafActions.length > 0 && (
                  <div className={`mt-3 pt-2.5 border-t ${theme.border} space-y-2`}>
                    {msg.atafActions.map((act) => {
                      const safeLaunch = normalizeSafeHttpUrl(act.launchUrl);
                      const statusLabel =
                        act.status === 'sent_live'
                          ? t.chat.sentLive
                          : act.status === 'queued_handoff'
                          ? t.chat.readyToSend
                          : act.status === 'synced_read'
                          ? t.chat.synced
                          : act.status === 'contact_not_found'
                          ? t.chat.contactNotFound
                          : t.chat.needsSync;
                      const statusCls =
                        act.status === 'sent_live' || act.status === 'synced_read'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                          : act.status === 'queued_handoff'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-400';
                      return (
                        <div
                          key={act.id}
                          className={`rounded-lg border ${theme.border} ${theme.bgSurface} p-3 space-y-2 text-xs`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Link2 className={`w-3.5 h-3.5 ${theme.accentText} shrink-0`} />
                              <span className="font-bold font-display">{act.appName}</span>
                              <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${statusCls}`}>
                                {statusLabel}
                              </span>
                            </div>
                          </div>
                          {act.actionType === 'send_message' && (
                            <div className={`rounded border ${theme.border} ${theme.bgSubtle} px-2.5 py-2 space-y-1`}>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                                <span>
                                  <span className={theme.textSecondary}>{t.chat.fromLabel}</span>{' '}
                                  <span className="font-semibold">{act.sender || 'guest'}</span>
                                </span>
                                <span>
                                  <span className={theme.textSecondary}>{t.chat.toLabel}</span>{' '}
                                  <span className="font-semibold">{act.recipient || 'Friend'}</span>
                                </span>
                              </div>
                              {act.payload && (
                                <div className="font-medium break-words">
                                  &ldquo;{act.payload}&rdquo;
                                </div>
                              )}
                            </div>
                          )}
                          <p className={theme.textSecondary}>{act.summary}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            {safeLaunch && (
                              <a
                                href={safeLaunch}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1`}
                              >
                                {t.chat.openApp(act.appName)}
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
                                {copiedAtafId === act.id ? t.common.copied : t.chat.copyText}
                              </button>
                            )}
                            {isSignedIn && (
                              <button
                                type="button"
                                onClick={onOpenConnectHub}
                                className={`px-2.5 py-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} text-xs font-medium inline-flex items-center gap-1`}
                              >
                                <Link2 className={`w-3 h-3 ${theme.accentText}`} />
                                {t.chat.atafConnect}
                              </button>
                            )}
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
                          className={`text-xs ${theme.accentText} hover:underline inline-flex items-center gap-1.5 truncate`}
                        >
                          <span className="font-mono text-[10px] opacity-75 shrink-0">[{i + 1}]</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] opacity-65 font-mono tabular-nums">
                      {msg.timestamp}
                    </span>
                    {msg.role === 'model' && msg.modelId && t.models[msg.modelId] && (
                      <span className="text-[11px] opacity-70 font-medium">
                        {t.models[msg.modelId].name}
                      </span>
                    )}
                    {settings.expressionLevel !== 'minimal' &&
                      msg.role === 'model' &&
                      msg.mood &&
                      msg.mood !== 'neutral' &&
                      (() => {
                        const moodMeta = getMoodMeta(msg.mood, language);
                        return moodMeta ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${moodMeta.colorClass}`}
                          >
                            <ExpressionFaceIcon mood={msg.mood} className="w-3.5 h-3.5" />
                            <span>{moodMeta.label}</span>
                          </span>
                        ) : null;
                      })()}
                  </div>
                  {msg.role === 'model' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleSpeak(msg)}
                        title={`${t.chat.listen} · ${activeVoiceProfile.label} (${activeVoiceProfile.voiceBadge})`}
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${
                          speakingMsgId === msg.id ? `${theme.accentText} border-amber-500/50` : theme.textSecondary
                        } hover:opacity-100 inline-flex items-center gap-1`}
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{speakingMsgId === msg.id ? t.chat.stopAudio : t.chat.listen}</span>
                        <span className="hidden sm:inline opacity-70 text-[10px]">
                          · {activeVoiceProfile.voiceBadge}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRememberMessage(msg)}
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${
                          rememberedIds[msg.id] ? 'text-amber-500 border-amber-500/40' : theme.textSecondary
                        } hover:opacity-100 inline-flex items-center gap-1`}
                      >
                        <Bookmark className="w-3 h-3" />
                        {rememberedIds[msg.id] ? t.chat.remembered : t.chat.remember}
                      </button>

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
                        {copiedMsgId === msg.id ? t.common.copied : t.common.copy}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadMarkdownAsPdf({
                            content: msg.text,
                          })
                        }
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1`}
                        title={t.chat.downloadPdf}
                      >
                        <FileDown className="w-3 h-3" />
                        PDF
                      </button>

                      <button
                        type="button"
                        onClick={() => handleFlagMessage(msg)}
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${
                          flaggedMsgIds[msg.id] ? 'text-red-400 border-red-500/40' : theme.textSecondary
                        } hover:opacity-100 inline-flex items-center gap-1`}
                        title={t.atomicPsd.flagActionBtn}
                      >
                        <Flag className="w-3 h-3" />
                        {flaggedMsgIds[msg.id] ? t.atomicPsd.badge : t.atomicPsd.flagActionBtn}
                      </button>

                      {idx === lastModelMsgIndex && !loading && (
                        <button
                          type="button"
                          onClick={() => void handleRegenerate()}
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1`}
                        >
                          <RefreshCw className="w-3 h-3" />
                          {t.common.retry}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {idx === lastModelMsgIndex && !loading && (
              <div className="flex flex-wrap items-center gap-2 pl-1">
                {(followUps
                  ? followUps.map((q) => ({ label: q, prompt: q, isSmart: true }))
                  : [
                      { label: t.chat.simpler, prompt: t.chat.simplerPrompt, isSmart: false },
                      { label: t.chat.goDeeper, prompt: t.chat.goDeeperPrompt, isSmart: false },
                      {
                        label: t.chat.makeTableCode,
                        prompt: t.chat.makeTableCodePrompt,
                        isSmart: false,
                      },
                    ]
                ).map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => void sendMessage(action.prompt)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 transition-opacity inline-flex items-center gap-1.5`}
                  >
                    {action.isSmart && <Lightbulb className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span>{action.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      messages,
      theme,
      language,
      openThoughtIds,
      openCouncilIds,
      copiedMsgId,
      copiedAtafId,
      speakingMsgId,
      rememberedIds,
      flaggedMsgIds,
      settings.expressionLevel,
      loading,
      lastModelMsgIndex,
      t,
      isSignedIn,
      handleOpenCanvas,
      onOpenConnectHub,
    ]
  );

  return (
    <div className={showCanvas ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch' : 'block'}>
      <div
        className={`${
          showCanvas ? 'lg:col-span-7' : 'w-full'
        } rounded-xl border ${theme.border} ${theme.bgSurface} flex flex-col min-h-[min(640px,calc(100vh-10rem))] h-[calc(100vh-10rem)] max-h-[1200px] min-w-0`}
      >
        {/* Chat Header: Title, Live Clock, Export & Saved Sessions */}
        <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'child' ? (
              <MascotAvatar theme={theme} sizeClass="w-10 h-10" mood={headerMood} />
            ) : (
              <VenexThunderboltLogo className="w-10 h-10" mood={headerMood} />
            )}
            <div className="min-w-0">
              <h2 className="text-base font-bold font-display truncate">{modeTitle}</h2>
              <p className={`text-xs truncate ${theme.textSecondary}`}>
                {mode === 'child'
                  ? t.chat.childSubtitle
                  : mode === 'work'
                  ? t.chat.workSubtitle
                  : t.chat.adultSubtitle}
                <span className="ml-1.5 font-semibold text-amber-500">
                  · {t.models[activeModel].name}
                </span>
                {hasCustomBehavior && (
                  <span className="ml-1.5 font-medium text-blue-500">
                    · {activePresetLabel}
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
            {settings.showChatClock && <LiveClock language={language} theme={theme} />}

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleExportMarkdown}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
              >
                <Download className="w-3.5 h-3.5" />
                {t.chat.exportChat}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowSavedDrawer((v) => !v);
                setShowMemoryDrawer(false);
              }}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${
                showSavedDrawer ? `${theme.accentBg} text-white border-transparent` : `${theme.bgSubtle} ${theme.textSecondary}`
              } hover:opacity-100 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
            >
              <History className="w-3.5 h-3.5" />
              {t.chat.savedBtn(sessions.length)}
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              {t.chat.newChat}
            </button>
          </div>
        </div>

        {/* Dedicated AI Controls Bar: Thinking 3-Mode, Focus Lens, Memory, Canvas, Web Search & Settings Forwarding */}
        <div className={`px-5 py-2.5 border-b ${theme.border} ${theme.bgSubtle} space-y-2`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => onOpenSettings('ai')}
                  title={t.chat.settingsForwardBtn}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                >
                  <Cpu className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  <span>
                    {t.chat.modelLabel}: {t.models[activeModel].name}
                  </span>
                </button>
              )}

              <span className={`text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1 ${theme.textSecondary}`}>
                <Lock className="w-3 h-3 opacity-75" />
                {t.chat.thinkingLabel}
              </span>
              <button
                type="button"
                disabled={!isSignedIn}
                onClick={() => {
                  if (isSignedIn) onOpenSettings('ai');
                }}
                title={isSignedIn ? t.chat.lockedInSettings : t.chat.lockedSignIn}
                className={`flex items-center gap-1 p-0.5 rounded-lg border ${theme.border} ${theme.bgSurface} ${
                  isSignedIn ? 'hover:opacity-95 cursor-pointer' : 'opacity-75 cursor-not-allowed'
                }`}
              >
                <span
                  className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 whitespace-nowrap ${
                    thinkMode === 'fast'
                      ? `${theme.accentBg} text-white`
                      : `${theme.textSecondary} opacity-65`
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  {t.chat.quick}
                </span>
                <span
                  className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 whitespace-nowrap ${
                    thinkMode === 'deep'
                      ? 'bg-indigo-600 text-white'
                      : `${theme.textSecondary} opacity-65`
                  }`}
                >
                  <Brain className="w-3.5 h-3.5" />
                  {t.chat.thinkLong}
                </span>
                <span
                  className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 whitespace-nowrap ${
                    thinkMode === 'council'
                      ? 'bg-emerald-600 text-white'
                      : `${theme.textSecondary} opacity-65`
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  {t.chat.council}
                </span>
                <Lock className={`w-3 h-3 mx-1.5 shrink-0 ${theme.textSecondary}`} />
              </button>

              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => onOpenSettings('ai')}
                  title={t.chat.settingsForwardBtn}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    hasCustomBehavior
                      ? `${theme.accentBg} text-white border-transparent`
                      : `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {hasCustomBehavior ? `${t.chat.actPrefix} ${activePresetLabel}` : t.chat.actAs}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowMemoryDrawer((v) => !v);
                  setShowSavedDrawer(false);
                }}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  showMemoryDrawer || memories.length > 0
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-500'
                    : `${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {t.chat.memoryBtn(memories.length)}
              </button>

              <button
                type="button"
                onClick={() => setShowCanvas((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  showCanvas
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
                }`}
              >
                <LayoutPanelLeft className="w-3.5 h-3.5" />
                {t.chat.canvasBtn}
              </button>

              <button
                type="button"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
                  setQuizInitialTopic(lastUser ? lastUser.text.slice(0, 80) : '');
                  setShowQuizModal(true);
                }}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  showQuizModal
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Quiz Deck
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !autoVoice;
                  setAutoVoice(next);
                  if (!next) stopSpeech();
                }}
                title={`Auto-read replies aloud in ${activeVoiceProfile.label} voice`}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  autoVoice
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
                }`}
              >
                <Headphones className="w-3.5 h-3.5" />
                {autoVoice ? 'Auto-Voice On' : 'Auto-Voice'}
              </button>

              <button
                type="button"
                onClick={() => setWebSearchEnabled((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  webSearchEnabled
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {webSearchEnabled ? t.chat.webSearchOn : t.chat.webSearchOff}
              </button>
            </div>

            {isSignedIn && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenSettings('display')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap`}
                >
                  <Palette className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  {t.nav.themes}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSettings('ai')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap`}
                >
                  <Settings className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  {t.nav.settings}
                </button>
              </div>
            )}
          </div>

          {/* Locked Focus Lens Display (Configured in Settings) & Guest Quota */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-[11px] font-semibold uppercase tracking-wide flex items-center gap-1 mr-1 ${theme.textSecondary}`}>
                <Compass className={`w-3 h-3 ${theme.accentText}`} />
                <Lock className="w-3 h-3 opacity-75" />
                {t.chat.focusLabel}
              </span>
              <button
                type="button"
                disabled={!isSignedIn}
                onClick={() => {
                  if (isSignedIn) onOpenSettings('ai');
                }}
                title={isSignedIn ? t.chat.lockedInSettings : t.chat.lockedSignIn}
                className={`flex flex-wrap items-center gap-1.5 ${
                  isSignedIn ? 'cursor-pointer hover:opacity-95' : 'opacity-75 cursor-not-allowed'
                }`}
              >
                {FOCUS_OPTIONS.map((fOpt) => (
                  <span
                    key={fOpt}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border inline-flex items-center gap-1 whitespace-nowrap ${
                      focus === fOpt
                        ? `${theme.accentBg} text-white border-transparent`
                        : `${theme.border} ${theme.bgSurface} ${theme.textSecondary} opacity-65`
                    }`}
                  >
                    {t.chat.focuses[fOpt]}
                    {focus === fOpt && <Lock className="w-2.5 h-2.5 opacity-90" />}
                  </span>
                ))}
              </button>
            </div>

            {!isSignedIn && (
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span
                  className={
                    guestQuota.remaining <= 5
                      ? 'text-red-500 font-semibold'
                      : theme.textSecondary
                  }
                >
                  Guest Daily Quota: {guestQuota.remaining}/{GUEST_DAILY_LIMIT} left
                </span>
                <span className={theme.textSecondary} aria-hidden="true">·</span>
                <span className={theme.textSecondary}>
                  {guestQuota.used}/{GUEST_DAILY_LIMIT} responses
                </span>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className={`font-sans text-xs font-semibold ${theme.accentText} hover:underline ml-1`}
                  >
                    Sign in
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Persistent Memory Bank Drawer */}
        {showMemoryDrawer && (
          <div className={`px-5 py-3.5 border-b ${theme.border} ${theme.bgSubtle} space-y-2.5 max-h-56 overflow-y-auto`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold font-display">{t.chat.memoryTitle}</h3>
                <p className={`text-[11px] ${theme.textSecondary}`}>{t.chat.memoryDesc}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {memories.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllMemories}
                    className="text-xs font-medium text-red-400 hover:underline"
                  >
                    {t.chat.memoryClearAll}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMemoryDrawer(false)}
                  className={`text-xs ${theme.textSecondary} hover:opacity-100`}
                >
                  {t.common.close}
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={220}
                value={memoryDraft}
                onChange={(e) => setMemoryDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && memoryDraft.trim()) {
                    e.preventDefault();
                    addMemoryFact(memoryDraft);
                    setMemoryDraft('');
                  }
                }}
                placeholder={t.chat.memoryPlaceholder}
                className={`flex-1 px-3 py-1.5 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
              />
              <button
                type="button"
                disabled={!memoryDraft.trim()}
                onClick={() => {
                  addMemoryFact(memoryDraft);
                  setMemoryDraft('');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50 ${theme.accentBg} text-white whitespace-nowrap`}
              >
                {t.chat.memoryAdd}
              </button>
            </div>

            {memories.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>{t.chat.memoryEmpty}</p>
            ) : (
              <div className="space-y-1.5">
                {memories.map((fact, idx) => (
                  <div
                    key={`${fact}-${idx}`}
                    className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSurface} text-xs`}
                  >
                    <span className="truncate">{fact}</span>
                    <button
                      type="button"
                      onClick={() => removeMemoryFact(idx)}
                      aria-label={t.common.remove}
                      className="text-red-400 hover:text-red-300 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Saved Chats Drawer */}
        {showSavedDrawer && (
          <div className={`px-5 py-3 border-b ${theme.border} ${theme.bgSubtle} space-y-2 max-h-48 overflow-y-auto`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${theme.textSecondary}`}>
                {t.chat.savedChatsHeader(cloudUid ? t.chat.savedCloudLocal : t.chat.savedLocalOnly)}
              </span>
              <button
                type="button"
                onClick={() => setShowSavedDrawer(false)}
                className={`text-xs ${theme.textSecondary} hover:opacity-100`}
              >
                {t.common.close}
              </button>
            </div>
            {sessions.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>{t.chat.savedEmpty}</p>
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
                        {t.chat.msgsCount(s.messages.length)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, s.id)}
                      aria-label={t.chat.deleteSavedChat}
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
            <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-4">
              {mode === 'child' ? (
                <MascotAvatar theme={theme} sizeClass="w-20 h-20" />
              ) : (
                <VenexThunderboltLogo className="w-14 h-14" />
              )}
              <div className="space-y-1.5">
                {onOpenPhaseHub && (
                  <button
                    type="button"
                    onClick={() => onOpenPhaseHub('updates')}
                    className={`text-xs font-mono font-semibold ${theme.accentText} hover:underline`}
                  >
                    {APP_RELEASE_LABEL}
                  </button>
                )}
                <h3 className="text-xl font-bold font-display">{t.chat.heyUser(userName)}</h3>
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
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {onOpenPhaseHub && (
                  <button
                    type="button"
                    onClick={() => onOpenPhaseHub('updates')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1.5`}
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${theme.accentText}`} />
                    <span>{APP_RELEASE_LABEL} Updates</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCanvas(true)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1.5`}
                >
                  <LayoutPanelLeft className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  <span>{t.chat.canvasBtn}</span>
                </button>
              </div>
            </div>
          ) : (
            renderedMessages
          )}
          {loading && (
            <div className="flex justify-start">
              <div className={`px-4 py-3 rounded-xl border ${theme.border} ${theme.bgSubtle} text-xs ${theme.textSecondary}`}>
                {researchStatus
                  ? researchStatus
                  : thinkMode === 'council'
                  ? t.chat.councilTitle
                  : thinkMode === 'deep'
                  ? t.chat.thinkingDeep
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
          {infoNotice && (
            <div className="p-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-xs">
              {infoNotice}
            </div>
          )}
          {!isSignedIn && guestQuota.remaining <= 0 && (
            <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 text-xs flex flex-wrap items-center justify-between gap-2 font-medium">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Guest Mode daily limit ({GUEST_DAILY_LIMIT}/{GUEST_DAILY_LIMIT} quotas &amp; responses) reached for today. Sign in to continue without daily limits.
                </span>
              </div>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className={`px-3 py-1 rounded-md text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white`}
                >
                  Sign In Now
                </button>
              )}
            </div>
          )}
          {aiRestSecs > 0 && (
            <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 text-xs flex items-center gap-2 font-medium">
              <Coffee className="w-4 h-4 shrink-0" />
              <span>{t.chat.aiBreakBanner(aiRestSecs)}</span>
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
          className={`p-4 sm:px-6 border-t ${theme.border} space-y-2 relative`}
        >
          {/* Slash Commands Popover */}
          {slashOptions.length > 0 && (
            <div
              className={`rounded-xl border ${theme.border} ${theme.bgSubtle} shadow-lg p-2 space-y-1`}
            >
              <div className="flex items-center justify-between px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">
                <span>{t.chat.slashCommandsTitle}</span>
                <span>{t.chat.slashHint}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {slashOptions.map((opt) => (
                  <button
                    key={opt.cmd}
                    type="button"
                    onClick={() => applySlashCommand(opt.cmd)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs ${theme.bgSubtle} hover:opacity-90`}
                  >
                    <span className={`font-mono font-bold ${theme.accentText}`}>{opt.cmd}</span>
                    <span className={`text-[11px] truncate ${theme.textSecondary}`}>{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(attachment || imageAttachment) && (
            <div className="flex flex-wrap items-center gap-2">
              {attachment && (
                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs`}>
                  <Paperclip className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="font-mono truncate max-w-[220px]">{attachment.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label={t.chat.removeFile}
                    className="text-red-400 hover:text-red-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {imageAttachment && (
                <div className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs`}>
                  <img
                    src={imageAttachment.dataUrl}
                    alt={imageAttachment.name}
                    className="w-7 h-7 rounded object-cover"
                  />
                  <span className="font-mono truncate max-w-[180px]">{imageAttachment.name}</span>
                  <button
                    type="button"
                    onClick={() => setImageAttachment(null)}
                    aria-label={t.chat.removeImage}
                    className="text-red-400 hover:text-red-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.txt,.md,.json,.ts,.tsx,.js,.jsx,.py,.sql,.csv,.html,.css,.log"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
              title={t.chat.attachTooltip}
              className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 disabled:opacity-50 shrink-0 transition-opacity`}
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleToggleVoice}
              title={listening ? t.chat.voiceListening : t.chat.voiceDictate}
              className={`p-2.5 rounded-lg border ${
                listening
                  ? 'border-red-500 bg-red-500/15 text-red-500'
                  : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
              } hover:opacity-100 disabled:opacity-50 shrink-0 transition-colors`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {input.trim().length > 2 && !loading && (
              <button
                type="button"
                disabled={enhancing}
                onClick={() => void handleEnhancePrompt()}
                title={t.chat.enhanceTooltip}
                className={`p-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.accentText} hover:opacity-100 disabled:opacity-50 shrink-0 transition-opacity`}
              >
                <Sparkles className="w-4 h-4" />
              </button>
            )}

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={(e) => void handlePaste(e)}
              onKeyDown={(e) => {
                if (e.key === 'Tab' && slashOptions.length > 0) {
                  e.preventDefault();
                  applySlashCommand(slashOptions[0].cmd);
                  return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (slashOptions.length > 0 && input.trim() === slashQuery) {
                    applySlashCommand(slashOptions[0].cmd);
                  } else {
                    void sendMessage(input);
                  }
                }
              }}
              placeholder={
                enhancing
                  ? t.chat.enhancing
                  : mode === 'child'
                  ? t.chat.childPlaceholder(theme.name)
                  : mode === 'work'
                  ? t.chat.workPlaceholder
                  : t.chat.adultPlaceholder
              }
              className={`flex-1 min-w-0 px-4 py-3 text-sm rounded-2xl border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none max-h-[200px] leading-relaxed`}
            />

            {loading ? (
              <button
                type="button"
                onClick={handleStop}
                className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                {t.common.stop}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !attachment && !imageAttachment}
                className={`px-4 py-2.5 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors`}
              >
                <Send className="w-4 h-4" />
                {t.chat.send}
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Split-Screen Live Canvas */}
      {showCanvas && (
        <div className="lg:col-span-5 min-h-[760px] h-[calc(100vh-14.5rem)] max-h-[1080px] min-w-0">
          <LiveCanvasPanel
            code={canvasCode}
            title={canvasTitle}
            theme={theme}
            language={language}
            onChangeCode={setCanvasCode}
            onClose={() => setShowCanvas(false)}
            onAskAiEdit={handleAskCanvasRefine}
            busy={loading}
          />
        </div>
      )}

      <StudyQuizModal
        isOpen={showQuizModal}
        onClose={() => setShowQuizModal(false)}
        initialTopic={quizInitialTopic}
        theme={theme}
        mode={mode}
        language={language}
        storageKey={storageKey}
      />
    </div>
  );
}
