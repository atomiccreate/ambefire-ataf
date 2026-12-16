import React from 'react';
import { AiMood, AppLanguage, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

export function getMoodMeta(
  mood?: AiMood,
  language: AppLanguage = 'en'
): { label: string; colorClass: string } | null {
  const moods = getTranslations(language).moods;
  switch (mood) {
    case 'happy':
      return { label: moods.happy, colorClass: 'text-emerald-500' };
    case 'excited':
      return { label: moods.excited, colorClass: 'text-amber-500' };
    case 'curious':
      return { label: moods.curious, colorClass: 'text-sky-500' };
    case 'playful':
      return { label: moods.playful, colorClass: 'text-fuchsia-500' };
    case 'empathetic':
      return { label: moods.empathetic, colorClass: 'text-rose-400' };
    case 'proud':
      return { label: moods.proud, colorClass: 'text-blue-500' };
    case 'thinking':
      return { label: moods.thinking, colorClass: 'text-indigo-400' };
    default:
      return null;
  }
}

function getExprAnimClass(mood?: AiMood): string {
  if (!mood || mood === 'neutral') return '';
  return `venex-expr-${mood}`;
}

export function ExpressionFaceIcon({
  mood,
  className = 'w-4 h-4',
}: {
  mood: AiMood;
  className?: string;
}) {
  if (mood === 'neutral') return null;

  const palette: Record<Exclude<AiMood, 'neutral'>, { bg: string; stroke: string }> = {
    happy: { bg: '#10B981', stroke: '#FFFFFF' },
    excited: { bg: '#F59E0B', stroke: '#0F172A' },
    curious: { bg: '#0EA5E9', stroke: '#FFFFFF' },
    playful: { bg: '#D946EF', stroke: '#FFFFFF' },
    empathetic: { bg: '#F43F5E', stroke: '#FFFFFF' },
    proud: { bg: '#2563EB', stroke: '#FFFFFF' },
    thinking: { bg: '#4F46E5', stroke: '#FFFFFF' },
  };

  const colors = palette[mood];

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-label={`Expression: ${mood}`}
    >
      <circle cx="12" cy="12" r="11" fill={colors.bg} />
      {mood === 'happy' && (
        <>
          <path d="M7.5 10 Q9 8 10.5 10" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M13.5 10 Q15 8 16.5 10" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 14 Q12 17.5 16 14" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {mood === 'excited' && (
        <>
          <circle cx="8.8" cy="9.5" r="1.5" fill={colors.stroke} />
          <circle cx="15.2" cy="9.5" r="1.5" fill={colors.stroke} />
          <path d="M7.5 13.5 Q12 18.5 16.5 13.5 Z" fill={colors.stroke} />
        </>
      )}
      {mood === 'playful' && (
        <>
          <circle cx="8.8" cy="10" r="1.4" fill={colors.stroke} />
          <path d="M13.5 10 Q15 8.5 16.5 10" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 14 Q12.5 17 16 13" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {mood === 'curious' && (
        <>
          <path d="M7.5 7.5 L10.5 7" stroke={colors.stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M13.5 6.8 Q15 6 16.5 7.2" stroke={colors.stroke} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="9" cy="10.2" r="1.2" fill={colors.stroke} />
          <circle cx="15" cy="10" r="1.5" fill={colors.stroke} />
          <circle cx="12.5" cy="15" r="1.4" stroke={colors.stroke} strokeWidth="1.8" />
        </>
      )}
      {mood === 'empathetic' && (
        <>
          <path d="M7.5 9.5 L10 10.5" stroke={colors.stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16.5 9.5 L14 10.5" stroke={colors.stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8.5 14.5 Q12 16.2 15.5 14.5" stroke={colors.stroke} strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
      {mood === 'proud' && (
        <>
          <path d="M7.5 9.8 L10.5 9.8" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M13.5 9.8 L16.5 9.8" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 14 Q12 17 16 13.5" stroke={colors.stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {mood === 'thinking' && (
        <>
          <circle cx="8.8" cy="9.5" r="1.2" fill={colors.stroke} />
          <circle cx="15.2" cy="9.5" r="1.2" fill={colors.stroke} />
          <path d="M9 15 Q12 14 15 15" stroke={colors.stroke} strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function VenexThunderboltLogo({
  className = 'w-8 h-8',
  mood = 'neutral',
}: {
  className?: string;
  mood?: AiMood;
}) {
  const animClass = getExprAnimClass(mood);
  return (
    <div className={`relative inline-flex shrink-0 ${animClass}`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="Amberfire Logo"
      >
        <defs>
          <radialGradient id="afLogoEmberBg" cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#3B1508" />
            <stop offset="55%" stopColor="#1B0A05" />
            <stop offset="100%" stopColor="#0C0503" />
          </radialGradient>
          <radialGradient id="afLogoHalo" cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.46" />
            <stop offset="60%" stopColor="#DC2626" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="afLogoBolt" x1="18" y1="6" x2="32" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="45%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#afLogoEmberBg)" />
        <rect x="1.5" y="1.5" width="45" height="45" rx="10.5" stroke="#9A3412" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="18" fill="url(#afLogoHalo)" />
        {/* Blazing outer fire lightning silhouette */}
        <path
          d="M27.8 6 L13.2 25.8 H23.2 L19.5 42 L35.2 21.4 H24.8 Z"
          fill="url(#afLogoBolt)"
          stroke="#7C2D12"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Molten amber inner flame */}
        <path
          d="M26.1 10.8 L16.8 24 H24 L21.4 35.6 L31.5 22.8 H23.6 Z"
          fill="#FDBA74"
          fillOpacity="0.72"
        />
        {/* White-gold incandescent core */}
        <path
          d="M25.2 13.8 L19.5 22.6 H24.2 L22.4 30.4 L28.4 23.1 H23.4 Z"
          fill="#FEF9C3"
          fillOpacity="0.92"
        />
      </svg>
      {mood !== 'neutral' && (
        <span className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-[#140D0A]">
          <ExpressionFaceIcon mood={mood} className="w-4 h-4" />
        </span>
      )}
    </div>
  );
}

export const AmberfireLogo = VenexThunderboltLogo;

export function AtafBrandMark({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const textClass = size === 'md' ? 'text-base tracking-tight' : 'text-xs tracking-tight';
  return (
    <span
      className={`inline-flex items-center font-display font-extrabold ${textClass}`}
      aria-label="ATAF — Atomic Tech and Film"
      title="ATAF (Atomic Tech and Film)"
    >
      <span className="text-[#EF4444]">A</span>
      <span className="text-[#3B82F6]">T</span>
      <span className="text-[#EF4444]">A</span>
      <span className="text-[#3B82F6]">F</span>
    </span>
  );
}

export function AtafChannelLogo({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <img
      src="/acaf-atomic-favicon.jpg"
      alt="ATAF @ACAFAtomic1 YouTube channel logo"
      referrerPolicy="no-referrer"
      className={`${className} rounded-md object-cover border border-black/15 dark:border-white/15 shrink-0`}
    />
  );
}

export function MascotAvatar({
  theme,
  sizeClass = 'w-12 h-12',
  mood = 'neutral',
}: {
  theme: ThemeDefinition;
  sizeClass?: string;
  mood?: AiMood;
}) {
  const animClass = getExprAnimClass(mood);

  if (theme.mascotImage) {
    return (
      <div className={`relative ${sizeClass} shrink-0 ${animClass}`}>
        <div className="w-full h-full rounded-xl overflow-hidden border border-black/10 bg-slate-200">
          <img
            src={theme.mascotImage}
            alt={`${theme.name} mascot`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        {mood !== 'neutral' && (
          <span className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-white dark:ring-slate-900">
            <ExpressionFaceIcon mood={mood} className="w-4 h-4" />
          </span>
        )}
      </div>
    );
  }

  if (theme.svgKind === 'spooder') {
    return (
      <div className={`${sizeClass} rounded-xl overflow-hidden shrink-0 bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center ${animClass}`}>
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect width="64" height="64" fill="#1D4ED8" />
          <path d="M12 18 L24 28 M52 18 L40 28 M10 34 L22 34 M54 34 L42 34 M14 48 L24 40 M50 48 L40 40" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="32" cy="34" r="14" fill="#DC2626" stroke="#0F172A" strokeWidth="2.5" />
          {/* Eyes dynamically change with mood */}
          {mood === 'happy' || mood === 'proud' ? (
            <>
              <path d="M22 33 Q26.5 27 30 33" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M34 33 Q37.5 27 42 33" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          ) : mood === 'playful' ? (
            <>
              <ellipse cx="26.5" cy="32" rx="4.5" ry="5.5" transform="rotate(-14 26.5 32)" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <path d="M34 32 Q37.5 27.5 41 32" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          ) : mood === 'curious' ? (
            <>
              <ellipse cx="26.5" cy="33" rx="3.5" ry="4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <ellipse cx="37.5" cy="30" rx="5" ry="6.2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
            </>
          ) : mood === 'empathetic' ? (
            <>
              <ellipse cx="26.5" cy="32.5" rx="4" ry="4.5" transform="rotate(10 26.5 32.5)" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <ellipse cx="37.5" cy="32.5" rx="4" ry="4.5" transform="rotate(-10 37.5 32.5)" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
            </>
          ) : (
            <>
              <ellipse cx="26.5" cy="32" rx="4.5" ry={mood === 'excited' ? 6.2 : 5.5} transform="rotate(-14 26.5 32)" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <ellipse cx="37.5" cy="32" rx="4.5" ry={mood === 'excited' ? 6.2 : 5.5} transform="rotate(14 37.5 32)" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
            </>
          )}
          {/* Mouth */}
          {mood === 'excited' ? (
            <path d="M26 40 Q32 47 38 40 Z" fill="#FFFFFF" />
          ) : mood === 'curious' ? (
            <circle cx="32" cy="42" r="2.2" fill="#FFFFFF" />
          ) : mood === 'thinking' ? (
            <path d="M27 42 L37 41" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          ) : (
            <path d="M27 41 Q32 45.5 37 41" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          )}
        </svg>
      </div>
    );
  }

  if (theme.svgKind === 'dinobyte') {
    return (
      <div className={`${sizeClass} rounded-xl overflow-hidden shrink-0 bg-[#DCFCE7] border border-[#86EFAC] flex items-center justify-center ${animClass}`}>
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect width="64" height="64" fill="#16A34A" />
          <rect x="20" y="16" width="26" height="22" rx="6" fill="#86EFAC" stroke="#052E16" strokeWidth="2.5" />
          <rect x="24" y="38" width="18" height="16" rx="4" fill="#86EFAC" stroke="#052E16" strokeWidth="2.5" />
          <path d="M16 20 L20 20 M14 28 L20 28 M16 36 L20 36" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
          {mood === 'happy' || mood === 'playful' ? (
            <path d="M33 25 Q36 21 39 25" stroke="#052E16" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          ) : (
            <circle cx="36" cy={mood === 'thinking' ? 22 : 24} r={mood === 'excited' ? 3.8 : 3} fill="#052E16" />
          )}
          {mood === 'excited' || mood === 'happy' || mood === 'proud' ? (
            <path d="M31 30 Q36 35 42 30" stroke="#052E16" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          ) : mood === 'curious' ? (
            <circle cx="37" cy="32" r="2" fill="#052E16" />
          ) : (
            <path d="M32 32 L42 32" stroke="#052E16" strokeWidth="2.5" strokeLinecap="round" />
          )}
        </svg>
      </div>
    );
  }

  if (theme.svgKind === 'astropup') {
    return (
      <div className={`${sizeClass} rounded-xl overflow-hidden shrink-0 bg-[#1E293B] border border-[#475569] flex items-center justify-center ${animClass}`}>
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect width="64" height="64" fill="#0F172A" />
          <circle cx="14" cy="14" r={mood === 'excited' ? 2.3 : 1.5} fill="#FBBF24" />
          <circle cx="50" cy="18" r={mood === 'excited' ? 2.6 : 2} fill="#FBBF24" />
          <circle cx="32" cy="34" r="18" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="2" />
          <ellipse cx="22" cy="30" rx="5" ry="9" fill="#92400E" />
          <ellipse cx="42" cy="30" rx="5" ry="9" fill="#92400E" />
          <circle cx="32" cy="35" r="11" fill="#FDE68A" />
          {mood === 'happy' || mood === 'proud' ? (
            <>
              <path d="M26 33 Q28 30.5 30 33" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
              <path d="M34 33 Q36 30.5 38 33" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
            </>
          ) : mood === 'playful' ? (
            <>
              <circle cx="28" cy="33" r="2.2" fill="#0F172A" />
              <path d="M34 33 Q36 30.5 38 33" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <circle cx={mood === 'thinking' ? 29 : 28} cy={mood === 'thinking' ? 31.5 : 33} r={mood === 'excited' ? 2.6 : 2.2} fill="#0F172A" />
              <circle cx={mood === 'thinking' ? 37 : 36} cy={mood === 'thinking' ? 31.5 : 33} r={mood === 'excited' ? 2.6 : 2.2} fill="#0F172A" />
            </>
          )}
          <ellipse cx="32" cy="37" rx="3" ry="2" fill="#0F172A" />
          {(mood === 'happy' || mood === 'excited' || mood === 'playful' || mood === 'proud') && (
            <path d="M28 40 Q32 43.5 36 40" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          )}
        </svg>
      </div>
    );
  }

  // Signature fire-lit crests for the 4 core ATAF themes
  const fireConfig: Record<
    'obsidian' | 'crimson' | 'cobalt' | 'executive',
    { bg: string; glow: string; outerFlame: string; midFlame: string; coreFlame: string; rim: string }
  > = {
    obsidian: {
      bg: '#160B06',
      glow: '#F97316',
      outerFlame: '#EA580C',
      midFlame: '#F59E0B',
      coreFlame: '#FEF3C7',
      rim: 'rgba(249,115,22,0.45)',
    },
    crimson: {
      bg: '#1A0A0B',
      glow: '#EF4444',
      outerFlame: '#DC2626',
      midFlame: '#FB7185',
      coreFlame: '#FFE4E6',
      rim: 'rgba(239,68,68,0.48)',
    },
    cobalt: {
      bg: '#3B220B',
      glow: '#FBBF24',
      outerFlame: '#D97706',
      midFlame: '#FBBF24',
      coreFlame: '#FFFBEB',
      rim: 'rgba(245,158,11,0.45)',
    },
    executive: {
      bg: '#2A1810',
      glow: '#EA580C',
      outerFlame: '#C2410C',
      midFlame: '#F97316',
      coreFlame: '#FFEDD5',
      rim: 'rgba(234,88,12,0.4)',
    },
  };

  const crestKey =
    theme.svgKind === 'crimson' || theme.svgKind === 'cobalt' || theme.svgKind === 'executive'
      ? theme.svgKind
      : 'obsidian';
  const crest = fireConfig[crestKey];

  return (
    <div
      className={`relative ${sizeClass} rounded-xl overflow-hidden shrink-0 flex items-center justify-center ${animClass}`}
      style={{
        backgroundColor: crest.bg,
        border: `1px solid ${crest.rim}`,
        boxShadow: `0 0 18px -6px ${crest.glow}`,
      }}
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
        <defs>
          <radialGradient id={`crestGlow-${crestKey}`} cx="50%" cy="58%" r="52%">
            <stop offset="0%" stopColor={crest.glow} stopOpacity="0.48" />
            <stop offset="65%" stopColor={crest.outerFlame} stopOpacity="0.16" />
            <stop offset="100%" stopColor={crest.bg} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill={crest.bg} />
        <circle cx="32" cy="36" r="26" fill={`url(#crestGlow-${crestKey})`} />
        {/* Blazing Outer Flame Tongue */}
        <path
          d="M33 10 C39 19 47 26 47 37 C47 46 40.3 53 32 53 C23.7 53 17 46 17 37 C17 30 21 24 25 19 C24.5 23.5 27 26 29 26.5 C28.2 20 30.2 14.2 33 10 Z"
          fill={crest.outerFlame}
        />
        {/* Radiant Mid Flame */}
        <path
          d="M32.8 18.5 C37 25 42 30 42 38 C42 44.2 37.5 49 32 49 C26.5 49 22 44.2 22 38 C22 32.8 25.2 28.5 28 25.5 C28.2 28.5 30 30 31.2 30.2 C30.6 25.8 31.5 21.5 32.8 18.5 Z"
          fill={crest.midFlame}
        />
        {/* White-Hot Inner Lightning-Flame Core */}
        <path
          d="M34.2 26 L27.5 36.5 H32.4 L30.2 45.8 L37.8 34.8 H32.5 Z"
          fill={crest.coreFlame}
        />
      </svg>
      {mood !== 'neutral' && (
        <span className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-[#140D0A]">
          <ExpressionFaceIcon mood={mood} className="w-4 h-4" />
        </span>
      )}
    </div>
  );
}
