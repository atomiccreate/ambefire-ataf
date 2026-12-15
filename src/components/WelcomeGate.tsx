import React from 'react';
import { ArrowRight, Cpu, ShieldCheck, SlidersHorizontal, UserCheck } from 'lucide-react';
import { AppLanguage, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';
import { AtafBrandMark, VenexThunderboltLogo } from './Branding';

interface WelcomeGateProps {
  isOpen: boolean;
  theme: ThemeDefinition;
  language: AppLanguage;
  onSignIn: () => void;
  onContinueGuest: () => void;
}

const HIGHLIGHT_ICONS = [Cpu, SlidersHorizontal, ShieldCheck];

export function WelcomeGate({
  isOpen,
  theme,
  language,
  onSignIn,
  onContinueGuest,
}: WelcomeGateProps) {
  if (!isOpen) return null;

  const t = getTranslations(language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.welcome.headline}
    >
      <div
        className={`amber-modal-enter w-full max-w-5xl rounded-2xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden my-auto`}
      >
        <div className="p-8 sm:p-12 space-y-8">
          {/* Brand Anchor + Floating Thunderbolt */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="amber-bolt-float">
                <VenexThunderboltLogo className="w-12 h-12" />
              </div>
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-widest ${theme.accentText}`}>
                  {t.welcome.kicker}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xl font-extrabold font-display tracking-tight">
                    Amberfire
                  </span>
                  <span className={`text-xs ${theme.textSecondary}`}>{t.app.by}</span>
                  <AtafBrandMark size="sm" />
                </div>
              </div>
            </div>
          </div>

          {/* Staggered Typographic Hero */}
          <div className="space-y-3 amber-stagger-1">
            <h1 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight leading-[1.1]">
              {t.welcome.headline}
            </h1>
            <p className={`text-sm sm:text-base leading-relaxed max-w-2xl ${theme.textSecondary}`}>
              {t.welcome.subhead}
            </p>
          </div>

          {/* Primary Sign In & Continue as Guest Choice */}
          <div className="amber-stagger-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className={`px-6 py-3.5 rounded-xl ${theme.accentBg} ${theme.accentHover} text-white text-sm font-bold flex items-center justify-center gap-2.5 transition-transform duration-150 active:scale-[0.99] shadow-lg`}
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>{t.welcome.signInBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onContinueGuest}
              className={`px-6 py-3.5 rounded-xl border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} hover:opacity-90 text-sm font-semibold flex items-center justify-center gap-2 transition-colors`}
            >
              <span>{t.welcome.continueGuestBtn}</span>
            </button>
          </div>

          {/* Feature Highlights */}
          <div className="amber-stagger-3 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {t.welcome.highlights.map((item, idx) => {
              const Icon = HIGHLIGHT_ICONS[idx % HIGHLIGHT_ICONS.length];
              return (
                <div
                  key={item.title}
                  className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2`}
                >
                  <Icon className={`w-4 h-4 ${theme.accentText}`} />
                  <div className="text-xs font-bold font-display">{item.title}</div>
                  <p className={`text-[11px] leading-relaxed ${theme.textSecondary}`}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Guest Reminder */}
          <p className={`amber-stagger-4 text-xs pt-2 border-t ${theme.border} ${theme.textSecondary}`}>
            {t.welcome.guestHint}
          </p>
        </div>
      </div>
    </div>
  );
}
