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
        <rect width="48" height="48" rx="12" fill="#140908" />
        <rect x="1.5" y="1.5" width="45" height="45" rx="10.5" stroke="#6B1D1A" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="15" fill="#EF4444" fillOpacity="0.18" />
        {/* Primary red lightning bolt */}
        <path
          d="M27.8 6 L13.2 25.8 H23.2 L19.5 42 L35.2 21.4 H24.8 Z"
          fill="#EF4444"
          stroke="#991B1B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Electric crimson inner glow */}
        <path
          d="M26.1 10.8 L16.8 24 H24 L21.4 35.6 L31.5 22.8 H23.6 Z"
          fill="#F87171"
          fillOpacity="0.7"
        />
        {/* Hot scarlet-white lightning core */}
        <path
          d="M25.2 13.8 L19.5 22.6 H24.2 L22.4 30.4 L28.4 23.1 H23.4 Z"
          fill="#FEE2E2"
          fillOpacity="0.85"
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

  return (
    <div
      className={`relative ${sizeClass} rounded-xl overflow-hidden shrink-0 flex items-center justify-center border border-white/10 ${animClass}`}
      style={{
        background: `linear-gradient(135deg, ${theme.swatchPrimary}, ${theme.swatchSecondary})`,
      }}
    >
      <VenexThunderboltLogo className="w-3/4 h-3/4" mood={mood} />
    </div>
  );
}
