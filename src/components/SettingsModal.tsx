import React, { useState } from 'react';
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
} from 'lucide-react';
import {
  AccountMode,
  AiActStyle,
  AppLanguage,
  AppSettings,
  ExpressionLevel,
  ThemeDefinition,
} from '../types';
import { LANGUAGE_OPTIONS, getTranslations } from '../i18n';
import { getModelsForMode, resolveModelForMode } from '../models';
import { DEFAULT_APP_SETTINGS } from '../settings';
import { playCompletionDing } from '../utils/sound';

interface SettingsModalProps {
  isOpen: boolean;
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
  onOpenThemes: () => void;
  onOpenAuth: () => void;
  onClearSavedChats: () => void;
  onClearCodeHistory: () => void;
}

type SettingsTab = 'ai' | 'display' | 'data';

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
  onOpenThemes,
  onOpenAuth,
  onClearSavedChats,
  onClearCodeHistory,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('ai');
  const [confirmClearChats, setConfirmClearChats] = useState(false);
  const [confirmClearCode, setConfirmClearCode] = useState(false);
  const [feedback, setFeedback] = useState('');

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings.title}
    >
      <div
        className={`w-full max-w-2xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden max-h-[90vh] flex flex-col`}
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
        <div className={`px-6 pt-3 pb-2 border-b ${theme.border} flex items-center gap-1.5`}>
          {(
            [
              { id: 'ai', label: t.settings.tabs.ai },
              { id: 'display', label: t.settings.tabs.display },
              { id: 'data', label: t.settings.tabs.data },
            ] as Array<{ id: SettingsTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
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
                        onClick={() =>
                          onUpdateSettings({ ...settings, defaultModel: m.id })
                        }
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
                    onClick={() =>
                      onUpdateSettings({ ...settings, defaultThinkMode: 'fast' })
                    }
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
                    onClick={() =>
                      onUpdateSettings({ ...settings, defaultThinkMode: 'deep' })
                    }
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
                    onClick={() =>
                      onUpdateSettings({ ...settings, defaultThinkMode: 'council' })
                    }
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
                <label className="text-xs font-bold font-display block">{t.settings.howVenexActs}</label>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
