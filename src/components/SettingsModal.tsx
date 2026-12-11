import React, { useState } from 'react';
import {
  X,
  Zap,
  Brain,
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
} from 'lucide-react';
import {
  AccountMode,
  AiActStyle,
  AppLanguage,
  AppSettings,
  ExpressionLevel,
  ThemeDefinition,
} from '../types';
import { LANGUAGE_OPTIONS } from '../i18n';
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

const ACTING_PRESETS: Array<{ id: AiActStyle; label: string; hint: string }> = [
  { id: 'balanced', label: 'Adaptive', hint: 'Expressive when needed, sharp on facts' },
  { id: 'concise', label: 'Direct & Short', hint: 'Brief, crisp, zero filler' },
  { id: 'expressive', label: 'Warm & Lively', hint: 'Enthusiastic, personable, vivid' },
  { id: 'teacher', label: 'Patient Teacher', hint: 'Step-by-step with clear analogies' },
  { id: 'creative', label: 'Creative Spark', hint: 'Bold brainstorming & fresh angles' },
  { id: 'analyst', label: 'Deep Analyst', hint: 'Rigorous logic, trade-offs & edge cases' },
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

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === msg ? '' : curr));
    }, 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="VEXEL AI Settings"
    >
      <div
        className={`w-full max-w-2xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${theme.border}`}>
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-blue-500 shrink-0" />
            <div>
              <h2 className="text-lg font-bold font-display">Settings</h2>
              <p className={`text-xs ${theme.textSecondary}`}>
                Customize AI behavior, thinking speed, display, audio, and local data.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className={`p-2 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-100`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className={`px-6 pt-3 pb-2 border-b ${theme.border} flex items-center gap-1.5`}>
          {(
            [
              { id: 'ai', label: 'AI & Behavior' },
              { id: 'display', label: 'Display & Audio' },
              { id: 'data', label: 'Account & Data' },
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
              {/* Default Thinking Speed */}
              <div className="space-y-2">
                <label className="text-xs font-bold font-display block">Default Thinking Speed</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                      <div className="text-xs font-semibold">Quick</div>
                      <div
                        className={`text-[11px] ${
                          settings.defaultThinkMode === 'fast' ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        Instant answers with minimal delay.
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
                      <div className="text-xs font-semibold">Think Long</div>
                      <div
                        className={`text-[11px] ${
                          settings.defaultThinkMode === 'deep' ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        Extended step-by-step reasoning and checks.
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Expression Level */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  <label className="text-xs font-bold font-display">AI Expression</label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'auto', label: 'When Needed', desc: 'Smart mood & tone' },
                      { id: 'expressive', label: 'More Expressive', desc: 'Warm & lively' },
                      { id: 'minimal', label: 'Calm / Minimal', desc: 'No mood tags' },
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
                <label className="text-xs font-bold font-display block">How VEXEL Acts</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ACTING_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          behavior: { ...settings.behavior, style: preset.id },
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        settings.behavior.style === preset.id
                          ? `${theme.accentBg} text-white border-transparent`
                          : `${theme.border} ${theme.bgSubtle}`
                      }`}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div
                        className={`text-[10px] ${
                          settings.behavior.style === preset.id ? 'text-white/85' : theme.textSecondary
                        }`}
                      >
                        {preset.hint}
                      </div>
                    </button>
                  ))}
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
                  placeholder="Optional custom instruction: e.g., Act like a supportive tutor, keep replies short..."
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
                    <div className="text-xs font-semibold">Live Web Search in Chat</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      Automatically look up real-time news, weather, scores, and URLs.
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
                  {settings.defaultWebSearch ? 'On' : 'Off'}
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
                    <div className="text-xs font-semibold">App & AI Language</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      Changes both the interface labels and VEXEL AI reply language.
                    </div>
                  </div>
                </div>
                <select
                  aria-label="Select Language"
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
                    <div className="text-xs font-semibold">Active Theme: {theme.name}</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      Mode: {activeMode.toUpperCase()} · {theme.tagline}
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
                  Browse Themes
                </button>
              </div>

              {/* Live Clock Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">Show Live Clock in Chat</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      Display current time and date in the AI Chat header.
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
                  {settings.showChatClock ? 'Shown' : 'Hidden'}
                </button>
              </div>

              {/* Completion Ding Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-2.5">
                  <Bell className={`w-4 h-4 shrink-0 ${settings.completionDing ? 'text-blue-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">AI Done Ding Sound</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      Play a soft completion chime when VEXEL finishes a reply, code build, or brief.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => playCompletionDing(true)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border ${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100 whitespace-nowrap`}
                  >
                    Test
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
                    {settings.completionDing ? 'On' : 'Muted'}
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
                    <div className="text-xs font-semibold">Game Sound Effects</div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      Play synthesized sound cues for moves and wins in Games Arena.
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
                  {settings.gameSounds ? 'On' : 'Muted'}
                </button>
              </div>

              {/* Reduce Motion Toggle */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-4`}
              >
                <div>
                  <div className="text-xs font-semibold">Reduce Animations</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    Turns off mascot bounce/tilt expression animations and transitions.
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
                  {settings.reduceMotion ? 'On' : 'Off'}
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
                      {isSignedIn ? `${userName} (${userEmail || 'Signed in'})` : 'Guest Session'}
                    </div>
                    <div className={`text-[11px] ${theme.textSecondary}`}>
                      {isSignedIn
                        ? 'Full access unlocked: Games, Code Studio, Work Mode, Roasts, Family Safety & cloud chat sync.'
                        : 'Chat and Themes available. Sign in to unlock Games, Code Studio, Work Mode, Roasts & Family Safety.'}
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
                  {isSignedIn ? 'Manage Account' : 'Sign In / Up'}
                </button>
              </div>

              {/* Clear Saved Chats */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">Clear Local Saved Chats</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    Removes locally stored chat threads for the active {isSignedIn ? 'account' : 'guest'} session.
                  </div>
                </div>
                {confirmClearChats ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearSavedChats();
                        setConfirmClearChats(false);
                        notify('Local saved chats cleared.');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-red-600 text-white whitespace-nowrap"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChats(false)}
                      className={`px-2.5 py-1.5 text-xs rounded-md border ${theme.border}`}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChats(true)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${theme.border} text-red-400 hover:bg-red-500/10 flex items-center gap-1.5 whitespace-nowrap`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear Chats
                  </button>
                )}
              </div>

              {/* Clear Code Studio History */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">Clear Code Studio History</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    Removes saved generated code snippets stored in this browser.
                  </div>
                </div>
                {confirmClearCode ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearCodeHistory();
                        setConfirmClearCode(false);
                        notify('Code Studio history cleared.');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-red-600 text-white whitespace-nowrap"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearCode(false)}
                      className={`px-2.5 py-1.5 text-xs rounded-md border ${theme.border}`}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearCode(true)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${theme.border} text-red-400 hover:bg-red-500/10 flex items-center gap-1.5 whitespace-nowrap`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear Code History
                  </button>
                )}
              </div>

              {/* Reset All Settings */}
              <div
                className={`p-3.5 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="text-xs font-semibold">Reset Settings to Defaults</div>
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    Restores Quick thinking speed, Adaptive behavior, Auto expressions, and display defaults.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings(DEFAULT_APP_SETTINGS);
                    notify('All settings restored to defaults.');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${theme.border} ${theme.bgSurface} flex items-center gap-1.5 whitespace-nowrap`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
