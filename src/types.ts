export type AccountMode = 'child' | 'adult' | 'work';

export type AppLanguage =
  | 'en'
  | 'la'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it'
  | 'hi'
  | 'ja'
  | 'ko'
  | 'zh'
  | 'ar';

export type RoastSpice = 'kid-safe' | 'playful' | 'savage' | 'work-banter';

export type GameType =
  | 'blackjack'
  | 'tictactoe'
  | 'chess'
  | 'connect4'
  | 'battleship'
  | 'checkers'
  | 'uno'
  | 'duel21'
  | 'cricket'
  | 'rockpaperscissors';

export type GameLevel = 'easy' | 'medium' | 'hard';

export type GameResult = 'win' | 'loss' | 'draw';

export type AppSection = 'chat' | 'code' | 'roasts' | 'games' | 'work' | 'connect' | 'family' | 'themes' | 'admin';

export interface ThemeDefinition {
  id: string;
  name: string;
  category: 'child' | 'adult' | 'work';
  tagline: string;
  isDark: boolean;
  mascotImage?: string;
  svgKind?: 'spooder' | 'dinobyte' | 'astropup' | 'obsidian' | 'crimson' | 'cobalt' | 'executive';
  bgPage: string;
  bgSurface: string;
  bgSubtle: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accentBg: string;
  accentHover: string;
  accentText: string;
  accentRing: string;
  swatchPrimary: string;
  swatchSecondary: string;
}

export interface AccountSlot {
  slot: 1 | 2;
  displayName: string;
  email: string;
  birthDate: string;
  mode: AccountMode;
  themeId: string;
  graduatedToAdult: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  birthDate: string;
  accountMode: AccountMode;
  themeId: string;
  familyId: string;
  graduatedToAdult: boolean;
  linkedAccountName: string;
  linkedAccountEmail: string;
  linkedAccountBirthDate: string;
  linkedAccountMode: AccountMode;
  linkedAccountThemeId: string;
  activeSlot: 1 | 2;
  gamesWon: number;
  gamesPlayed: number;
  roastsGenerated: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyGroup {
  familyId: string;
  name: string;
  parentUid: string;
  parentName: string;
  inviteCode: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyMember {
  memberId: string;
  familyId: string;
  parentUid: string;
  childUid: string;
  displayName: string;
  birthDate: string;
  mode: 'child' | 'adult';
  themeId: string;
  forceChildMode: boolean;
  roastsAllowed: 'off' | 'kid-safe';
  dailyLimitMinutes: number;
  minutesUsedToday: number;
  allowTicTacToe: boolean;
  allowChess: boolean;
  allowConnectFour: boolean;
  workModeBlocked: boolean;
  graduatedAt18: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedRoast {
  id: string;
  ownerUid: string;
  target: string;
  spice: RoastSpice;
  text: string;
  createdAt?: unknown;
}

export interface GameMatch {
  id: string;
  ownerUid: string;
  gameType: GameType;
  level: GameLevel;
  result: GameResult;
  movesCount: number;
  createdAt?: unknown;
}

export interface ChatSource {
  title: string;
  uri: string;
}

export type AiMood =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'curious'
  | 'playful'
  | 'empathetic'
  | 'proud'
  | 'thinking';

export type AtafActionType = 'send_message' | 'check_rank' | 'check_stats' | 'open_link';

export type AtafActionStatus =
  | 'sent_live'
  | 'queued_handoff'
  | 'synced_read'
  | 'needs_sync'
  | 'contact_not_found';

export interface AtafActionRecord {
  id: string;
  appId: string;
  appName: string;
  actionType: AtafActionType;
  sender?: string;
  recipient: string;
  payload: string;
  status: AtafActionStatus;
  launchUrl: string;
  summary: string;
  createdAtMs: number;
}

export interface ConnectedAtafApp {
  id: string;
  ownerUid: string;
  name: string;
  url: string;
  category: 'chat' | 'game' | 'typing' | 'custom';
  description: string;
  userHandle: string;
  contacts: string[];
  statsText: string;
  bridgeUrl: string;
  connected: boolean;
  isBuiltIn?: boolean;
}

export type ChatFocus = 'general' | 'research' | 'code' | 'compare' | 'study';

export interface CouncilNote {
  role: string;
  keyPoint: string;
}

export type AmberfireModelId = 'amberx' | 'amberv' | 'firex' | 'firev' | 'workvx';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  modelId?: AmberfireModelId;
  sources?: ChatSource[];
  mood?: AiMood;
  atafActions?: AtafActionRecord[];
  thought?: string;
  councilNotes?: CouncilNote[];
  followUps?: string[];
  imageDataUrl?: string;
}

export type ThinkMode = 'fast' | 'deep' | 'council';

export type AiActStyle =
  | 'balanced'
  | 'concise'
  | 'expressive'
  | 'teacher'
  | 'creative'
  | 'analyst';

export type ExpressionLevel = 'auto' | 'expressive' | 'minimal';

export interface AiBehaviorConfig {
  style: AiActStyle;
  customInstruction: string;
}

export interface AppSettings {
  defaultModel: AmberfireModelId;
  defaultThinkMode: ThinkMode;
  defaultFocus: ChatFocus;
  behavior: AiBehaviorConfig;
  expressionLevel: ExpressionLevel;
  defaultWebSearch: boolean;
  showChatClock: boolean;
  gameSounds: boolean;
  completionDing: boolean;
  reduceMotion: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  mode: AccountMode;
  updatedAt: number;
  messages: ChatMessage[];
}

export type AtomicPsdSourceArea =
  | 'auth'
  | 'chat'
  | 'roast'
  | 'work'
  | 'connect'
  | 'family'
  | 'manual';

export type AtomicPsdSignalType =
  | 'weak_password'
  | 'unauthorized_access'
  | 'rate_burst'
  | 'unsafe_prompt'
  | 'suspicious_link'
  | 'child_safety'
  | 'user_flag';

export type AtomicPsdSeverity = 'low' | 'medium' | 'high';

export type AtomicPsdStatus =
  | 'pending_review'
  | 'reviewed_safe'
  | 'confirmed_issue'
  | 'dismissed';

export interface AtomicPsdReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  ageGroup?: string;
  sourceArea: AtomicPsdSourceArea;
  signalType: AtomicPsdSignalType;
  severity: AtomicPsdSeverity;
  summary: string;
  evidence: string;
  userQuery?: string;
  aiResponse?: string;
  status: AtomicPsdStatus;
  adminNote: string;
  reviewedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AdminChatTag = 'chat' | 'alert' | 'action';

export interface AdminChatMessage {
  id: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  tag: AdminChatTag;
  text: string;
  createdAtMs: number;
}

export interface SuspendedUserRecord {
  userKey: string;
  displayName: string;
  reason: string;
  status: 'suspended' | 'active';
  updatedByEmail: string;
  updatedAtMs: number;
  expiresAtMs: number | null;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  points: number;
  wins: number;
  losses: number;
  draws: number;
  played: number;
  currentStreak: number;
  bestStreak: number;
  favoriteGame: GameType;
  updatedAtMs: number;
}

export type AdminShiftFocusArea =
  | 'atomic_psd'
  | 'ai_telemetry'
  | 'leaderboard'
  | 'full_watch'
  | 'general';

export type AdminShiftStatus = 'scheduled' | 'active' | 'completed';

export interface AdminShiftRecord {
  id: string;
  adminUid: string;
  adminEmail: string;
  adminName: string;
  assignedEmail: string;
  focusArea: AdminShiftFocusArea;
  shiftDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status: AdminShiftStatus;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TelemetryHistoryEntry {
  atMs: number;
  route: string;
  ageGroup: string;
  userQuery: string;
  aiResponse: string;
  flagSummary?: string;
  bytesIn?: number;
  bytesOut?: number;
  durationMs?: number;
}

export interface ServerTelemetryUser {
  userKey: string;
  userName: string;
  ageGroup?: string;
  requestCount: number;
  rateRestHits: number;
  misuseFlags: number;
  lastRoute: string;
  lastSeenMs: number;
  lastFlagSummary: string;
  lastUserQuery?: string;
  lastAiResponse?: string;
  bytesIn?: number;
  bytesOut?: number;
  lastBytesIn?: number;
  lastBytesOut?: number;
  lastDurationMs?: number;
  recentHistory?: TelemetryHistoryEntry[];
  restUntilMs: number;
  suspended: boolean;
  suspendReason: string;
  isGuest?: boolean;
  dailyUsed?: number;
  dailyLimit?: number | null;
}
