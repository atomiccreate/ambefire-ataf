import type { AccountMode } from './types.ts';

export type GeminiPrebuiltVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface ThemeVoiceProfile {
  themeId: string;
  label: string;
  voiceBadge: string;
  geminiVoice: GeminiPrebuiltVoice;
  stylePrompt: string;
  fallbackPitch: number;
  fallbackRate: number;
  preferGender: 'female' | 'male' | 'neutral';
  voiceIndexHint: number;
}

export const THEME_VOICE_PROFILES: Record<string, ThemeVoiceProfile> = {
  // --- KIDS MODE THEMES ---
  'ai-bunny': {
    themeId: 'ai-bunny',
    label: 'AI Bunny',
    voiceBadge: 'Bubbly Sky Bunny',
    geminiVoice: 'Zephyr',
    stylePrompt:
      'Sweet, bubbly, cheerful sky-cloud robo-bunny character voice with bright childlike wonder, crisp playful giggles in tone, and upbeat gentle warmth',
    fallbackPitch: 1.32,
    fallbackRate: 1.06,
    preferGender: 'female',
    voiceIndexHint: 0,
  },
  jim: {
    themeId: 'jim',
    label: 'Jim',
    voiceBadge: 'Sunny Explorer',
    geminiVoice: 'Puck',
    stylePrompt:
      'Enthusiastic, sunny young backpacker explorer boy voice full of outdoor curiosity, eager adventure pep, and friendly campfire energy',
    fallbackPitch: 1.14,
    fallbackRate: 1.08,
    preferGender: 'male',
    voiceIndexHint: 1,
  },
  spooder: {
    themeId: 'spooder',
    label: 'Spooder',
    voiceBadge: 'Witty Web Hero',
    geminiVoice: 'Puck',
    stylePrompt:
      'Quick-witted, fast-talking friendly comic-book teen hero voice—agile, playful, expressive, and full of energetic quips',
    fallbackPitch: 1.2,
    fallbackRate: 1.15,
    preferGender: 'male',
    voiceIndexHint: 2,
  },
  'burrito-sanjitho': {
    themeId: 'burrito-sanjitho',
    label: 'Burrito Sanjitho',
    voiceBadge: 'Turbo Ninja Coder',
    geminiVoice: 'Puck',
    stylePrompt:
      'High-energy, super pumped-up, fast-talking anime ninja-coder hero voice bursting with electric excitement, punchy dynamic emphasis, lively rising inflections, and unstoppable upbeat pep',
    fallbackPitch: 1.22,
    fallbackRate: 1.24,
    preferGender: 'male',
    voiceIndexHint: 3,
  },
  atombot: {
    themeId: 'atombot',
    label: 'AtomBot',
    voiceBadge: 'Retro Toy Robot',
    geminiVoice: 'Charon',
    stylePrompt:
      'Playful retro-science toy robot voice with rhythmic, staccato precision, upbeat electronic curiosity, and cheerful clockwork charm',
    fallbackPitch: 0.9,
    fallbackRate: 1.01,
    preferGender: 'neutral',
    voiceIndexHint: 4,
  },
  dinobyte: {
    themeId: 'dinobyte',
    label: 'DinoByte',
    voiceBadge: 'Arcade Dino Buddy',
    geminiVoice: 'Fenrir',
    stylePrompt:
      'Big-hearted, bouncy pixel jungle dinosaur buddy voice—warm, boisterous, goofy, and roaring with playful excitement',
    fallbackPitch: 0.84,
    fallbackRate: 1.03,
    preferGender: 'male',
    voiceIndexHint: 5,
  },
  astropup: {
    themeId: 'astropup',
    label: 'AstroPup',
    voiceBadge: 'Starlight Space Pup',
    geminiVoice: 'Zephyr',
    stylePrompt:
      'Curious, starry-eyed space puppy explorer voice—light, dreamy, bouncy, and filled with cosmic awe and puppy-like enthusiasm',
    fallbackPitch: 1.38,
    fallbackRate: 1.07,
    preferGender: 'female',
    voiceIndexHint: 6,
  },

  // --- ADULT MODE THEMES ---
  amberfire: {
    themeId: 'amberfire',
    label: 'Amberfire',
    voiceBadge: 'Volcanic Hearth',
    geminiVoice: 'Fenrir',
    stylePrompt:
      'Rich, resonant, charismatic obsidian hearth narrator—warm, confident, grounded, and commanding with calm volcanic authority',
    fallbackPitch: 0.88,
    fallbackRate: 0.98,
    preferGender: 'male',
    voiceIndexHint: 0,
  },
  'crimson-steel': {
    themeId: 'crimson-steel',
    label: 'Ember Steel',
    voiceBadge: 'Forged Crimson',
    geminiVoice: 'Charon',
    stylePrompt:
      'Deep, crisp, intense forged-steel voice—sharp, bold, unflinching, and dramatic with metallic studio gravitas',
    fallbackPitch: 0.8,
    fallbackRate: 0.95,
    preferGender: 'male',
    voiceIndexHint: 1,
  },
  'amber-parchment': {
    themeId: 'amber-parchment',
    label: 'Amber Parchment',
    voiceBadge: 'Sunlit Scholar',
    geminiVoice: 'Kore',
    stylePrompt:
      'Poised, warm sunlit editorial storyteller—luminous, articulate, calm, thoughtful, and inviting',
    fallbackPitch: 1.06,
    fallbackRate: 1.0,
    preferGender: 'female',
    voiceIndexHint: 2,
  },

  // --- WORK MODE THEME ---
  'executive-slate': {
    themeId: 'executive-slate',
    label: 'Executive Hearth',
    voiceBadge: 'Studio Strategist',
    geminiVoice: 'Kore',
    stylePrompt:
      'Crisp, composed executive strategist voice—clear, focused, measured studio clarity built for deep work',
    fallbackPitch: 0.98,
    fallbackRate: 1.03,
    preferGender: 'neutral',
    voiceIndexHint: 3,
  },
};

export function normalizeVoiceThemeId(themeId: string | undefined, mode: AccountMode = 'adult'): string {
  const raw = (themeId || '').trim().toLowerCase();
  if (raw === 'burrito' || raw === 'sanjitho') return 'burrito-sanjitho';
  if (raw === 'obsidian-volt') return 'amberfire';
  if (raw === 'cobalt-editorial') return 'amber-parchment';
  if (raw && THEME_VOICE_PROFILES[raw]) return raw;
  if (mode === 'child') return 'ai-bunny';
  if (mode === 'work') return 'executive-slate';
  return 'amberfire';
}

export function getThemeVoiceProfile(
  themeId: string | undefined,
  mode: AccountMode = 'adult'
): ThemeVoiceProfile {
  const normalized = normalizeVoiceThemeId(themeId, mode);
  return THEME_VOICE_PROFILES[normalized] ?? THEME_VOICE_PROFILES.amberfire;
}

export function pickBrowserVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  locale: string,
  profile: ThemeVoiceProfile
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const normalizedLocale = (locale || 'en-US').toLowerCase();
  const langPrefix = normalizedLocale.split('-')[0];

  // Strictly match ONLY voices in the currently selected language (never pick unrelated languages)
  const exactLocaleMatches = voices.filter(
    (v) => v.lang.toLowerCase() === normalizedLocale
  );
  const sameLangMatches = voices.filter((v) => {
    const vLang = v.lang.toLowerCase();
    return vLang === langPrefix || vLang.startsWith(`${langPrefix}-`);
  });

  const pool =
    exactLocaleMatches.length > 0
      ? exactLocaleMatches
      : sameLangMatches;

  if (pool.length === 0) {
    return null;
  }

  const femaleHints = /female|samantha|victoria|karen|zira|aria|jenny|sonia|sara|emma|clara|fiona|tessa|alloy|nova|shimmer|natural/i;
  const maleHints = /male|daniel|david|alex|mark|guy|george|ryan|arthur|thomas|oliver|fred|aaron|onyx|echo/i;
  const neutralHints = /google|robot|espeak|fred|zarvox|trinoids|compact/i;

  const preferred = pool.filter((v) => {
    const label = `${v.name} ${v.voiceURI}`;
    if (profile.preferGender === 'female') return femaleHints.test(label) && !maleHints.test(label);
    if (profile.preferGender === 'male') return maleHints.test(label) && !femaleHints.test(label);
    return neutralHints.test(label);
  });

  const targetPool = preferred.length > 0 ? preferred : pool;
  return targetPool[profile.voiceIndexHint % targetPool.length] ?? targetPool[0] ?? null;
}
