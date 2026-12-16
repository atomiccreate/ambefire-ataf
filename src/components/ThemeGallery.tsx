import React, { useEffect, useRef, useState } from 'react';
import { Lock, Check, Sparkles, Volume2, Square } from 'lucide-react';
import { ADULT_THEMES, KID_THEMES, WORK_THEMES, calculateAge } from '../themes';
import { AccountMode, AppLanguage, ThemeDefinition } from '../types';
import { getLanguageOption, getTranslations } from '../i18n';
import { MascotAvatar } from './Branding';
import { getThemeVoiceProfile, pickBrowserVoiceForLanguage } from '../themeVoices';
import { getAiUserHeaders } from '../utils/userRateKey';

interface ThemeGalleryProps {
  activeTheme: ThemeDefinition;
  mode: AccountMode;
  birthDate: string;
  language?: AppLanguage;
  onSelectTheme: (theme: ThemeDefinition) => void;
  onSimulateTurn18: () => void;
}

type GalleryFilter = 'all' | 'child' | 'adult_work';

function getPreviewSampleLine(
  themeItem: ThemeDefinition,
  language: AppLanguage,
  localizedTagline: string
): string {
  if (language !== 'en') {
    return `${themeItem.name}. ${localizedTagline}`;
  }
  switch (themeItem.id) {
    case 'ai-bunny':
      return "Hi friend! I'm AI Bunny, ready to explore cozy ideas with you!";
    case 'jim':
      return "Hey! I'm Jim—grab your backpack, let's go on a learning adventure!";
    case 'spooder':
      return "Whoa! Spooder here—ready to swing into some awesome answers!";
    case 'burrito-sanjitho':
      return "Let's go! Burrito Sanjitho powered up—turbo code, lightning speed, and maximum ninja energy!";
    case 'atombot':
      return 'Beep-boop! AtomBot online and ready for cool science discoveries!';
    case 'dinobyte':
      return "Roar! DinoByte's ready to stomp through puzzles and level up!";
    case 'astropup':
      return 'Woof! AstroPup cleared for launch into the cosmos!';
    case 'amberfire':
      return 'Amberfire initialized. Sharp volcanic clarity when you need it.';
    case 'crimson-steel':
      return 'Ember Steel online. Direct, forged focus ready for action.';
    case 'amber-parchment':
      return 'Amber Parchment ready. Warm, sunlit perspective at your service.';
    case 'executive-slate':
      return 'Executive Hearth active. Clear, composed clarity for deep work.';
    default:
      return `Hello! This is the ${themeItem.name} voice.`;
  }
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
  const langOpt = getLanguageOption(language);

  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPreviewingId(null);
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handlePreviewVoice = async (
    e: React.MouseEvent,
    item: ThemeDefinition
  ) => {
    e.stopPropagation();
    if (previewingId === item.id) {
      stopPreview();
      return;
    }
    stopPreview();
    setPreviewingId(item.id);
    const voiceProfile = getThemeVoiceProfile(item.id, item.category);
    const localizedTagline = t.themeTaglines[item.id] || item.tagline;
    const sampleText = getPreviewSampleLine(item, language, localizedTagline);

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: getAiUserHeaders(),
        body: JSON.stringify({
          text: sampleText,
          mode: item.category,
          themeId: item.id,
          language: langOpt.aiLanguageName,
          locale: langOpt.locale,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.audioBase64 === 'string' && data.audioBase64) {
          const mime = data.mimeType || 'audio/wav';
          const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => setPreviewingId((curr) => (curr === item.id ? null : curr));
          audio.onerror = () => setPreviewingId((curr) => (curr === item.id ? null : curr));
          await audio.play();
          return;
        }
      }
      throw new Error('fallback');
    } catch {
      if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(sampleText);
        utter.lang = langOpt.locale;
        utter.pitch = voiceProfile.fallbackPitch;
        utter.rate = voiceProfile.fallbackRate;
        const voices = window.speechSynthesis.getVoices();
        const pickedVoice = pickBrowserVoiceForLanguage(
          voices,
          langOpt.locale,
          voiceProfile
        );
        if (pickedVoice) {
          utter.voice = pickedVoice;
        }
        utter.onend = () => setPreviewingId((curr) => (curr === item.id ? null : curr));
        utter.onerror = () => setPreviewingId((curr) => (curr === item.id ? null : curr));
        window.speechSynthesis.speak(utter);
      } else {
        setPreviewingId(null);
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Age Check & Filter Banner */}
      <div className={`rounded-xl border ${activeTheme.border} ${activeTheme.bgSurface} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <h2 className="text-lg font-bold font-display">{t.themes.title}</h2>
          <p className={`text-xs ${activeTheme.textSecondary}`}>
            {t.themes.ageCheckSummary(age)} · {isMinor ? t.themes.minorDesc : t.themes.adultDesc}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={`inline-flex rounded-lg border ${activeTheme.border} ${activeTheme.bgSubtle} p-0.5 text-xs font-semibold`}>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                filter === 'all' ? `${activeTheme.accentBg} text-white` : activeTheme.textSecondary
              }`}
            >
              All ({KID_THEMES.length + ADULT_THEMES.length + WORK_THEMES.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('child')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                filter === 'child' ? `${activeTheme.accentBg} text-white` : activeTheme.textSecondary
              }`}
            >
              Kids ({KID_THEMES.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('adult_work')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                filter === 'adult_work' ? `${activeTheme.accentBg} text-white` : activeTheme.textSecondary
              }`}
            >
              Adult &amp; Work ({ADULT_THEMES.length + WORK_THEMES.length})
            </button>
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
      </div>

      {/* Kid Themes Section */}
      {(filter === 'all' || filter === 'child') && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-bold font-display">{t.themes.kidSectionTitle}</h3>
            <p className={`text-xs ${activeTheme.textSecondary}`}>{t.themes.kidSectionDesc}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {KID_THEMES.map((item) => {
              const isSelected = activeTheme.id === item.id;
              const isSpeaking = previewingId === item.id;
              const tagline = t.themeTaglines[item.id] || item.tagline;
              const voiceProfile = getThemeVoiceProfile(item.id, 'child');
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectTheme(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTheme(item);
                    }
                  }}
                  className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 ring-2 ring-amber-500/30'
                      : `${activeTheme.border} hover:border-amber-400/60`
                  } ${activeTheme.bgSurface}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <MascotAvatar theme={item} sizeClass="w-14 h-14" />
                      <div className="flex flex-col gap-1">
                        <span
                          className="w-9 h-2.5 rounded-sm border border-black/15"
                          style={{
                            background: `linear-gradient(90deg, ${item.swatchPrimary}, ${item.swatchSecondary})`,
                          }}
                        />
                        <span className={`text-[10px] font-semibold ${activeTheme.textSecondary}`}>
                          {voiceProfile.voiceBadge}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <span className={`p-1.5 rounded-full ${activeTheme.accentBg} text-white`}>
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-bold font-display">{item.name}</div>
                    <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{tagline}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className={`text-[11px] font-semibold ${isSelected ? activeTheme.accentText : activeTheme.textSecondary}`}>
                      {isSelected ? 'Active Theme' : 'Click to Apply'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => void handlePreviewVoice(e, item)}
                      className={`px-2.5 py-1 rounded-md border ${activeTheme.border} ${activeTheme.bgSubtle} text-[11px] font-semibold inline-flex items-center gap-1 ${
                        isSpeaking ? activeTheme.accentText : activeTheme.textPrimary
                      } hover:opacity-90`}
                    >
                      {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      {isSpeaking ? 'Stop' : 'Voice'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Adult Themes Section */}
      {(filter === 'all' || filter === 'adult_work') && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-bold font-display">{t.themes.adultSectionTitle}</h3>
            <p className={`text-xs ${activeTheme.textSecondary}`}>{t.themes.adultSectionDesc}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {ADULT_THEMES.map((item) => {
              const isSelected = activeTheme.id === item.id;
              const isSpeaking = previewingId === item.id;
              const locked = age < 18;
              const tagline = t.themeTaglines[item.id] || item.tagline;
              const voiceProfile = getThemeVoiceProfile(item.id, 'adult');
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={locked ? -1 : 0}
                  aria-disabled={locked}
                  onClick={() => {
                    if (!locked) onSelectTheme(item);
                  }}
                  onKeyDown={(e) => {
                    if (!locked && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectTheme(item);
                    }
                  }}
                  className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 ${
                    locked ? 'opacity-55 cursor-not-allowed' : 'hover:border-amber-400/60 cursor-pointer'
                  } ${
                    isSelected
                      ? 'border-amber-500 ring-2 ring-amber-500/30'
                      : activeTheme.border
                  } ${activeTheme.bgSurface}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <MascotAvatar theme={item} sizeClass="w-11 h-11" />
                      <div className="flex flex-col gap-1">
                        <span
                          className="w-10 h-3 rounded-sm border border-white/20"
                          style={{
                            background: `linear-gradient(90deg, ${item.swatchPrimary}, ${item.swatchSecondary})`,
                            boxShadow: `0 0 12px -2px ${item.swatchPrimary}`,
                          }}
                        />
                        <span className={`text-[10px] font-semibold ${activeTheme.textSecondary}`}>
                          {voiceProfile.voiceBadge}
                        </span>
                      </div>
                    </div>
                    {locked ? (
                      <Lock className="w-4 h-4 text-amber-500" />
                    ) : isSelected ? (
                      <Check className={`w-4 h-4 ${activeTheme.accentText}`} />
                    ) : null}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-bold font-display">{item.name}</div>
                    <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{tagline}</p>
                  </div>
                  {!locked && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className={`text-[11px] font-semibold ${isSelected ? activeTheme.accentText : activeTheme.textSecondary}`}>
                        {isSelected ? 'Active Theme' : 'Click to Apply'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => void handlePreviewVoice(e, item)}
                        className={`px-2.5 py-1 rounded-md border ${activeTheme.border} ${activeTheme.bgSubtle} text-[11px] font-semibold inline-flex items-center gap-1 ${
                          isSpeaking ? activeTheme.accentText : activeTheme.textPrimary
                        } hover:opacity-90`}
                      >
                        {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        {isSpeaking ? 'Stop' : 'Voice'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Work Theme Section */}
      {(filter === 'all' || filter === 'adult_work') && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-bold font-display">{t.themes.workSectionTitle}</h3>
            <p className={`text-xs ${activeTheme.textSecondary}`}>{t.themes.workSectionDesc}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {WORK_THEMES.map((item) => {
              const isSelected = activeTheme.id === item.id;
              const isSpeaking = previewingId === item.id;
              const locked = age < 18;
              const tagline = t.themeTaglines[item.id] || item.tagline;
              const voiceProfile = getThemeVoiceProfile(item.id, 'work');
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={locked ? -1 : 0}
                  aria-disabled={locked}
                  onClick={() => {
                    if (!locked) onSelectTheme(item);
                  }}
                  onKeyDown={(e) => {
                    if (!locked && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectTheme(item);
                    }
                  }}
                  className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 ${
                    locked ? 'opacity-55 cursor-not-allowed' : 'hover:border-amber-400/60 cursor-pointer'
                  } ${
                    isSelected
                      ? 'border-amber-500 ring-2 ring-amber-500/30'
                      : activeTheme.border
                  } ${activeTheme.bgSurface}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <MascotAvatar theme={item} sizeClass="w-11 h-11" />
                      <div className="flex flex-col gap-1">
                        <span
                          className="w-10 h-3 rounded-sm border border-black/15"
                          style={{
                            background: `linear-gradient(90deg, ${item.swatchPrimary}, ${item.swatchSecondary})`,
                            boxShadow: `0 0 10px -2px ${item.swatchPrimary}`,
                          }}
                        />
                        <span className={`text-[10px] font-semibold ${activeTheme.textSecondary}`}>
                          {voiceProfile.voiceBadge}
                        </span>
                      </div>
                    </div>
                    {locked ? (
                      <Lock className="w-4 h-4 text-amber-500" />
                    ) : isSelected ? (
                      <Check className={`w-4 h-4 ${activeTheme.accentText}`} />
                    ) : null}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-bold font-display">{item.name}</div>
                    <p className={`text-xs mt-0.5 ${activeTheme.textSecondary}`}>{tagline}</p>
                  </div>
                  {!locked && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className={`text-[11px] font-semibold ${isSelected ? activeTheme.accentText : activeTheme.textSecondary}`}>
                        {isSelected ? 'Active Theme' : 'Click to Apply'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => void handlePreviewVoice(e, item)}
                        className={`px-2.5 py-1 rounded-md border ${activeTheme.border} ${activeTheme.bgSubtle} text-[11px] font-semibold inline-flex items-center gap-1 ${
                          isSpeaking ? activeTheme.accentText : activeTheme.textPrimary
                        } hover:opacity-90`}
                      >
                        {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        {isSpeaking ? 'Stop' : 'Voice'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
