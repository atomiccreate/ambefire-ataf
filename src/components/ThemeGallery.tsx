import React from 'react';
import { Lock, Check, Sparkles } from 'lucide-react';
import { ADULT_THEMES, KID_THEMES, WORK_THEMES, calculateAge } from '../themes';
import { AccountMode, ThemeDefinition } from '../types';
import { MascotAvatar } from './Branding';

interface ThemeGalleryProps {
  activeTheme: ThemeDefinition;
  mode: AccountMode;
  birthDate: string;
  onSelectTheme: (theme: ThemeDefinition) => void;
  onSimulateTurn18: () => void;
}

export function ThemeGallery({
  activeTheme,
  mode,
  birthDate,
  onSelectTheme,
  onSimulateTurn18,
}: ThemeGalleryProps) {
  const age = calculateAge(birthDate);
  const isMinor = age < 18 || mode === 'child';

  return (
    <div className="space-y-8">
      {/* Age Check & 18+ Auto-Transition Banner */}
      <div className={`rounded-xl border ${activeTheme.border} ${activeTheme.bgSurface} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <h2 className="text-lg font-bold font-display">
            Themes & Age-Adaptive Experience
          </h2>
          <p className={`text-xs ${activeTheme.textSecondary}`}>
            Current Age Check: <strong className="font-mono">{age}</strong> years old ·{' '}
            {isMinor
              ? 'Child Mode themes active (AI Bunny, Jim, Spooder, Burrito Sanjitho, AtomBot, DinoByte, AstroPup). Adult themes unlock automatically at age 18.'
              : 'Adult & Work themes unlocked! You can also preview any Kid theme anytime.'}
          </p>
        </div>
        {isMinor && (
          <button
            type="button"
            onClick={onSimulateTurn18}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Test Turn-18 Upgrade
          </button>
        )}
      </div>

      {/* Kid Themes Section */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold font-display">Kid Mode Mascot Themes</h3>
          <p className={`text-xs ${activeTheme.textSecondary}`}>
            Playful companion themes designed for younger users.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KID_THEMES.map((item) => {
            const isSelected = activeTheme.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTheme(item)}
                className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/30'
                    : `${activeTheme.border} hover:border-blue-400/60`
                } ${activeTheme.bgSurface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <MascotAvatar theme={item} sizeClass="w-14 h-14" />
                  {isSelected && (
                    <span className="p-1.5 rounded-full bg-blue-600 text-white">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-sm font-bold font-display">{item.name}</div>
                  <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{item.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Adult Themes Section */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold font-display">Adult Themes (18+)</h3>
          <p className={`text-xs ${activeTheme.textSecondary}`}>
            Distinct, high-contrast themes unlocked automatically when a user turns 18.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ADULT_THEMES.map((item) => {
            const isSelected = activeTheme.id === item.id;
            const locked = age < 18;
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => onSelectTheme(item)}
                className={`text-left p-4 rounded-xl border transition-all space-y-3 ${
                  locked ? 'opacity-55 cursor-not-allowed' : 'hover:border-blue-400/60'
                } ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/30'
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
                    <Check className="w-4 h-4 text-blue-500" />
                  ) : null}
                </div>
                <div>
                  <div className="text-sm font-bold font-display">{item.name}</div>
                  <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{item.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Work Theme Section */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold font-display">Work Mode Theme</h3>
          <p className={`text-xs ${activeTheme.textSecondary}`}>
            Clean daylight workspace built for focus and executive workflows.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {WORK_THEMES.map((item) => {
            const isSelected = activeTheme.id === item.id;
            const locked = age < 18;
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => onSelectTheme(item)}
                className={`text-left p-4 rounded-xl border transition-all space-y-3 ${
                  locked ? 'opacity-55 cursor-not-allowed' : 'hover:border-blue-400/60'
                } ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/30'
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
                    <Check className="w-4 h-4 text-blue-500" />
                  ) : null}
                </div>
                <div>
                  <div className="text-sm font-bold font-display">{item.name}</div>
                  <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{item.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
