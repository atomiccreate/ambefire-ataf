import React from 'react';
import { Lock, Check, Sparkles } from 'lucide-react';
import { ADULT_THEMES, KID_THEMES, WORK_THEMES, calculateAge } from '../themes';
import { AccountMode, AppLanguage, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';
import { MascotAvatar } from './Branding';

interface ThemeGalleryProps {
  activeTheme: ThemeDefinition;
  mode: AccountMode;
  birthDate: string;
  language?: AppLanguage;
  onSelectTheme: (theme: ThemeDefinition) => void;
  onSimulateTurn18: () => void;
}

export function ThemeGallery({
  activeTheme,
  mode,
  birthDate,
  language = 'en',
  onSelectTheme,
  onSimulateTurn18,
}: ThemeGalleryProps) {
  const age = calculateAge(birthDate);
  const isMinor = age < 18 || mode === 'child';
  const t = getTranslations(language);

  return (
    <div className="space-y-8">
      {/* Age Check & 18+ Auto-Transition Banner */}
      <div className={`rounded-xl border ${activeTheme.border} ${activeTheme.bgSurface} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <h2 className="text-lg font-bold font-display">{t.themes.title}</h2>
          <p className={`text-xs ${activeTheme.textSecondary}`}>
            {t.themes.ageCheckSummary(age)} · {isMinor ? t.themes.minorDesc : t.themes.adultDesc}
          </p>
        </div>
        {isMinor && (
          <button
            type="button"
            onClick={onSimulateTurn18}
            className={`px-4 py-2 text-xs font-semibold rounded-lg ${activeTheme.accentBg} ${activeTheme.accentHover} text-white flex items-center gap-1.5 whitespace-nowrap shrink-0`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.themes.testTurn18}
          </button>
        )}
      </div>

      {/* Kid Themes Section */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold font-display">{t.themes.kidSectionTitle}</h3>
          <p className={`text-xs ${activeTheme.textSecondary}`}>{t.themes.kidSectionDesc}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KID_THEMES.map((item) => {
            const isSelected = activeTheme.id === item.id;
            const tagline = t.themeTaglines[item.id] || item.tagline;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTheme(item)}
                className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/30'
                    : `${activeTheme.border} hover:border-amber-400/60`
                } ${activeTheme.bgSurface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <MascotAvatar theme={item} sizeClass="w-14 h-14" />
                  {isSelected && (
                    <span className={`p-1.5 rounded-full ${activeTheme.accentBg} text-white`}>
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-sm font-bold font-display">{item.name}</div>
                  <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Adult Themes Section */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold font-display">{t.themes.adultSectionTitle}</h3>
          <p className={`text-xs ${activeTheme.textSecondary}`}>{t.themes.adultSectionDesc}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ADULT_THEMES.map((item) => {
            const isSelected = activeTheme.id === item.id;
            const locked = age < 18;
            const tagline = t.themeTaglines[item.id] || item.tagline;
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => onSelectTheme(item)}
                className={`text-left p-4 rounded-xl border transition-all space-y-3 ${
                  locked ? 'opacity-55 cursor-not-allowed' : 'hover:border-amber-400/60'
                } ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/30'
                    : activeTheme.border
                } ${activeTheme.bgSurface}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-md border border-white/20"
                      style={{ backgroundColor: item.swatchPrimary }}
                    />
                    <span
                      className="w-6 h-6 rounded-md border border-white/20"
                      style={{ backgroundColor: item.swatchSecondary }}
                    />
                  </div>
                  {locked ? (
                    <Lock className="w-4 h-4 text-amber-500" />
                  ) : isSelected ? (
                    <Check className={`w-4 h-4 ${activeTheme.accentText}`} />
                  ) : null}
                </div>
                <div>
                  <div className="text-sm font-bold font-display">{item.name}</div>
                  <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Work Theme Section */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold font-display">{t.themes.workSectionTitle}</h3>
          <p className={`text-xs ${activeTheme.textSecondary}`}>{t.themes.workSectionDesc}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {WORK_THEMES.map((item) => {
            const isSelected = activeTheme.id === item.id;
            const locked = age < 18;
            const tagline = t.themeTaglines[item.id] || item.tagline;
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => onSelectTheme(item)}
                className={`text-left p-4 rounded-xl border transition-all space-y-3 ${
                  locked ? 'opacity-55 cursor-not-allowed' : 'hover:border-amber-400/60'
                } ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/30'
                    : activeTheme.border
                } ${activeTheme.bgSurface}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-md border border-black/15"
                      style={{ backgroundColor: item.swatchPrimary }}
                    />
                    <span
                      className="w-6 h-6 rounded-md border border-black/15"
                      style={{ backgroundColor: item.swatchSecondary }}
                    />
                  </div>
                  {locked ? (
                    <Lock className="w-4 h-4 text-amber-500" />
                  ) : isSelected ? (
                    <Check className={`w-4 h-4 ${activeTheme.accentText}`} />
                  ) : null}
                </div>
                <div>
                  <div className="text-sm font-bold font-display">{item.name}</div>
                  <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
