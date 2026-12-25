import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Keyboard,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { AppSection, ThemeDefinition } from '../types';
import {
  APP_RELEASE_LABEL,
  APP_RELEASE_PHASE,
  APP_VERSION,
  PHASE_ONE_FULL_UPDATES,
  PHASE_ONE_HIGHLIGHTS,
  PHASE_ONE_MODELS_GUIDE,
  PHASE_ONE_SHORTCUTS,
} from '../release';
import { AtafBrandMark, VenexThunderboltLogo } from './Branding';

export type PhaseOneTab = 'updates' | 'guide' | 'shortcuts';

interface PhaseOneHubProps {
  isOpen: boolean;
  initialTab?: PhaseOneTab;
  onClose: () => void;
  theme: ThemeDefinition;
  isSignedIn: boolean;
  isAdmin: boolean;
  onNavigateSection: (section: AppSection) => void;
  onOpenAuth: () => void;
}

export function PhaseOneHub({
  isOpen,
  initialTab = 'updates',
  onClose,
  theme,
  isSignedIn,
  isAdmin,
  onNavigateSection,
  onOpenAuth,
}: PhaseOneHubProps) {
  const [tab, setTab] = useState<PhaseOneTab>(initialTab);

  useEffect(() => {
    if (isOpen && initialTab) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const visibleHighlights = PHASE_ONE_HIGHLIGHTS.filter((item) => !item.adminOnly || isAdmin);
  const visibleUpdates = PHASE_ONE_FULL_UPDATES.filter((cat) => !cat.adminOnly || isAdmin);

  const handleOpenSection = (section: AppSection, requiresSignIn?: boolean) => {
    onClose();
    if (requiresSignIn && !isSignedIn) {
      onOpenAuth();
    } else {
      onNavigateSection(section);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Amberfire ${APP_RELEASE_LABEL}`}
      onClick={onClose}
    >
      <div
        className={`amber-modal-enter w-full max-w-4xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden max-h-[92vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between gap-4 px-6 py-4 border-b ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            <VenexThunderboltLogo className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium">
                <span className="font-bold font-display">Amberfire</span>
                <span className={theme.textSecondary} aria-hidden="true">·</span>
                <AtafBrandMark size="sm" />
                <span className={theme.textSecondary} aria-hidden="true">·</span>
                <span className={`font-mono font-semibold ${theme.accentText}`}>
                  {APP_RELEASE_PHASE} ({APP_VERSION})
                </span>
              </div>
              <h2 className="text-lg font-bold font-display truncate">
                {APP_RELEASE_PHASE} Release Notes & Reference
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${APP_RELEASE_PHASE} Release Hub`}
            className={`p-2 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-100 shrink-0`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className={`px-6 py-2.5 border-b ${theme.border} ${theme.bgSubtle} flex items-center gap-2 overflow-x-auto`}>
          {(
            [
              { id: 'updates', label: 'Full Updates List' },
              { id: 'guide', label: 'Models, Speeds & Quotas' },
              { id: 'shortcuts', label: 'Shortcuts & Commands' },
            ] as Array<{ id: PhaseOneTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? `${theme.accentBg} text-white`
                  : `${theme.bgSurface} border ${theme.border} ${theme.textSecondary} hover:opacity-100`
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {tab === 'updates' && (
            <div className="space-y-6">
              <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                <div className="space-y-1">
                  <div className={`text-xs font-mono ${theme.accentText}`}>
                    {APP_RELEASE_PHASE} · Version {APP_VERSION}
                  </div>
                  <h3 className="text-base font-bold font-display">
                    Everything New in Amberfire {APP_RELEASE_PHASE}
                  </h3>
                  <p className={`text-xs leading-relaxed ${theme.textSecondary} max-w-2xl`}>
                    Built by ATAF with 50/day Guest guardrails, Claude-style one-click ATAF Connect syncing, 9 live leaderboard games, instant PDF export, and Admin Monitor Shifts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('guide')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>View Mode Guide</span>
                </button>
              </div>

              {/* Quick Launch Highlights */}
              <div className="space-y-2">
                <div className={`text-xs font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
                  Quick Jump Highlights
                </div>
                <div className={`divide-y ${theme.border} border ${theme.border} rounded-xl overflow-hidden`}>
                  {visibleHighlights.map((item, idx) => {
                    const locked = Boolean(item.requiresSignIn && !isSignedIn);
                    return (
                      <div
                        key={item.id}
                        className={`p-4 ${theme.bgSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-sm font-bold font-display">
                            <span className={`font-mono text-xs tabular-nums ${theme.accentText}`}>
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span>{item.title}</span>
                            {locked && <Lock className="w-3.5 h-3.5 opacity-65 shrink-0" />}
                          </div>
                          <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                            {item.detail}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenSection(item.targetSection, item.requiresSignIn)}
                          className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                        >
                          <span>{locked ? 'Sign in to Open' : 'Open'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Full Categorized Changelog */}
              <div className="space-y-3">
                <div className={`text-xs font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
                  Complete {APP_RELEASE_PHASE} ({APP_VERSION}) Changelog
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleUpdates.map((cat) => {
                    const locked = Boolean(cat.requiresSignIn && !isSignedIn);
                    return (
                      <div
                        key={cat.id}
                        className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex flex-col justify-between gap-3`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-bold font-display">{cat.category}</h4>
                              <p className={`text-xs ${theme.textSecondary}`}>{cat.summary}</p>
                            </div>
                            {cat.targetSection && (
                              <button
                                type="button"
                                onClick={() => handleOpenSection(cat.targetSection!, cat.requiresSignIn)}
                                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border ${theme.border} ${theme.bgSurface} shrink-0 inline-flex items-center gap-1`}
                              >
                                {locked && <Lock className="w-3 h-3 opacity-70" />}
                                <span>{locked ? 'Sign In' : 'Go'}</span>
                              </button>
                            )}
                          </div>
                          <ul className="space-y-1.5">
                            {cat.items.map((line, i) => (
                              <li key={i} className="flex items-start gap-2 text-xs leading-relaxed">
                                <CheckCircle2 className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${theme.accentText}`} />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'guide' && (
            <div className="space-y-5">
              <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-1.5`}>
                <div className="flex items-center gap-2 text-sm font-bold font-display">
                  <Sparkles className={`w-4 h-4 ${theme.accentText}`} />
                  <span>AI Models, Thinking Modes & Daily Access Guide</span>
                </div>
                <p className={`text-xs ${theme.textSecondary}`}>
                  Model selection and Focus lenses are managed safely inside Settings for consistent performance across every workspace.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {PHASE_ONE_MODELS_GUIDE.map((guide) => (
                  <div
                    key={guide.id}
                    className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-1.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold font-display">{guide.title}</h4>
                      <span className={`text-[11px] font-mono font-semibold ${theme.accentText}`}>
                        {guide.tag}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                      {guide.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-5">
              <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-1.5`}>
                <div className="flex items-center gap-2 text-sm font-bold font-display">
                  <Keyboard className={`w-4 h-4 ${theme.accentText}`} />
                  <span>Keyboard Shortcuts & Command Quick Reference</span>
                </div>
                <p className={`text-xs ${theme.textSecondary}`}>
                  Navigate sections, evaluate quick math in Command Palette, or run Admin terminal commands cleanly.
                </p>
              </div>

              <div className={`divide-y ${theme.border} border ${theme.border} rounded-xl overflow-hidden`}>
                {PHASE_ONE_SHORTCUTS.map((sc) => (
                  <div
                    key={sc.keys}
                    className={`px-4 py-3 ${theme.bgSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <kbd
                        className={`px-2 py-1 text-xs font-mono font-semibold rounded border ${theme.border} ${theme.bgSubtle} whitespace-nowrap`}
                      >
                        {sc.keys}
                      </kbd>
                      <span className="text-xs font-medium">{sc.action}</span>
                    </div>
                    <span className={`text-[11px] font-mono ${theme.textSecondary} shrink-0`}>
                      {sc.scope}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
