import React, { useEffect, useState } from 'react';
import {
  X,
  Zap,
  Brain,
  Users,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Clock,
  Globe,
  Palette,
  Languages,
  Sparkles,
  Trash2,
  RotateCcw,
  UserCheck,
  Check,
  Bell,
  Cpu,
  Code2,
  Flame,
  Gamepad2,
  Briefcase,
  Link2,
  ShieldCheck,
  MessageSquare,
  Lock,
  ArrowRight,
  Compass,
} from 'lucide-react';
import {
  AccountMode,
  AiActStyle,
  AppLanguage,
  AppSection,
  AppSettings,
  ChatFocus,
  ExpressionLevel,
  ThemeDefinition,
} from '../types';
import { LANGUAGE_OPTIONS, getTranslations } from '../i18n';
import { getModelsForMode, resolveModelForMode } from '../models';
import { DEFAULT_APP_SETTINGS } from '../settings';
import { playCompletionDing } from '../utils/sound';
import { APP_RELEASE_LABEL } from '../release';

export type SettingsTab = 'ai' | 'display' | 'workspace' | 'data';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  theme: ThemeDefinition;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  isSignedIn: boolean;
  userName: string;
  userEmail: string;
  activeMode: AccountMode;
  isAdultAccount?: boolean;
  hideWorkMode?: boolean;
  onSwitchMode: (mode: AccountMode) => void;
  onOpenThemes: () => void;
  onNavigateSection: (section: AppSection) => void;
  onOpenAuth: () => void;
  onOpenPhaseHub?: () => void;
  onClearSavedChats: () => void;
  onClearCodeHistory: () => void;
}

const PRESET_IDS: AiActStyle[] = [
  'balanced',
  'concise',
  'expressive',
  'teacher',
  'creative',
  'analyst',
];

export function SettingsModal({
  isOpen,
  initialTab = 'ai',
  onClose,
  theme,
  settings,
  onUpdateSettings,
  language,
  onChangeLanguage,
  isSignedIn,
  userName,
  userEmail,
  activeMode,
  isAdultAccount = true,
  hideWorkMode = false,
  onSwitchMode,
  onOpenThemes,
  onNavigateSection,
  onOpenAuth,
  onOpenPhaseHub,
  onClearSavedChats,
  onClearCodeHistory,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [confirmClearChats, setConfirmClearChats] = useState(false);
  const [confirmClearCode, setConfirmClearCode] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const t = getTranslations(language);

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === msg ? '' : curr));
    }, 2400);
  };

  const localizedMode = t.modes[activeMode] || activeMode;
  const themeTagline = t.themeTaglines[theme.id] || theme.tagline;
  const availableModels = getModelsForMode(activeMode);
  const resolvedDefaultModel = resolveModelForMode(settings.defaultModel, activeMode);

  const launchWorkspaceSection = (sec: AppSection, lockedForGuest = false) => {
    onClose();
    if (lockedForGuest && !isSignedIn) {
      onOpenAuth();
      return;
    }
    onNavigateSection(sec);
  };

  const workspaceItems: Array<{
    id: AppSection;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    requiresSignIn: boolean;
    hidden?: boolean;
  }> = [
    {
      id: 'connect',
      title: t.nav.connect,
      desc: 'Amber Bridge, ChatterChap, JanIsland & Atomic Typing',
      icon: Link2,
      requiresSignIn: false,
    },
    {
      id: 'chat',
      title: t.nav.chat,
      desc: t.app.modeSummary[activeMode],
      icon: MessageSquare,
      requiresSignIn: false,
    },
    {
      id: 'themes',
      title: t.nav.themes,
      desc: `${theme.name} · ${themeTagline}`,
      icon: Palette,
      requiresSignIn: false,
    },
    {
      id: 'code',
      title: t.nav.code,
      desc: t.code.subtitle,
      icon: Code2,
      requiresSignIn: true,
    },
    {
      id: 'roasts',
      title: t.nav.roasts,
      desc: t.roast.adultSub,
      icon: Flame,
      requiresSignIn: true,
    },
    {
      id: 'games',
      title: t.nav.games,
      desc: 'Blackjack, UNO, 21 Duel, Battleship, Chess & Checkers',
      icon: Gamepad2,
      requiresSignIn: true,
    },
    {
      id: 'work',
      title: t.nav.work,
      desc: t.work.subtitle,
      icon: Briefcase,
      requiresSignIn: true,
      hidden: hideWorkMode,
    },
    {
      id: 'family',
      title: t.nav.family,
      desc: t.app.familySafetyGroups,
      icon: ShieldCheck,
      requiresSignIn: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings.title}
    >
      <div
        className={`amber-modal-enter w-full max-w-4xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden max-h-[92vh] min-h-[580px] flex flex-col`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${theme.border}`}>
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-blue-500 shrink-0" />
            <div>
              <h2 className="text-lg font-bold font-display">{t.settings.title}</h2>
              <p className={`text-xs ${theme.textSecondary}`}>{t.settings.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.settings.closeAria}
            className={`p-2 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-100`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className={`px-6 pt-3 pb-2 border-b ${theme.border} flex items-center gap-1.5 overflow-x-auto`}>
          {(
            [
              { id: 'ai', label: t.settings.tabs.ai },
              { id: 'display', label: t.settings.tabs.display },
              { id: 'workspace', label: t.settings.tabs.workspace },
              { id: 'data', label: t.settings.tabs.data },
            ] as Array<{ id: SettingsTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? `${theme.accentBg} text-white`
                  : `${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100`
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {feedback && (
            <div className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-xs font-medium flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="space-y-5">
              {/* Default AI Model */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-blue-500" />
                  <label className="text-xs font-bold font-display">
                    {t.settings.defaultModelTitle}
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableModels.map((m) => {
                    const modelText = t.models[m.id];
                    const isSelected = resolvedDefaultModel === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, defaultModel: m.id });
                          notify(`${t.chat.modelLabel}: ${modelText.name}`);
                        }}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          isSelected
                            ? `${theme.accentBg} text-white border-transparent`
                            : `${theme.border} ${theme.bgSubtle}`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{modelText.name}</span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : `${theme.bgSurface} ${theme.textSecondary}`
                            }`}
                          >
                            {modelText.badge}
                          </span>
                        </div>
                        <div
                          className={`text-[11px] mt-1 ${
                            isSelected ? 'text-white/85' : theme.textSecondary
                          }`}
                        >
                          {modelText.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default Thinking Speed */}
              <div className="space-y-2">
                <label className="text-xs font-bold font-display block">
                  {t.settings.defaultThinkingSpeed}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ ...settings, defaultThinkMode: 'fast' });
                      notify(`${t.chat.thinkingLabel} ${t.chat.quick}`);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors flex items-start gap-2.5 ${
                      settings.defaultThinkMode === 'fast'
                        ? `${theme.accentBg} text-white border-transparent`
                        : `${theme.border} ${theme.bgSubtle}`
                    }`}
                  >
                    <Zap className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold">{t.settings.quickTitle}</div>
                      <div
                        className={`text-[11px] ${
                          settings.defaultThinkMode === 'fast' ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        {t.settings.quickDesc}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ ...settings, defaultThinkMode: 'deep' });
                      notify(`${t.chat.thinkingLabel} ${t.chat.thinkLong}`);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors flex items-start gap-2.5 ${
                      settings.defaultThinkMode === 'deep'
                        ? 'bg-indigo-600 text-white border-transparent'
                        : `${theme.border} ${theme.bgSubtle}`
                    }`}
                  >
                    <Brain className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold">{t.settings.thinkLongTitle}</div>
                      <div
                        className={`text-[11px] ${
                          settings.defaultThinkMode === 'deep' ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        {t.settings.thinkLongDesc}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ ...settings, defaultThinkMode: 'council' });
                      notify(`${t.chat.thinkingLabel} ${t.chat.council}`);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors flex items-start gap-2.5 ${
                      settings.defaultThinkMode === 'council'
                        ? 'bg-emerald-600 text-white border-transparent'
                        : `${theme.border} ${theme.bgSubtle}`
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold">{t.settings.councilTitle}</div>
                      <div
                        className={`text-[11px] ${
                          settings.defaultThinkMode === 'council' ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        {t.settings.councilDesc}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Default Focus Lens */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-blue-500" />
                  <label className="text-xs font-bold font-display">
                    {t.settings.defaultFocusTitle}
                  </label>
                </div>
                <p className={`text-[11px] ${theme.textSecondary}`}>
                  {t.settings.defaultFocusDesc}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(['general', 'research', 'compare', 'code', 'study'] as ChatFocus[]).map((focusOpt) => {
                    const active = settings.defaultFocus === focusOpt;
                    return (
                      <button
                        key={focusOpt}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, defaultFocus: focusOpt });
                          notify(`${t.chat.focusLabel} ${t.chat.focuses[focusOpt]}`);
                        }}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition-colors ${
                          active
                            ? `${theme.accentBg} text-white border-transparent`
                            : `${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`
                        }`}
                      >
                        {t.chat.focuses[focusOpt]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expression Level */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  <label className="text-xs font-bold font-display">{t.settings.aiExpression}</label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'auto', label: t.settings.exprAuto, desc: t.settings.exprAutoDesc },
                      {
                        id: 'expressive',
                        label: t.settings.exprExpressive,
                        desc: t.settings.exprExpressiveDesc,
                      },
                      { id: 'minimal', label: t.settings.exprMinimal, desc: t.settings.exprMinimalDesc },
                    ] as Array<{ id: ExpressionLevel; label: string; desc: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ...settings, expressionLevel: opt.id })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        settings.expressionLevel === opt.id
                          ? `${theme.accentBg} text-white border-transparent`
                          : `${theme.border} ${theme.bgSubtle}`
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div
                        className={`text-[10px] ${
                          settings.expressionLevel === opt.id ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Acting Style Presets & Custom Instruction */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold font-display block">{t.settings.howVenexActs}</label>
                  {(settings.behavior.style !== 'balanced' || settings.behavior.customInstruction.trim()) && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ...settings, behavior: DEFAULT_APP_SETTINGS.behavior })
                      }
                      className={`text-xs font-medium ${theme.accentText} hover:underline`}
                    >
                      {t.common.reset}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESET_IDS.map((presetId) => {
                    const preset = t.chat.presets[presetId];
                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            behavior: { ...settings.behavior, style: presetId },
                          })
                        }
                        className={`p-2.5 rounded-lg border text-left transition-colors ${
                          settings.behavior.style === presetId
                            ? `${theme.accentBg} text-white border-transparent`
                            : `${theme.border} ${theme.bgSubtle}`
                        }`}
                      >
                        <div className="text-xs font-semibold">{preset.label}</div>
                        <div
                          className={`text-[10px] ${
                            settings.behavior.style === presetId ? 'text-white/85' : theme.textSecondary
                          }`}
                        >
                          {preset.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={400}
                  value={settings.behavior.customInstruction}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      behavior: { ...settings.behavior, customInstruction: e.target.value },
                    })
                  }
                  placeholder={t.settings.customInstructionPlaceholder}
                  className={`w-full px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
                />
              </div>

              {/* Default Live Web Search */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">{t.settings.liveWebSearchTitle}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.settings.liveWebSearchDesc}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      defaultWebSearch: !settings.defaultWebSearch,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    settings.defaultWebSearch
                      ? 'bg-blue-600 text-white'
                      : `${theme.bgSurface} border ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  {settings.defaultWebSearch ? t.common.on : t.common.off}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'display' && (
            <div className="space-y-4">
              {/* Account Mode Switcher */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} space-y-2.5`}
              >
                <div className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">{t.settings.accountModeTitle}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.settings.accountModeDesc}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['child', 'adult', 'work'] as AccountMode[]).map((m) => {
                    const blocked =
                      (!isSignedIn && m === 'work') ||
                      (m === 'work' && hideWorkMode) ||
                      (m !== 'child' && !isAdultAccount);
                    const active = activeMode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          onSwitchMode(m);
                          if (!blocked) {
                            notify(`${t.nav.mode}: ${t.modes[m].toUpperCase()}`);
                          }
                        }}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors flex items-center justify-center gap-1.5 ${
                          active
                            ? `${theme.accentBg} text-white border-transparent`
                            : blocked
                            ? `opacity-55 ${theme.border} ${theme.bgSurface} ${theme.textSecondary}`
                            : `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`
                        }`}
                      >
                        <span className="capitalize">{t.modes[m]}</span>
                        {blocked && <Lock className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language Selector */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="flex items-center gap-2.5">
                  <Languages className="w-4 h-4 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">{t.settings.appAiLanguageTitle}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.settings.appAiLanguageDesc}
                    </div>
                  </div>
                </div>
                <select
                  aria-label={t.settings.selectLanguageAria}
                  value={language}
                  onChange={(e) => onChangeLanguage(e.target.value as AppLanguage)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary}`}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="bg-slate-900 text-white">
                      {opt.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>

              {/* Theme Shortcut */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="flex items-center gap-2.5">
                  <Palette className="w-4 h-4 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">
                      {t.settings.activeThemeLabel(theme.name)}
                    </div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.nav.mode}: {localizedMode.toUpperCase()} · {themeTagline}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenThemes();
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${theme.accentBg} text-white whitespace-nowrap`}
                >
                  {t.settings.browseThemes}
                </button>
              </div>

              {/* Live Clock Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">{t.settings.showLiveClockTitle}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.settings.showLiveClockDesc}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, showChatClock: !settings.showChatClock })
                  }
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    settings.showChatClock
                      ? 'bg-blue-600 text-white'
                      : `${theme.bgSurface} border ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  {settings.showChatClock ? t.common.shown : t.common.hidden}
                </button>
              </div>

              {/* Completion Ding Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-2.5">
                  <Bell className={`w-4 h-4 shrink-0 ${settings.completionDing ? 'text-blue-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">{t.settings.dingTitle}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.settings.dingDesc}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => playCompletionDing(true)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border ${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100 whitespace-nowrap`}
                  >
                    {t.common.test}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !settings.completionDing;
                      onUpdateSettings({ ...settings, completionDing: next });
                      if (next) playCompletionDing(true);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      settings.completionDing
                        ? 'bg-blue-600 text-white'
                        : `${theme.bgSurface} border ${theme.border} ${theme.textSecondary}`
                    }`}
                  >
                    {settings.completionDing ? t.common.on : t.common.muted}
                  </button>
                </div>
              </div>

              {/* Game Sounds Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-2.5">
                  {settings.gameSounds ? (
                    <Volume2 className="w-4 h-4 text-blue-500 shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-semibold">{t.settings.gameSoundsTitle}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {t.settings.gameSoundsDesc}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, gameSounds: !settings.gameSounds })
                  }
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    settings.gameSounds
                      ? 'bg-blue-600 text-white'
                      : `${theme.bgSurface} border ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  {settings.gameSounds ? t.common.on : t.common.muted}
                </button>
              </div>

              {/* Reduce Motion Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div>
                  <div className="text-xs font-semibold">{t.settings.reduceMotionTitle}</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    {t.settings.reduceMotionDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, reduceMotion: !settings.reduceMotion })
                  }
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    settings.reduceMotion
                      ? 'bg-blue-600 text-white'
                      : `${theme.bgSurface} border ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  {settings.reduceMotion ? t.common.on : t.common.off}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'workspace' && (
            <div className="space-y-4">
              {/* Unlock Status / Guest Sign In Banner */}
              <div
                className={`p-4 rounded-xl border ${
                  isSignedIn
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-amber-500/40 bg-amber-500/10'
                } flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold font-display">
                    {isSignedIn
                      ? t.settings.workspaceUnlockedTitle
                      : t.settings.workspaceGuestTitle}
                  </div>
                  <p className={`text-[11px] ${theme.textSecondary}`}>
                    {isSignedIn
                      ? t.settings.workspaceUnlockedDesc
                      : t.settings.workspaceGuestDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white whitespace-nowrap shrink-0`}
                >
                  {isSignedIn ? t.settings.manageAccount : t.settings.signInUp}
                </button>
              </div>

              {/* Direct App & ATAF Connect Launcher Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {workspaceItems
                  .filter((item) => !item.hidden)
                  .map((item) => {
                    const Icon = item.icon;
                    const locked = item.requiresSignIn && !isSignedIn;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => launchWorkspaceSection(item.id, locked)}
                        className={`p-3.5 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${theme.border} ${theme.bgSubtle} hover:opacity-90`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${theme.accentText}`} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold font-display flex items-center gap-1.5">
                              <span className="truncate">{item.title}</span>
                              {locked && <Lock className="w-3 h-3 opacity-70 shrink-0" />}
                            </div>
                            <p className={`text-[11px] line-clamp-2 mt-0.5 ${theme.textSecondary}`}>
                              {item.desc}
                            </p>
                          </div>
                        </div>
                        <span className={`text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${theme.accentText}`}>
                          {locked ? t.settings.signInUp : t.settings.openHubBtn}
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {activeTab === 'data' && (
            <div className="space-y-4">
              {/* Account Status */}
              <div
                className={`p-4 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserCheck className="w-4 h-4 text-blue-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {isSignedIn
                        ? t.settings.signedInLabel(userName, userEmail)
                        : t.settings.guestSession}
                    </div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {isSignedIn ? t.settings.signedInDesc : t.settings.guestDesc}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${theme.accentBg} text-white whitespace-nowrap`}
                >
                  {isSignedIn ? t.settings.manageAccount : t.settings.signInUp}
                </button>
              </div>

              {/* Clear Saved Chats */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">{t.settings.clearSavedChatsTitle}</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    {isSignedIn
                      ? t.settings.clearSavedChatsDescAccount
                      : t.settings.clearSavedChatsDescGuest}
                  </div>
                </div>
                {confirmClearChats ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearSavedChats();
                        setConfirmClearChats(false);
                        notify(t.settings.clearedChatsFeedback);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-red-600 text-white whitespace-nowrap"
                    >
                      {t.common.confirmClear}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChats(false)}
                      className={`px-2.5 py-1.5 text-xs rounded-md border ${theme.border}`}
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChats(true)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${theme.border} text-red-400 hover:bg-red-500/10 flex items-center gap-1.5 whitespace-nowrap`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.settings.clearChatsBtn}
                  </button>
                )}
              </div>

              {/* Clear Code Studio History */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">{t.settings.clearCodeHistoryTitle}</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    {t.settings.clearCodeHistoryDesc}
                  </div>
                </div>
                {confirmClearCode ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearCodeHistory();
                        setConfirmClearCode(false);
                        notify(t.settings.clearedCodeFeedback);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-red-600 text-white whitespace-nowrap"
                    >
                      {t.common.confirmClear}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearCode(false)}
                      className={`px-2.5 py-1.5 text-xs rounded-md border ${theme.border}`}
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearCode(true)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${theme.border} text-red-400 hover:bg-red-500/10 flex items-center gap-1.5 whitespace-nowrap`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.settings.clearCodeBtn}
                  </button>
                )}
              </div>

              {/* Reset All Settings */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">{t.settings.resetDefaultsTitle}</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    {t.settings.resetDefaultsDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings(DEFAULT_APP_SETTINGS);
                    notify(t.settings.resetFeedback);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${theme.border} ${theme.bgSurface} flex items-center gap-1.5 whitespace-nowrap`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.settings.resetDefaultsBtn}
                </button>
              </div>

              {/* Release & Version Info */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">Amberfire Release</div>
                  <div className={`text-[11px] font-mono ${theme.textSecondary}`}>
                    {APP_RELEASE_LABEL}
                  </div>
                </div>
                {onOpenPhaseHub && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPhaseHub();
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md ${theme.accentBg} ${theme.accentHover} text-white whitespace-nowrap`}
                  >
                    Open Release Updates
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
