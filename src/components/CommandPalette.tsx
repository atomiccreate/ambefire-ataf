import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Check,
  Copy,
  Gamepad2,
  Palette,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  AccountMode,
  AmberfireModelId,
  AppLanguage,
  AppSection,
  GameType,
  ThemeDefinition,
  ThinkMode,
} from '../types';
import { getModelsForMode } from '../models';
import { getTranslations } from '../i18n';
import { APP_RELEASE_LABEL } from '../release';
import type { PhaseOneTab } from './PhaseOneHub';

export interface CommandPaletteAction {
  id: string;
  category: string;
  label: string;
  keywords: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeDefinition;
  language: AppLanguage;
  mode: AccountMode;
  isSignedIn: boolean;
  isAdmin?: boolean;
  activeModel: AmberfireModelId;
  thinkMode: ThinkMode;
  onNavigate: (section: AppSection, game?: GameType) => void;
  onSelectThinkMode?: (think: ThinkMode) => void;
  onOpenSettings: (tab?: 'ai' | 'display' | 'workspace' | 'data') => void;
  onOpenPhaseHub?: (tab?: PhaseOneTab) => void;
}

// Safe recursive-descent arithmetic evaluator (no eval / Function)
function evaluateQuickMath(raw: string): string | null {
  const normalized = raw
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/(\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/gi, '(($1/100)*$2)')
    .replace(/\s+/g, '');

  if (!normalized || !/\d/.test(normalized)) return null;
  if (!/^[0-9+\-*/().^]+$/.test(normalized)) return null;
  if (!/[+\-*/^]/.test(normalized)) return null;

  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < normalized.length && (normalized[pos] === '+' || normalized[pos] === '-')) {
      const op = normalized[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (pos < normalized.length && (normalized[pos] === '*' || normalized[pos] === '/')) {
      const op = normalized[pos++];
      const rhs = parsePower();
      if (op === '/' && rhs === 0) return NaN;
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (pos < normalized.length && normalized[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (normalized[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    if (normalized[pos] === '+') {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (normalized[pos] === '(') {
      pos++;
      const inside = parseExpr();
      if (normalized[pos] !== ')') return NaN;
      pos++;
      return inside;
    }
    const start = pos;
    while (pos < normalized.length && /[0-9.]/.test(normalized[pos])) {
      pos++;
    }
    if (start === pos) return NaN;
    const num = Number(normalized.slice(start, pos));
    return Number.isFinite(num) ? num : NaN;
  };

  const result = parseExpr();
  if (pos !== normalized.length || !Number.isFinite(result)) return null;
  const rounded = Math.round(result * 1e9) / 1e9;
  return Number.isInteger(rounded) ? rounded.toLocaleString() : String(rounded);
}

export function CommandPalette({
  isOpen,
  onClose,
  theme,
  language,
  mode,
  isSignedIn,
  isAdmin = false,
  activeModel,
  thinkMode,
  onNavigate,
  onOpenSettings,
  onOpenPhaseHub,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copiedCalc, setCopiedCalc] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const t = getTranslations(language);
  const ct = t.commandPalette;

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIdx(0);
      setCopiedCalc(false);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const list: CommandPaletteAction[] = [
      ...(onOpenPhaseHub
        ? [
            {
              id: 'open-phase1',
              category: ct.catNavigate,
              label: `Amberfire ${APP_RELEASE_LABEL} Updates`,
              keywords: 'phase 1 version atf-1- full updates changelog shortcuts guide',
              run: () => onOpenPhaseHub('updates'),
            },
          ]
        : []),
      ...(isSignedIn
        ? [
            {
              id: 'open-settings',
              category: ct.catNavigate,
              label: ct.actionSettings,
              keywords: 'settings model theme language act as expression mode ataf connect',
              run: () => onOpenSettings('ai'),
            },
          ]
        : []),
      {
        id: 'nav-blackjack',
        category: ct.catGames,
        label: ct.actionBlackjack,
        keywords: 'blackjack 21 cards casino game hit stand double split',
        run: () => onNavigate('games', 'blackjack'),
      },
      {
        id: 'nav-uno',
        category: ct.catGames,
        label: `${t.games.names.uno} · ${t.nav.games}`,
        keywords: 'uno cards game wild',
        run: () => onNavigate('games', 'uno'),
      },
      {
        id: 'nav-chess',
        category: ct.catGames,
        label: `${t.games.names.chess} · ${t.nav.games}`,
        keywords: 'chess board game strategy',
        run: () => onNavigate('games', 'chess'),
      },
      {
        id: 'nav-cricket',
        category: ct.catGames,
        label: `${t.games.names.cricket} · ${t.nav.games}`,
        keywords: 'cricket batting bowling six ball sports game',
        run: () => onNavigate('games', 'cricket'),
      },
      {
        id: 'nav-rock-paper-scissors',
        category: ct.catGames,
        label: `${t.games.names.rockpaperscissors} · ${t.nav.games}`,
        keywords: 'rock paper scissors rps quick game',
        run: () => onNavigate('games', 'rockpaperscissors'),
      },
      {
        id: 'nav-chat',
        category: ct.catNavigate,
        label: t.nav.chat,
        keywords: 'chat home ai ask',
        run: () => onNavigate('chat'),
      },
      {
        id: 'nav-code',
        category: ct.catNavigate,
        label: t.nav.code,
        keywords: 'code studio html css python ts',
        run: () => onNavigate('code'),
      },
      {
        id: 'nav-roasts',
        category: ct.catNavigate,
        label: t.nav.roasts,
        keywords: 'roast studio comedy joke',
        run: () => onNavigate('roasts'),
      },
      {
        id: 'nav-ataf-support',
        category: ct.catNavigate,
        label: 'ATAF Support',
        keywords: 'ataf support help websites',
        run: () => window.open(
          'https://sites.google.com/view/ataf-atomic-sup/our-websites?authuser=0',
          '_blank',
          'noopener,noreferrer'
        ),
      },
      ...(isSignedIn
        ? [
            {
              id: 'nav-themes',
              category: ct.catNavigate,
              label: `${t.nav.themes} · ${t.nav.settings}`,
              keywords: 'themes mascot bunny spooder amberfire crimson language',
              run: () => onOpenSettings('display'),
            },
          ]
        : []),
      {
        id: 'nav-family',
        category: ct.catNavigate,
        label: t.nav.family,
        keywords: 'family safety atomic psd child controls',
        run: () => onNavigate('family'),
      },
    ];

    if (isSignedIn && mode !== 'child') {
      list.splice(5, 0, {
        id: 'nav-work',
        category: ct.catNavigate,
        label: t.nav.work,
        keywords: 'work executive email summary review',
        run: () => onNavigate('work'),
      });
    }

    if (isAdmin) {
      list.push({
        id: 'nav-admin',
        category: ct.catNavigate,
        label: t.nav.admin,
        keywords: 'admin console atomic psd telemetry shutdown suspend chat leaderboard shifts timer schedule handoff',
        run: () => onNavigate('admin'),
      });
    }

    if (isSignedIn) {
      for (const m of getModelsForMode(mode)) {
        list.push({
          id: `model-${m.id}`,
          category: ct.catModels,
          label: `${ct.switchModelPrefix} ${t.models[m.id].name}`,
          keywords: `model ${m.id} ${t.models[m.id].name} ${t.models[m.id].badge} settings`,
          shortcut: activeModel === m.id ? ct.activeTag : undefined,
          run: () => onOpenSettings('ai'),
        });
      }
    }

    if (isSignedIn) {
      const speeds: ThinkMode[] = ['fast', 'deep', 'council'];
      for (const sp of speeds) {
        const label = sp === 'fast' ? t.chat.quick : sp === 'deep' ? t.chat.thinkLong : t.chat.council;
        list.push({
          id: `speed-${sp}`,
          category: ct.catSpeed,
          label: `${ct.switchSpeedPrefix} ${label}`,
          keywords: `speed think ${sp} ${label} settings`,
          shortcut: thinkMode === sp ? ct.activeTag : undefined,
          run: () => onOpenSettings('ai'),
        });
      }

      const modesList: AccountMode[] = ['child', 'adult', 'work'];
      for (const md of modesList) {
        list.push({
          id: `mode-${md}`,
          category: ct.catModes,
          label: `${ct.switchModePrefix} ${t.modes[md].toUpperCase()}`,
          keywords: `mode ${md} ${t.modes[md]} settings`,
          shortcut: mode === md ? ct.activeTag : undefined,
          run: () => onOpenSettings('display'),
        });
      }
    }

    return list;
  }, [ct, t, mode, isSignedIn, isAdmin, activeModel, thinkMode, onNavigate, onOpenSettings, onOpenPhaseHub]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.keywords.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
  }, [actions, query]);

  const mathResult = useMemo(() => evaluateQuickMath(query), [query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) setSelectedIdx((i) => (i + 1) % filtered.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) setSelectedIdx((i) => (i - 1 + filtered.length) % filtered.length);
      return;
    }
    if (e.key === 'Enter' && filtered[selectedIdx]) {
      e.preventDefault();
      filtered[selectedIdx].run();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className={`amber-modal-enter w-full max-w-2xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className={`px-4 py-3 border-b ${theme.border} flex items-center gap-3`}>
          <Search className={`w-4 h-4 ${theme.accentText} shrink-0`} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ct.placeholder}
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <kbd className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${theme.border} ${theme.textSecondary}`}>
            ESC
          </kbd>
        </div>

        {mathResult !== null && (
          <div className={`px-4 py-2.5 border-b ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Calculator className={`w-4 h-4 ${theme.accentText} shrink-0`} />
              <div className="text-xs">
                <span className={theme.textSecondary}>{ct.instantCalcLabel}: </span>
                <span className="font-mono font-bold text-sm tabular-nums">{mathResult}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(mathResult);
                setCopiedCalc(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded border ${theme.border} ${theme.bgSurface} inline-flex items-center gap-1`}
            >
              {copiedCalc ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              {copiedCalc ? t.common.copied : t.common.copy}
            </button>
          </div>
        )}

        <div className="max-h-[28rem] overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
          {filtered.length === 0 ? (
            <div className={`px-4 py-8 text-center text-xs ${theme.textSecondary}`}>
              {ct.noMatches}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === selectedIdx;
              const Icon =
                item.id.startsWith('nav-blackjack') || item.id.startsWith('nav-uno') || item.id.startsWith('nav-chess')
                  ? Gamepad2
                  : item.id === 'nav-themes'
                  ? Palette
                  : item.id === 'nav-admin'
                  ? ShieldAlert
                  : item.id === 'open-settings' || item.id.startsWith('mode-')
                  ? Settings
                  : item.id.startsWith('model-')
                  ? Sparkles
                  : Zap;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                    selected ? `${theme.bgSubtle}` : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${selected ? theme.accentText : theme.textSecondary}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      <div className={`text-[11px] ${theme.textSecondary}`}>{item.category}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.shortcut && (
                      <span className={`text-[10px] font-mono font-bold ${theme.accentText}`}>
                        {item.shortcut}
                      </span>
                    )}
                    <ArrowRight className={`w-3.5 h-3.5 ${selected ? 'opacity-100' : 'opacity-30'}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className={`px-4 py-2 border-t ${theme.border} ${theme.bgSubtle} text-[11px] ${theme.textSecondary} flex items-center justify-between`}>
          <span>{ct.footerTip}</span>
          <span className="font-mono">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}
