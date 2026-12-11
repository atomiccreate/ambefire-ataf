import { AccountMode, ThemeDefinition } from './types';

export const THEMES: ThemeDefinition[] = [
  // --- KID MODE THEMES ---
  {
    id: 'ai-bunny',
    name: 'AI Bunny',
    category: 'child',
    tagline: 'Sky-blue robo-bunny & cozy cloud vibes',
    isDark: false,
    mascotImage: '/src/assets/images/mascot_ai_bunny_1796745785332.jpg',
    bgPage: 'bg-[#F2F8FF]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#E5F1FF]',
    border: 'border-[#BFDBFE]',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#475569]',
    accentBg: 'bg-[#0284C7]',
    accentHover: 'hover:bg-[#0369A1]',
    accentText: 'text-[#0284C7]',
    accentRing: 'focus-visible:ring-[#0284C7]',
    swatchPrimary: '#0284C7',
    swatchSecondary: '#FB7185',
  },
  {
    id: 'jim',
    name: 'Jim',
    category: 'child',
    tagline: 'Sunny adventure backpacker & upbeat energy',
    isDark: false,
    mascotImage: '/src/assets/images/mascot_jim_1796745787614.jpg',
    bgPage: 'bg-[#FFFBEB]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#FEF3C7]',
    border: 'border-[#FDE68A]',
    textPrimary: 'text-[#1E293B]',
    textSecondary: 'text-[#64748B]',
    accentBg: 'bg-[#0D9488]',
    accentHover: 'hover:bg-[#0F766E]',
    accentText: 'text-[#0D9488]',
    accentRing: 'focus-visible:ring-[#0D9488]',
    swatchPrimary: '#0D9488',
    swatchSecondary: '#F59E0B',
  },
  {
    id: 'spooder',
    name: 'Spooder',
    category: 'child',
    tagline: 'Comic red-and-blue web-slinger buddy',
    isDark: false,
    svgKind: 'spooder',
    bgPage: 'bg-[#F8FAFC]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#EFF6FF]',
    border: 'border-[#CBD5E1]',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#475569]',
    accentBg: 'bg-[#DC2626]',
    accentHover: 'hover:bg-[#B91C1C]',
    accentText: 'text-[#DC2626]',
    accentRing: 'focus-visible:ring-[#DC2626]',
    swatchPrimary: '#DC2626',
    swatchSecondary: '#2563EB',
  },
  {
    id: 'burrito-sanjitho',
    name: 'Burrito Sanjitho',
    category: 'child',
    tagline: 'Fiesta burrito & lightning ninja-coder duo',
    isDark: true,
    mascotImage: '/src/assets/images/mascot_burrito_sanjitho_1796852139086.jpg',
    bgPage: 'bg-[#0B1120]',
    bgSurface: 'bg-[#151F33]',
    bgSubtle: 'bg-[#1B2740]',
    border: 'border-[#2E3E5C]',
    textPrimary: 'text-[#F8FAFC]',
    textSecondary: 'text-[#94A3B8]',
    accentBg: 'bg-[#EA580C]',
    accentHover: 'hover:bg-[#C2410C]',
    accentText: 'text-[#34D399]',
    accentRing: 'focus-visible:ring-[#EA580C]',
    swatchPrimary: '#EA580C',
    swatchSecondary: '#10B981',
  },
  {
    id: 'atombot',
    name: 'AtomBot',
    category: 'child',
    tagline: 'Retro-science cobalt & crimson toy robot',
    isDark: false,
    mascotImage: '/src/assets/images/mascot_atombot_1796745787354.jpg',
    bgPage: 'bg-[#ECFEFF]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#CFFAFE]',
    border: 'border-[#A5F3FC]',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#475569]',
    accentBg: 'bg-[#2563EB]',
    accentHover: 'hover:bg-[#1D4ED8]',
    accentText: 'text-[#2563EB]',
    accentRing: 'focus-visible:ring-[#2563EB]',
    swatchPrimary: '#2563EB',
    swatchSecondary: '#EF4444',
  },
  {
    id: 'dinobyte',
    name: 'DinoByte',
    category: 'child',
    tagline: 'Pixel jungle dino & emerald arcade fun',
    isDark: false,
    svgKind: 'dinobyte',
    bgPage: 'bg-[#F0FDF4]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#DCFCE7]',
    border: 'border-[#BBF7D0]',
    textPrimary: 'text-[#052E16]',
    textSecondary: 'text-[#3F6212]',
    accentBg: 'bg-[#16A34A]',
    accentHover: 'hover:bg-[#15803D]',
    accentText: 'text-[#16A34A]',
    accentRing: 'focus-visible:ring-[#16A34A]',
    swatchPrimary: '#16A34A',
    swatchSecondary: '#F59E0B',
  },
  {
    id: 'astropup',
    name: 'AstroPup',
    category: 'child',
    tagline: 'Starlight space puppy & comet gold',
    isDark: true,
    svgKind: 'astropup',
    bgPage: 'bg-[#111827]',
    bgSurface: 'bg-[#1F2937]',
    bgSubtle: 'bg-[#172030]',
    border: 'border-[#374151]',
    textPrimary: 'text-[#F9FAFB]',
    textSecondary: 'text-[#9CA3AF]',
    accentBg: 'bg-[#2563EB]',
    accentHover: 'hover:bg-[#1D4ED8]',
    accentText: 'text-[#60A5FA]',
    accentRing: 'focus-visible:ring-[#2563EB]',
    swatchPrimary: '#2563EB',
    swatchSecondary: '#FBBF24',
  },

  // --- ADULT MODE THEMES (18+ ONLY) ---
  {
    id: 'obsidian-volt',
    name: 'Obsidian Volt',
    category: 'adult',
    tagline: 'Signature VEXEL dark slate with red & blue precision',
    isDark: true,
    svgKind: 'obsidian',
    bgPage: 'bg-[#090E1A]',
    bgSurface: 'bg-[#111827]',
    bgSubtle: 'bg-[#172033]',
    border: 'border-[#1F2937]',
    textPrimary: 'text-[#F8FAFC]',
    textSecondary: 'text-[#94A3B8]',
    accentBg: 'bg-[#2563EB]',
    accentHover: 'hover:bg-[#1D4ED8]',
    accentText: 'text-[#60A5FA]',
    accentRing: 'focus-visible:ring-[#2563EB]',
    swatchPrimary: '#DC2626',
    swatchSecondary: '#2563EB',
  },
  {
    id: 'crimson-steel',
    name: 'Crimson Steel',
    category: 'adult',
    tagline: 'Charcoal titanium with sharp scarlet focus',
    isDark: true,
    svgKind: 'crimson',
    bgPage: 'bg-[#121215]',
    bgSurface: 'bg-[#1B1B20]',
    bgSubtle: 'bg-[#23232A]',
    border: 'border-[#2E2E38]',
    textPrimary: 'text-[#F4F4F5]',
    textSecondary: 'text-[#A1A1AA]',
    accentBg: 'bg-[#DC2626]',
    accentHover: 'hover:bg-[#B91C1C]',
    accentText: 'text-[#F87171]',
    accentRing: 'focus-visible:ring-[#DC2626]',
    swatchPrimary: '#DC2626',
    swatchSecondary: '#52525B',
  },
  {
    id: 'cobalt-editorial',
    name: 'Cobalt Editorial',
    category: 'adult',
    tagline: 'Daylight architectural paper & deep ink contrast',
    isDark: false,
    svgKind: 'cobalt',
    bgPage: 'bg-[#F8FAFC]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#F1F5F9]',
    border: 'border-[#E2E8F0]',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#475569]',
    accentBg: 'bg-[#0F172A]',
    accentHover: 'hover:bg-[#1E293B]',
    accentText: 'text-[#1D4ED8]',
    accentRing: 'focus-visible:ring-[#1D4ED8]',
    swatchPrimary: '#0F172A',
    swatchSecondary: '#1D4ED8',
  },

  // --- WORK MODE THEME ---
  {
    id: 'executive-slate',
    name: 'Executive Slate',
    category: 'work',
    tagline: 'High-signal daylight workspace for deep focus',
    isDark: false,
    svgKind: 'executive',
    bgPage: 'bg-[#F4F6F9]',
    bgSurface: 'bg-white',
    bgSubtle: 'bg-[#EEF2F6]',
    border: 'border-[#CBD5E1]',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#475569]',
    accentBg: 'bg-[#1D4ED8]',
    accentHover: 'hover:bg-[#1E40AF]',
    accentText: 'text-[#1D4ED8]',
    accentRing: 'focus-visible:ring-[#1D4ED8]',
    swatchPrimary: '#1D4ED8',
    swatchSecondary: '#0F172A',
  },
];

export const KID_THEMES = THEMES.filter((t) => t.category === 'child');
export const ADULT_THEMES = THEMES.filter((t) => t.category === 'adult');
export const WORK_THEMES = THEMES.filter((t) => t.category === 'work');

export function getThemeById(id: string): ThemeDefinition {
  const normalizedId = id === 'burrito' || id === 'sanjitho' ? 'burrito-sanjitho' : id;
  return (
    THEMES.find((t) => t.id === normalizedId) ??
    THEMES.find((t) => t.id === 'obsidian-volt') ??
    THEMES[0]
  );
}

export function getDefaultThemeForMode(mode: AccountMode): string {
  if (mode === 'child') return 'ai-bunny';
  if (mode === 'work') return 'executive-slate';
  return 'obsidian-volt';
}

export function calculateAge(birthDate: string, referenceDate: Date = new Date()): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return 18;
  const [y, m, d] = birthDate.split('-').map(Number);
  let age = referenceDate.getFullYear() - y;
  const monthDiff = referenceDate.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < d)) {
    age--;
  }
  return Math.max(0, age);
}

export function getDefaultBirthDateForAge(age: number): string {
  const now = new Date();
  const y = now.getFullYear() - age;
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
