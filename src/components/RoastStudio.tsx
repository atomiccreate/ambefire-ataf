import React, { useState } from 'react';
import { Flame, Copy, Trash2, ShieldAlert, Check } from 'lucide-react';
import { AccountMode, AppLanguage, RoastSpice, SavedRoast, ThemeDefinition } from '../types';
import { getLanguageOption, getTranslations } from '../i18n';
import { playCompletionDing, warmUpAudio } from '../utils/sound';
import { getAiUserHeaders } from '../utils/userRateKey';

interface RoastStudioProps {
  mode: AccountMode;
  theme: ThemeDefinition;
  language: AppLanguage;
  roastsAllowedByParent: 'off' | 'kid-safe';
  savedRoasts: SavedRoast[];
  completionDing?: boolean;
  onSaveRoast: (roast: Omit<SavedRoast, 'id' | 'ownerUid' | 'createdAt'>) => Promise<void>;
  onDeleteRoast: (id: string) => Promise<void>;
}

export function RoastStudio({
  mode,
  theme,
  language,
  roastsAllowedByParent,
  savedRoasts,
  completionDing = true,
  onSaveRoast,
  onDeleteRoast,
}: RoastStudioProps) {
  const langOpt = getLanguageOption(language);
  const t = getTranslations(language);
  const [target, setTarget] = useState('');
  const [context, setContext] = useState('');
  const [spice, setSpice] = useState<RoastSpice>(
    mode === 'child' ? 'kid-safe' : mode === 'work' ? 'work-banter' : 'playful'
  );
  const [currentRoast, setCurrentRoast] = useState<{
    headline: string;
    roast: string;
    spice: RoastSpice;
    target: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isLockedByParent = mode === 'child' && roastsAllowedByParent === 'off';

  const effectiveSpice: RoastSpice =
    mode === 'child' ? 'kid-safe' : mode === 'work' && spice === 'savage' ? 'work-banter' : spice;

  const generateRoast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedByParent || !target.trim() || loading) return;

    warmUpAudio(completionDing);
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/roast', {
        method: 'POST',
        headers: getAiUserHeaders(),
        body: JSON.stringify({
          target: target.trim(),
          context: context.trim(),
          spice: effectiveSpice,
          mode,
          personaName: theme.name,
          language: langOpt.aiLanguageName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate roast.');
      }

      const generated = {
        headline: data.headline || t.roast.title,
        roast: data.roast,
        spice: (data.effectiveSpice || effectiveSpice) as RoastSpice,
        target: target.trim(),
      };
      setCurrentRoast(generated);
      playCompletionDing(completionDing);
      await onSaveRoast({
        target: generated.target,
        spice: generated.spice,
        text: `${generated.headline} — ${generated.roast}`,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate roast.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const availableSpices: Array<{ id: RoastSpice; label: string }> =
    mode === 'child'
      ? [{ id: 'kid-safe', label: t.roast.spices['kid-safe'] }]
      : mode === 'work'
      ? [
          { id: 'work-banter', label: t.roast.spices['work-banter'] },
          { id: 'playful', label: t.roast.spices['playful-work'] || t.roast.spices.playful },
        ]
      : [
          { id: 'playful', label: t.roast.spices.playful },
          { id: 'savage', label: t.roast.spices.savage },
          { id: 'work-banter', label: t.roast.spices['work-banter'] },
          { id: 'kid-safe', label: t.roast.spices['kid-safe'] },
        ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Roast Generator Form */}
      <div className={`lg:col-span-7 rounded-xl border ${theme.border} ${theme.bgSurface} p-6 space-y-5`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold font-display">{t.roast.title}</h2>
            <p className={`text-xs ${theme.textSecondary}`}>
              {mode === 'child'
                ? t.roast.childSub
                : mode === 'work'
                ? t.roast.workSub
                : t.roast.adultSub}
            </p>
          </div>
          <Flame className="w-6 h-6 text-red-500 shrink-0" />
        </div>

        {isLockedByParent ? (
          <div className="p-5 rounded-lg border border-amber-500/40 bg-amber-500/10 space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              {t.roast.pausedTitle}
            </div>
            <p className={`text-xs ${theme.textSecondary}`}>{t.roast.pausedDesc}</p>
          </div>
        ) : (
          <form onSubmit={generateRoast} className="space-y-4">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${theme.textSecondary}`}>
                {t.roast.targetLabel}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder={
                  mode === 'child' ? t.roast.targetChildPlaceholder : t.roast.targetAdultPlaceholder
                }
                className={`w-full px-4 py-2.5 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${theme.textSecondary}`}>
                {t.roast.contextLabel}
              </label>
              <input
                type="text"
                maxLength={180}
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder={t.roast.contextPlaceholder}
                className={`w-full px-4 py-2.5 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
              />
            </div>

            <div className="space-y-1.5">
              <span className={`block text-xs font-semibold ${theme.textSecondary}`}>
                {t.roast.spiceLabel}
              </span>
              <div className="flex flex-wrap gap-2">
                {availableSpices.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSpice(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      effectiveSpice === opt.id
                        ? 'bg-red-600 text-white border-red-600'
                        : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !target.trim()}
              className="w-full py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {loading ? t.roast.generating : t.roast.generate}
            </button>
          </form>
        )}

        {currentRoast && (
          <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-medium opacity-75">
                {currentRoast.target} · {t.roast.spices[currentRoast.spice] || currentRoast.spice}
              </div>
              <button
                type="button"
                onClick={() => copyText('current', `${currentRoast.headline}: ${currentRoast.roast}`)}
                className={`px-2.5 py-1 text-xs rounded-md border ${theme.border} ${theme.bgSurface} flex items-center gap-1 whitespace-nowrap shrink-0`}
              >
                {copiedId === 'current' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === 'current' ? t.common.copied : t.common.copy}
              </button>
            </div>
            <h3 className="text-base font-bold font-display">{currentRoast.headline}</h3>
            <p className="text-sm leading-relaxed">{currentRoast.roast}</p>
          </div>
        )}
      </div>

      {/* Saved Roasts History */}
      <div className={`lg:col-span-5 rounded-xl border ${theme.border} ${theme.bgSurface} p-6 space-y-4`}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold font-display">{t.roast.savedTitle}</h3>
          <span className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
            {t.roast.savedCount(savedRoasts.length)}
          </span>
        </div>

        {savedRoasts.length === 0 ? (
          <p className={`text-sm py-8 text-center ${theme.textSecondary}`}>
            {t.roast.emptySaved}
          </p>
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {savedRoasts.map((item) => (
              <div key={item.id} className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} space-y-2`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs ${theme.textSecondary} truncate`}>
                    {item.target} · {t.roast.spices[item.spice] || item.spice}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyText(item.id, item.text)}
                      aria-label={t.common.copy}
                      className={`p-1.5 rounded-md border ${theme.border} ${theme.bgSurface}`}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRoast(item.id)}
                      aria-label={t.common.remove}
                      className={`p-1.5 rounded-md border ${theme.border} ${theme.bgSurface} text-red-500`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
