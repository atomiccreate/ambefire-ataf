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
  Settings,
} from 'lucide-react';
import { AppSection, RoastSpice, ThemeDefinition } from '../types';
import { MascotAvatar, VexelThunderboltLogo } from './Branding';

interface GuestFeaturePreviewProps {
  section: AppSection;
  theme: ThemeDefinition;
  onSignIn: () => void;
  onOpenSettings: () => void;
  onGoToChat: () => void;
}

const SAMPLE_FILES: Array<{ path: string; code: string }> = [
  {
    path: 'main.py',
    code: `from tracker import TaskStore

def main():
    store = TaskStore()
    store.add("Build VEXEL AI workflow", priority="high")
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
  onSignIn,
  onOpenSettings,
  onGoToChat,
}: GuestFeaturePreviewProps) {
  const [previewFileIdx, setPreviewFileIdx] = useState(0);
  const [previewSpice, setPreviewSpice] = useState<RoastSpice>('playful');
  const [previewGame, setPreviewGame] = useState<'tictactoe' | 'chess' | 'connect4'>('tictactoe');

  const meta = {
    code: {
      icon: Code2,
      title: 'Code Studio Preview',
      desc: 'Generate any number of files in any language you type, with Quick or Think Long reasoning.',
    },
    roasts: {
      icon: Flame,
      title: 'Roast Studio Preview',
      desc: 'Pick spice levels from kid-safe cartoon jokes to sharp comedy roasts and save your favorites.',
    },
    games: {
      icon: Gamepad2,
      title: 'Games Arena Preview',
      desc: 'Challenge VEXEL AI at Tic-Tac-Toe, Chess, and Connect Four with Easy, Medium, and Hard AI.',
    },
    work: {
      icon: Briefcase,
      title: 'Work Mode Preview',
      desc: 'Draft executive briefs, project plans, emails, and technical specs with custom AI acting styles.',
    },
    family: {
      icon: ShieldCheck,
      title: 'Family Safety Preview',
      desc: 'Create parent-managed groups, enforce Kid-Safe Child Mode under 18, and set daily limits.',
    },
    connect: {
      icon: Sparkles,
      title: 'ATAF Connect',
      desc: 'Already unlocked for Guests.',
    },
    chat: {
      icon: Sparkles,
      title: 'AI Chat',
      desc: 'Already unlocked for Guests.',
    },
    themes: {
      icon: Sparkles,
      title: 'Themes',
      desc: 'Already unlocked for Guests.',
    },
  }[section];

  const Icon = meta.icon;

  return (
    <div className="space-y-5">
      {/* Guest Sign-In Gate + Clarification Banner */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5`}>
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-blue-500" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold font-display">{meta.title}</h2>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`}>
                Sign-In Required to Run & Save
              </span>
            </div>
            <p className={`text-sm ${theme.textSecondary}`}>{meta.desc}</p>
            <p className={`text-xs ${theme.textSecondary}`}>
              Good news: <strong>AI Chat</strong>, <strong>Quick / Think Long</strong>, <strong>Act As</strong>, <strong>Themes</strong>, and <strong>Settings</strong> already work right now as a Guest without signing in.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            className={`px-4 py-2.5 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            <UserCheck className="w-4 h-4" />
            Sign In / Create Account
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className={`px-3.5 py-2.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            <Settings className="w-3.5 h-3.5" />
            Open Settings
          </button>
          <button
            type="button"
            onClick={onGoToChat}
            className={`px-3.5 py-2.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 whitespace-nowrap`}
          >
            Back to AI Chat
          </button>
        </div>
      </div>

      {/* Interactive Read-Only Visual Preview Container */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} overflow-hidden`}>
        <div className={`px-5 py-3 border-b ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Icon className="w-4 h-4 text-blue-500" />
            <span>Interactive Guest Preview</span>
          </div>
          <span className={`text-[11px] ${theme.textSecondary}`}>
            Explore the layout below — sign in to unlock live generation
          </span>
        </div>

        <div className="p-6">
          {section === 'code' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                  <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>Custom Language</div>
                  <div className="text-sm font-bold mt-0.5">Python (or any language you type)</div>
                </div>
                <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                  <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>File Count</div>
                  <div className="text-sm font-bold mt-0.5">You choose exact # of files</div>
                </div>
                <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                  <div className={`text-[11px] font-semibold ${theme.textSecondary}`}>Thinking & Style</div>
                  <div className="text-sm font-bold mt-0.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-blue-500" /> Quick</span>
                    <span>/</span>
                    <span className="inline-flex items-center gap-1"><Brain className="w-3.5 h-3.5 text-indigo-500" /> Think Long</span>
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
                    Sign In to Generate Code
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
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border capitalize transition-colors ${
                      previewSpice === spice
                        ? `${theme.accentBg} text-white border-transparent`
                        : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                    }`}
                  >
                    {spice.replace('-', ' ')}
                  </button>
                ))}
              </div>
              <div className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-5 space-y-2`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold font-display">{SAMPLE_ROASTS[previewSpice].title}</h3>
                  <span className={`text-[11px] font-semibold uppercase ${theme.textSecondary}`}>
                    Sample Roast
                  </span>
                </div>
                <p className="text-sm leading-relaxed">{SAMPLE_ROASTS[previewSpice].text}</p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onSignIn}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    Sign In to Roast Anything
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'games' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { id: 'tictactoe', label: 'Tic-Tac-Toe' },
                      { id: 'chess', label: 'Chess' },
                      { id: 'connect4', label: 'Connect Four' },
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
                    "Ready for a match! Sign in to play Easy, Medium, or Hard."
                  </div>
                </div>
              </div>

              <div className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-6 flex flex-col sm:flex-row items-center justify-between gap-6`}>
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
                    {previewGame === 'tictactoe'
                      ? 'Leveled Tic-Tac-Toe'
                      : previewGame === 'chess'
                      ? 'Full Rules Chess vs VEXEL AI'
                      : 'Connect Four Arcade'}
                  </h3>
                  <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                    Includes live sound effects (toggleable in Settings), AI expressions on wins/moves, match history saved to your account, and Kid-Safe supervision options.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    Sign In to Play
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'work' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2.5`}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <SlidersHorizontal className="w-4 h-4 text-blue-500" />
                  Work Tools & Controls
                </div>
                <ul className={`text-xs space-y-1.5 ${theme.textSecondary}`}>
                  <li>• Executive Briefs, Emails, Project Roadmaps & Spec Reviews</li>
                  <li>• Toggle between Quick drafts or Think Long deep strategy</li>
                  <li>• Custom Act As persona rules (e.g. "Act as Staff PM")</li>
                  <li>• Attach text/spec files directly for analysis</li>
                </ul>
              </div>
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2.5`}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <VexelThunderboltLogo className="w-4 h-4" />
                  Sample Executive Brief Output
                </div>
                <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                  <strong>Q3 Launch Readiness:</strong> Core API latency dropped 42%. Remaining blocker: complete user-acceptance review by Thursday 4 PM.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                >
                  Sign In for Work Mode
                </button>
              </div>
            </div>
          )}

          {section === 'family' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold font-display">Child Profile Example (Age 11)</span>
                  <span className="text-[11px] font-semibold text-emerald-500">Child Mode Active</span>
                </div>
                <p className={`text-xs ${theme.textSecondary}`}>
                  Automatically locks into Kid-Safe AI, blocks Work Mode, restricts Roasts to G-rated jokes, and allows parent game & time-limit rules until turning 18.
                </p>
              </div>
              <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-3`}>
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-blue-500" />
                    Daily Screen Limit
                  </span>
                  <span className="font-mono font-bold">25 / 60 min</span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/20 overflow-hidden">
                  <div className="h-full w-2/5 bg-blue-500 rounded-full" />
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                >
                  Sign In to Create Family Group
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
