import { AiActStyle, AmberfireModelId, AppSettings, ChatFocus, ExpressionLevel } from './types';

export const SETTINGS_STORAGE_PREFIX = 'vexel_ai_settings_v1_';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultModel: 'amberx',
  defaultThinkMode: 'fast',
  defaultFocus: 'general',
  behavior: {
    style: 'balanced',
    customInstruction: '',
  },
  expressionLevel: 'auto',
  defaultWebSearch: true,
  showChatClock: true,
  gameSounds: true,
  completionDing: true,
  reduceMotion: false,
};

const VALID_MODELS = new Set<AmberfireModelId>([
  'amberx',
  'amberv',
  'firex',
  'firev',
  'workvx',
]);

const VALID_STYLES = new Set<AiActStyle>([
  'balanced',
  'concise',
  'expressive',
  'teacher',
  'creative',
  'analyst',
]);

const VALID_EXPRESSIONS = new Set<ExpressionLevel>(['auto', 'expressive', 'minimal']);

const VALID_FOCUSES = new Set<ChatFocus>(['general', 'research', 'compare', 'code', 'study']);

export function loadAppSettings(storageKey: string): AppSettings {
  try {
    const raw = localStorage.getItem(`${SETTINGS_STORAGE_PREFIX}${storageKey}`);
    if (!raw) {
      // Also pick up existing behavior/think preferences if user set them earlier
      const legacyThink = localStorage.getItem(`vexel_ai_think_v1_${storageKey}`);
      const legacyBehaviorRaw = localStorage.getItem(`vexel_ai_behavior_v1_${storageKey}`);
      let legacyBehavior = DEFAULT_APP_SETTINGS.behavior;
      if (legacyBehaviorRaw) {
        try {
          const parsedB = JSON.parse(legacyBehaviorRaw) as {
            style?: AiActStyle;
            customInstruction?: string;
          };
          legacyBehavior = {
            style: parsedB.style && VALID_STYLES.has(parsedB.style) ? parsedB.style : 'balanced',
            customInstruction:
              typeof parsedB.customInstruction === 'string'
                ? parsedB.customInstruction.slice(0, 400)
                : '',
          };
        } catch {
          // ignore
        }
      }
      return {
        ...DEFAULT_APP_SETTINGS,
        defaultThinkMode:
          legacyThink === 'deep' || legacyThink === 'council' ? legacyThink : 'fast',
        behavior: legacyBehavior,
      };
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      defaultModel:
        parsed.defaultModel && VALID_MODELS.has(parsed.defaultModel)
          ? parsed.defaultModel
          : 'amberx',
      defaultThinkMode:
        parsed.defaultThinkMode === 'deep' || parsed.defaultThinkMode === 'council'
          ? parsed.defaultThinkMode
          : 'fast',
      defaultFocus:
        parsed.defaultFocus && VALID_FOCUSES.has(parsed.defaultFocus)
          ? parsed.defaultFocus
          : 'general',
      behavior: {
        style:
          parsed.behavior?.style && VALID_STYLES.has(parsed.behavior.style)
            ? parsed.behavior.style
            : 'balanced',
        customInstruction:
          typeof parsed.behavior?.customInstruction === 'string'
            ? parsed.behavior.customInstruction.slice(0, 400)
            : '',
      },
      expressionLevel:
        parsed.expressionLevel && VALID_EXPRESSIONS.has(parsed.expressionLevel)
          ? parsed.expressionLevel
          : 'auto',
      defaultWebSearch:
        typeof parsed.defaultWebSearch === 'boolean' ? parsed.defaultWebSearch : true,
      showChatClock: typeof parsed.showChatClock === 'boolean' ? parsed.showChatClock : true,
      gameSounds: typeof parsed.gameSounds === 'boolean' ? parsed.gameSounds : true,
      completionDing: typeof parsed.completionDing === 'boolean' ? parsed.completionDing : true,
      reduceMotion: typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : false,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(storageKey: string, settings: AppSettings): void {
  try {
    localStorage.setItem(`${SETTINGS_STORAGE_PREFIX}${storageKey}`, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}
