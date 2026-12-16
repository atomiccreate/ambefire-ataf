import { AccountMode, ThemeDefinition } from './types';
import aiBunnyMascot from './assets/images/mascot_ai_bunny_1796745785332.jpg';
import jimMascot from './assets/images/mascot_jim_1796745787614.jpg';
import burritoSanjithoMascot from './assets/images/mascot_burrito_sanjitho_1796852139086.jpg';
import atomBotMascot from './assets/images/mascot_atombot_1796745787354.jpg';

export const THEMES: ThemeDefinition[] = [
  // --- KID MODE THEMES ---
  {
    id: 'ai-bunny',
    name: 'AI Bunny',
    category: 'child',
    tagline: 'Sky-blue robo-bunny & cozy cloud vibes',
    isDark: false,
    mascotImage: aiBunnyMascot,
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
    mascotImage: jimMascot,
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
    mascotImage: burritoSanjithoMascot,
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
    mascotImage: atomBotMascot,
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
    id: 'amberfire',
    name: 'Amberfire',
    category: 'adult',
    tagline: 'Volcanic obsidian illuminated by molten amber & blazing hearth fire',
    isDark: true,
    svgKind: 'obsidian',
    bgPage: 'bg-[#090503]',
    bgSurface: 'bg-[#150E0A]/95',
    bgSubtle: 'bg-[#22160F]',
    border: 'border-[#4D2D1A]',
    textPrimary: 'text-[#FFF7ED]',
    textSecondary: 'text-[#E3BE9B]',
    accentBg: 'bg-gradient-to-r from-[#DC2626] via-[#EA580C] to-[#F59E0B]',
    accentHover: 'hover:brightness-110',
    accentText: 'text-[#FBBF24]',
    accentRing: 'focus-visible:ring-[#F59E0B]',
    swatchPrimary: '#F97316',
    swatchSecondary: '#FBBF24',
  },
  {
    id: 'crimson-steel',
    name: 'Ember Steel',
    category: 'adult',
    tagline: 'Smoked forge steel lit by roaring scarlet flame & hot copper embers',
    isDark: true,
    svgKind: 'crimson',
    bgPage: 'bg-[#0F0707]',
    bgSurface: 'bg-[#1B0F0F]/95',
    bgSubtle: 'bg-[#291616]',
    border: 'border-[#542525]',
    textPrimary: 'text-[#FFF5F5]',
    textSecondary: 'text-[#E0B1B1]',
    accentBg: 'bg-gradient-to-r from-[#B91C1C] via-[#EF4444] to-[#F97316]',
    accentHover: 'hover:brightness-110',
    accentText: 'text-[#FB923C]',
    accentRing: 'focus-visible:ring-[#EF4444]',
    swatchPrimary: '#EF4444',
    swatchSecondary: '#FB923C',
  },
  {
    id: 'amber-parchment',
    name: 'Amber Parchment',
    category: 'adult',
    tagline: 'Sunlit ivory parchment bathed in golden hearth fire & roasted amber',
    isDark: false,
    svgKind: 'cobalt',
    bgPage: 'bg-[#FFF9F0]',
    bgSurface: 'bg-white/95',
    bgSubtle: 'bg-[#FEF0DC]',
    border: 'border-[#F2CE9D]',
    textPrimary: 'text-[#1D1209]',
    textSecondary: 'text-[#7C522B]',
    accentBg: 'bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#EA580C]',
    accentHover: 'hover:brightness-110',
    accentText: 'text-[#C2410C]',
    accentRing: 'focus-visible:ring-[#F59E0B]',
    swatchPrimary: '#F59E0B',
    swatchSecondary: '#EA580C',
  },

  // --- WORK MODE THEME ---
  {
    id: 'executive-slate',
    name: 'Executive Hearth',
    category: 'work',
    tagline: 'Warm daylight studio stone lit by crisp hearth embers for deep focus',
    isDark: false,
    svgKind: 'executive',
    bgPage: 'bg-[#FAF6EF]',
    bgSurface: 'bg-white/95',
    bgSubtle: 'bg-[#F4ECE0]',
    border: 'border-[#E2D1BC]',
    textPrimary: 'text-[#18120D]',
    textSecondary: 'text-[#614D3C]',
    accentBg: 'bg-gradient-to-r from-[#9A3412] via-[#C2410C] to-[#EA580C]',
    accentHover: 'hover:brightness-110',
    accentText: 'text-[#C2410C]',
    accentRing: 'focus-visible:ring-[#EA580C]',
    swatchPrimary: '#EA580C',
    swatchSecondary: '#F59E0B',
  },
];

export const KID_THEMES = THEMES.filter((t) => t.category === 'child');
export const ADULT_THEMES = THEMES.filter((t) => t.category === 'adult');
export const WORK_THEMES = THEMES.filter((t) => t.category === 'work');

export function getThemeById(id: string): ThemeDefinition {
  const normalizedId =
    id === 'burrito' || id === 'sanjitho'
      ? 'burrito-sanjitho'
      : id === 'obsidian-volt'
      ? 'amberfire'
      : id === 'cobalt-editorial'
      ? 'amber-parchment'
      : id;
  return (
    THEMES.find((t) => t.id === normalizedId) ??
    THEMES.find((t) => t.id === 'amberfire') ??
    THEMES[0]
  );
}

export function getDefaultThemeForMode(mode: AccountMode): string {
  if (mode === 'child') return 'ai-bunny';
  if (mode === 'work') return 'executive-slate';
  return 'amberfire';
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
