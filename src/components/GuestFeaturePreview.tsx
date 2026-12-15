import React, { useState } from 'react';
import {
  Code2,
  Flame,
  Gamepad2,
  Briefcase,
  ShieldCheck,
  Lock,
  Sparkles,
  Zap,
  Brain,
  SlidersHorizontal,
  Clock,
  FileCode2,
  UserCheck,
  Link2,
} from 'lucide-react';
import { AppLanguage, AppSection, RoastSpice, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';
import { MascotAvatar, VenexThunderboltLogo } from './Branding';

interface GuestFeaturePreviewProps {
  section: AppSection;
  theme: ThemeDefinition;
  language?: AppLanguage;
  onSignIn: () => void;
  onGoToChat: () => void;
}

const SAMPLE_FILES: Array<{ path: string; code: string }> = [
  {
    path: 'main.py',
    code: `from tracker import TaskStore

def main():
    store = TaskStore()
    store.add("Build Amberfire workflow", priority="high")
    store.add("Test custom multi-file export", priority="medium")
    print(store.summary())

if __name__ == "__main__":
    main()`,
  },
  {
    path: 'tracker.py',
    code: `from dataclasses import dataclass, field

@dataclass
class TaskStore:
    items: list[dict] = field(default_factory=list)

    def add(self, title: str, priority: str = "normal") -> None:
        self.items.append({"title": title, "priority": priority, "done": False})

    def summary(self) -> str:
        return f"{len(self.items)} tasks queued for ATAF studio."`,
  },
];

const SAMPLE_ROASTS: Record<RoastSpice, { title: string; text: string }> = {
  'kid-safe': {
    title: 'Missing Left Sock Alert',
    text: 'You organize your backpack like a squirrel hiding acorns in a tornado — somehow your homework is always in the snack pocket.',
  },
  playful: {
    title: '27 Open Browser Tabs',
    text: 'Your laptop fan sounds like a jet engine just to keep 27 "I will read this later" tabs alive from three weeks ago.',
  },
  savage: {
    title: 'Zero-Test Deploy Club',
    text: 'You treat "it worked on my machine" like a legally binding warranty and push straight to main on a Friday afternoon.',
  },
  'work-banter': {
    title: 'Quick 5-Minute Sync',
    text: 'Your "quick 5-minute sync" calendar invite has three agenda items, twelve stakeholders, and no end time.',
  },
};

export function GuestFeaturePreview({
  section,
  theme,
  language = 'en',
  onSignIn,
  onGoToChat,
}: GuestFeaturePreviewProps) {
  const [previewFileIdx, setPreviewFileIdx] = useState(0);
  const [previewSpice, setPreviewSpice] = useState<RoastSpice>('playful');
  const [previewGame, setPreviewGame] = useState<'blackjack' | 'uno' | 'battleship' | 'tictactoe' | 'chess' | 'connect4'>('blackjack');

  const t = getTranslations(language);

  const iconMap: Partial<Record<AppSection, typeof Code2>> = {
    code: Code2,
    roasts: Flame,
    games: Gamepad2,
    work: Briefcase,
    family: ShieldCheck,
    connect: Link2,
    chat: Sparkles,
    themes: Sparkles,
    admin: ShieldCheck,
  };

  const Icon = iconMap[section] ?? Sparkles;
  const previewTitleMap = t.preview.titles as Partial<Record<AppSection, string>>;
  const previewDescMap = t.preview.descs as Partial<Record<AppSection, string>>;
  const title = previewTitleMap[section] ?? t.nav.admin;
  const desc = previewDescMap[section] ?? t.preview.signInRequired;

  return (
    <div className="space-y-5">
      {/* Guest Sign-In Gate + Clarification Banner */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5`}>
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-amber-500" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold font-display">{title}</h2>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`}>
                {t.preview.signInRequired}
              </span>
            </div>
            <p className={`text-sm ${theme.textSecondary}`}>{desc}</p>
            <p className={`text-xs ${theme.textSecondary}`}>{t.preview.guestGoodNews}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            className={`px-4 py-2.5 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            <UserCheck className="w-4 h-4" />
            {t.preview.signInCreateBtn}
          </button>
          <button
            type="button"
            onClick={onGoToChat}
            className={`px-3.5 py-2.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 whitespace-nowrap`}
          >
            {t.preview.backToChatBtn}
          </button>
        </div>
      </div>

      {/* Interactive Read-Only Visual Preview Container */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} overflow-hidden`}>
        <div className={`px-5 py-3 border-b ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Icon className={`w-4 h-4 ${theme.accentText}`} />
            <span>{t.preview.interactivePreview}</span>
          </div>
          <span className={`text-[11px] ${theme.textSecondary}`}>{t.preview.exploreHint}</span>
        </div>

        <div className="p-6">
          {section === 'code' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                  <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>
                    {t.preview.codeLangLabel}
                  </div>
                  <div className="text-sm font-bold mt-0.5">{t.preview.codeLangVal}</div>
                </div>
                <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                  <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>
                    {t.preview.codeFilesLabel}
                  </div>
                  <div className="text-sm font-bold mt-0.5">{t.preview.codeFilesVal}</div>
                </div>
                <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                  <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>
                    {t.preview.codeStyleLabel}
                  </div>
                  <div className="text-sm font-bold mt-0.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-500" /> {t.chat.quick}
                    </span>
                    <span>/</span>
                    <span className="inline-flex items-center gap-1">
                      <Brain className="w-3.5 h-3.5 text-indigo-500" /> {t.chat.thinkLong}
                    </span>
                  </div>
                </div>
              </div>

              <div className={`rounded-xl border ${theme.border} overflow-hidden`}>
                <div className={`px-4 py-2 border-b ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-1.5">
                    {SAMPLE_FILES.map((file, idx) => (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setPreviewFileIdx(idx)}
                        className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-md inline-flex items-center gap-1.5 ${
                          previewFileIdx === idx
                            ? `${theme.accentBg} text-white`
                            : `${theme.bgSurface} ${theme.textSecondary}`
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5" />
                        {file.path}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md ${theme.accentBg} text-white`}
                  >
                    {t.preview.signInGenCode}
                  </button>
                </div>
                <pre className={`p-4 text-xs font-mono overflow-x-auto leading-relaxed ${theme.bgPage}`}>
                  <code>{SAMPLE_FILES[previewFileIdx].code}</code>
                </pre>
              </div>
            </div>
          )}

          {section === 'roasts' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(['kid-safe', 'playful', 'savage', 'work-banter'] as RoastSpice[]).map((spice) => (
                  <button
                    key={spice}
                    type="button"
                    onClick={() => setPreviewSpice(spice)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      previewSpice === spice
                        ? `${theme.accentBg} text-white border-transparent`
                        : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                    }`}
                  >
                    {t.roast.spices[spice]}
                  </button>
                ))}
              </div>
              <div className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-5 space-y-2`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold font-display">{SAMPLE_ROASTS[previewSpice].title}</h3>
                  <span className={`text-[11px] font-semibold uppercase ${theme.textSecondary}`}>
                    {t.preview.sampleRoastBadge}
                  </span>
                </div>
                <p className="text-sm leading-relaxed">{SAMPLE_ROASTS[previewSpice].text}</p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onSignIn}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    {t.preview.signInRoast}
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'games' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'blackjack', label: t.games.names.blackjack },
                      { id: 'uno', label: t.games.names.uno },
                      { id: 'battleship', label: t.games.names.battleship },
                      { id: 'chess', label: t.games.names.chess },
                      { id: 'connect4', label: t.games.names.connect4 },
                      { id: 'tictactoe', label: t.games.names.tictactoe },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPreviewGame(g.id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${
                        previewGame === g.id
                          ? `${theme.accentBg} text-white border-transparent`
                          : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <MascotAvatar theme={theme} sizeClass="w-9 h-9" mood="playful" />
                  <div className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs`}>
                    {t.preview.gamesBubble}
                  </div>
                </div>
              </div>

              <div className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-6 flex flex-col sm:flex-row items-center justify-between gap-6`}>
                {previewGame === 'blackjack' && (
                  <div className="p-4 rounded-xl bg-[#0F5132] border border-emerald-500/35 flex items-center justify-center gap-2.5 w-48 shrink-0">
                    <div className="w-14 h-20 rounded-lg border-2 border-slate-200 bg-white text-slate-900 p-1.5 flex flex-col justify-between shadow-lg -rotate-6">
                      <span className="text-[10px] font-black">A♠</span>
                      <span className="text-xl font-black self-center">♠</span>
                      <span className="text-[10px] font-black self-end rotate-180">A♠</span>
                    </div>
                    <div className="w-14 h-20 rounded-lg border-2 border-slate-200 bg-white text-red-600 p-1.5 flex flex-col justify-between shadow-lg rotate-6">
                      <span className="text-[10px] font-black">K♥</span>
                      <span className="text-xl font-black self-center">♥</span>
                      <span className="text-[10px] font-black self-end rotate-180">K♥</span>
                    </div>
                  </div>
                )}
                {previewGame === 'uno' && (
                  <div className="p-4 rounded-xl bg-[#0F2B24] border border-emerald-500/35 flex items-center justify-center gap-2.5 w-48 shrink-0">
                    <div className="w-14 h-20 rounded-lg border-2 border-rose-300/80 bg-gradient-to-br from-rose-600 to-red-700 text-white p-1.5 flex flex-col justify-between shadow-lg -rotate-6">
                      <span className="text-[10px] font-black">7</span>
                      <span className="text-lg font-black self-center">7</span>
                      <span className="text-[10px] font-black self-end rotate-180">7</span>
                    </div>
                    <div className="w-14 h-20 rounded-lg border-2 border-amber-300/80 bg-gradient-to-br from-slate-800 to-slate-950 text-amber-300 p-1.5 flex flex-col justify-between shadow-lg rotate-6">
                      <span className="text-[10px] font-black">+4</span>
                      <span className="text-sm font-black self-center">WILD</span>
                      <span className="text-[10px] font-black self-end rotate-180">+4</span>
                    </div>
                  </div>
                )}
                {previewGame === 'battleship' && (
                  <div className="grid grid-cols-5 gap-1.5 p-3 rounded-xl bg-[#0A192F] border border-cyan-500/35 w-44 shrink-0">
                    {[
                      'miss', '', '', 'hit', 'hit',
                      '', 'ship', '', '', '',
                      '', 'ship', 'miss', '', '',
                      '', '', '', 'hit', '',
                      'miss', '', '', '', '',
                    ].map((cell, i) => (
                      <div
                        key={i}
                        className={`h-6 rounded border flex items-center justify-center ${
                          cell === 'hit'
                            ? 'bg-red-600/80 border-orange-400'
                            : cell === 'ship'
                            ? 'bg-slate-500 border-slate-300'
                            : cell === 'miss'
                            ? 'bg-slate-800 border-slate-700'
                            : 'bg-[#0F2942] border-cyan-500/25'
                        }`}
                      >
                        {cell === 'miss' && <span className="w-1.5 h-1.5 rounded-full bg-cyan-300/70" />}
                      </div>
                    ))}
                  </div>
                )}
                {previewGame === 'tictactoe' && (
                  <div className="grid grid-cols-3 gap-2 w-40 shrink-0">
                    {['X', 'O', '', 'O', 'X', '', '', '', 'X'].map((cell, i) => (
                      <div
                        key={i}
                        className={`h-12 rounded-lg border ${theme.border} ${theme.bgSurface} flex items-center justify-center text-lg font-extrabold font-display ${
                          cell === 'X' ? 'text-blue-500' : cell === 'O' ? 'text-amber-500' : ''
                        }`}
                      >
                        {cell}
                      </div>
                    ))}
                  </div>
                )}
                {previewGame === 'chess' && (
                  <div className="grid grid-cols-4 gap-0.5 w-40 h-40 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                    {Array.from({ length: 16 }).map((_, i) => {
                      const dark = (Math.floor(i / 4) + (i % 4)) % 2 === 1;
                      const pieces: Record<number, string> = { 0: '♜', 1: '♞', 5: '♟', 10: '♘', 14: '♙', 15: '♔' };
                      return (
                        <div
                          key={i}
                          className={`flex items-center justify-center text-lg ${
                            dark ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-900'
                          }`}
                        >
                          {pieces[i] || ''}
                        </div>
                      );
                    })}
                  </div>
                )}
                {previewGame === 'connect4' && (
                  <div className="grid grid-cols-5 gap-1.5 p-3 rounded-xl bg-blue-700 shrink-0">
                    {[
                      '', '', '', '', '',
                      '', 'R', '', '', '',
                      '', 'Y', 'R', '', '',
                      'R', 'Y', 'Y', 'R', '',
                    ].map((disc, i) => (
                      <div
                        key={i}
                        className={`w-6 h-6 rounded-full ${
                          disc === 'R' ? 'bg-rose-500' : disc === 'Y' ? 'bg-amber-400' : 'bg-slate-900/60'
                        }`}
                      />
                    ))}
                  </div>
                )}
                <div className="space-y-3 flex-1">
                  <h3 className="text-base font-bold font-display">
                    {t.preview.gameTitles[previewGame]}
                  </h3>
                  <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                    {t.preview.gamesExtraDesc}
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    {t.preview.signInPlay}
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'work' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2.5`}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <SlidersHorizontal className={`w-4 h-4 ${theme.accentText}`} />
                  {t.preview.workToolsTitle}
                </div>
                <ul className={`text-xs space-y-1.5 ${theme.textSecondary}`}>
                  {t.preview.workBullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2.5`}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <VenexThunderboltLogo className="w-4 h-4" />
                  {t.preview.sampleBriefTitle}
                </div>
                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                  {t.preview.sampleBriefBody}
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                >
                  {t.preview.signInWork}
                </button>
              </div>
            </div>
          )}

          {section === 'family' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold font-display">{t.preview.childProfileExample}</span>
                  <span className="text-[11px] font-semibold text-emerald-500">
                    {t.preview.childModeActive}
                  </span>
                </div>
                <p className={`text-xs ${theme.textSecondary}`}>{t.preview.childProfileDesc}</p>
              </div>
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-3`}>
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Clock className={`w-3.5 h-3.5 ${theme.accentText}`} />
                    {t.preview.dailyScreenLimit}
                  </span>
                  <span className="font-mono font-bold">{t.preview.screenLimitSample}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/20 overflow-hidden">
                  <div className={`h-full w-2/5 ${theme.accentBg} rounded-full`} />
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                >
                  {t.preview.signInFamily}
                </button>
              </div>
            </div>
          )}
          {section === 'connect' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2`}>
                <div className="text-sm font-bold font-display">ChatterChap</div>
                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                  {t.connect.builtInDescs.chatterchap}
                </p>
              </div>
              <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2`}>
                <div className="text-sm font-bold font-display">JanIsland & Atomic Typing</div>
                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                  {t.connect.builtInDescs.janisland}
                </p>
              </div>
              <div className={`p-5 rounded-xl border ${theme.border} ${theme.bgSubtle} flex flex-col justify-between gap-3`}>
                <div className="space-y-1">
                  <div className="text-sm font-bold font-display">Amber Bridge</div>
                  <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                    {t.preview.descs.connect}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white self-start`}
                >
                  {t.preview.signInCreateBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
