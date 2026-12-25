import { AppSection } from './types';

export const APP_RELEASE_PHASE = 'Phase 2';
export const APP_VERSION = 'atf-1.5';
export const APP_RELEASE_LABEL = `${APP_RELEASE_PHASE} · ${APP_VERSION}`;

export interface PhaseHighlight {
  id: string;
  title: string;
  detail: string;
  targetSection: AppSection;
  requiresSignIn?: boolean;
  adminOnly?: boolean;
}

export interface PhaseUpdateCategory {
  id: string;
  category: string;
  summary: string;
  items: string[];
  targetSection?: AppSection;
  requiresSignIn?: boolean;
  adminOnly?: boolean;
}

export interface PhaseGuideItem {
  id: string;
  title: string;
  tag: string;
  description: string;
}

export interface PhaseShortcutItem {
  keys: string;
  action: string;
  scope: string;
}

export const PHASE_ONE_HIGHLIGHTS: PhaseHighlight[] = [
  {
    id: 'phase-two-atomic-psd',
    title: 'Atomic PSD Auto-Reports & Consent-Based Location',
    detail:
      'Suspicious AI safety signals are reported for verified Google accounts. Location is never collected automatically and is only attached when you opt in for that report.',
    targetSection: 'family',
    requiresSignIn: true,
  },
  {
    id: 'ai-pdf-canvas',
    title: 'Adaptive AI, Live Canvas & Instant PDF Export',
    detail:
      'Switch models, thinking speed, and Focus lenses from Settings, preview HTML/CSS/SVG live side-by-side, and export any response or Work brief to PDF.',
    targetSection: 'chat',
  },
  {
    id: 'ataf-connect-sync',
    title: 'Claude-Style ATAF Connect & One-Click Sync',
    detail:
      'Featured ATAF apps (ChatterChap, Janisland, Atomic Typing) plus any custom website you add—hit Sync to App once with zero interruptions.',
    targetSection: 'connect',
    requiresSignIn: true,
  },
  {
    id: 'games-leaderboard',
    title: 'Live Games Arena & Global Rankings',
    detail:
      'Play Blackjack, UNO, 21 Duel, Battleship, Chess, Checkers, Reversi, Connect Four, and Tic-Tac-Toe with real-time Points, Wins, and Win Streak rankings.',
    targetSection: 'games',
    requiresSignIn: true,
  },
  {
    id: 'code-roast-studios',
    title: 'Multi-File Code & Roast Studios',
    detail:
      'Generate multi-file engineering projects or witty kid-safe, playful, and work-banter roasts with custom acting styles and sound alerts.',
    targetSection: 'code',
    requiresSignIn: true,
  },
  {
    id: 'atomic-psd-admin',
    title: 'Atomic PSD, Monitor Shifts & Admin Command Center',
    detail:
      'Real-time security monitoring, AI demand & guest quota visibility, Admin Focus Pad & Monitor Shifts, instant account suspension/restoration, and Switch to Real Page.',
    targetSection: 'admin',
    requiresSignIn: true,
    adminOnly: true,
  },
];

export const PHASE_ONE_FULL_UPDATES: PhaseUpdateCategory[] = [
  {
    id: 'upd-phase-two-psd',
    category: 'Phase 2 ATF-1.5 · Atomic PSD & Account Safety',
    summary: 'Clear reporting requirements, privacy controls, and review actions.',
    targetSection: 'family',
    requiresSignIn: true,
    items: [
      'Atomic PSD cloud reports require a verified Google account; automated safety signals are submitted for eligible signed-in users.',
      'Device location is not collected by default. Users may request browser location for an individual report with explicit consent.',
      'Admins can mark a report clear without acting on the user, or ban the account for an admin-selected duration.',
      'The admin-only Updates and Guide tabs explain this release and the report-review workflow.',
    ],
  },
  {
    id: 'upd-ai-guest',
    category: 'AI Chat, PDF Export & Guest Mode Caps',
    summary: 'Smarter streaming responses, live visual previews, and clear daily Guest guardrails.',
    targetSection: 'chat',
    items: [
      'Guest Mode now enforces 50 daily quotas and 50 AI responses per UTC day across device and network checks.',
      'Live Guest counter in the chat header displays remaining daily quotas and responses in real time with 1-click Sign In.',
      'Instant PDF export directly from AI chat messages and Work Workspace executive briefs.',
      'Side-by-side Live Canvas previews HTML, CSS, and SVG snippets directly next to the conversation.',
      'Locked Thinking Speed and Focus Lens controls displayed clearly in Settings so signed-in behavior stays consistent.',
      'Per-user AI rest protection pauses heavy bursts for one active account without impacting other users.',
    ],
  },
  {
    id: 'upd-connect',
    category: 'ATAF Connect (Claude-Style One-Click Sync)',
    summary: 'Streamlined external app connectors built for zero-interruption workflows.',
    targetSection: 'connect',
    requiresSignIn: true,
    items: [
      'Pre-loaded top 3 ATAF websites: ChatterChap, Janisland, and Atomic Typing.',
      'Add any additional website with just a Site Name and URL—no complex webhook setup required.',
      'Single-click "Sync to App" connects immediately, auto-fills your handle, and fetches live page context silently.',
      'Batch "Sync All Apps" button and quick "Ask in Chat" launch chips modeled after Claude Connectors.',
    ],
  },
  {
    id: 'upd-games',
    category: '9 Strategy & Card Games + Live Leaderboard',
    summary: 'Real-time competitive scoring across all signed-in players.',
    targetSection: 'games',
    requiresSignIn: true,
    items: [
      'Full suite: Blackjack, UNO, 21 Duel, Battleship, Chess, Checkers, Reversi, Connect Four, and Tic-Tac-Toe.',
      'Live Leaderboard tracking Global Points, Total Wins, Win Rate, and Best Win Streaks.',
      'Clean single-player & AI difficulty modes paired with sound completion chimes.',
    ],
  },
  {
    id: 'upd-studios',
    category: 'Code Studio, Roast Studio & Executive Work',
    summary: 'Dedicated multi-file engineering, humor, and document productivity suites.',
    targetSection: 'code',
    requiresSignIn: true,
    items: [
      'Code Studio builds multi-file HTML/TS/CSS/Python architectures with runnable previews.',
      'Roast Studio supports Kid-Safe, Playful, and Work-Banter tone filters with custom acting styles.',
      'Work Hub converts rough bullets into polished memos, schedules, and downloadable PDFs.',
    ],
  },
  {
    id: 'upd-personalization',
    category: 'Themes, Languages & Family Safety',
    summary: 'Personalization and under-18 screen guardrails across all devices.',
    targetSection: 'family',
    requiresSignIn: true,
    items: [
      '12 curated color themes including Ember, Midnight, Crimson, Forest, Ocean, and Mascot themes.',
      'Multi-language UI translation synchronized across navigation, chat, settings, and games.',
      'Family Safety groups enforce daily screen-time budgets and automatic 18+ graduation.',
    ],
  },
  {
    id: 'upd-admin',
    category: 'Atomic PSD, Admin Focus Pad & Monitor Shifts',
    summary: 'Enterprise moderation tools, shared shift schedules, and live admin operations.',
    targetSection: 'admin',
    requiresSignIn: true,
    adminOnly: true,
    items: [
      'Admin Focus Pad & Countdown Timer relocated exclusively to Admin Console with shared handoff notes and PDF export.',
      'Monitor Work Times & Shifts board synced in real time between verified admins (Clock In, Complete, Focus Area, Duration).',
      'Live telemetry flags guest daily usage (X/50), suspicious bursts, and one-click Suspend/Restore actions.',
      'New CLI commands (/shifts, /clockin) plus Switch to Real Page preview and private Admin Team Chat.',
    ],
  },
];

export const PHASE_ONE_MODELS_GUIDE: PhaseGuideItem[] = [
  {
    id: 'guide-fast',
    title: 'Quick Thinking Mode',
    tag: 'Low Latency',
    description:
      'Best for fast Q&A, quick edits, game rules, and concise summaries with immediate token streaming.',
  },
  {
    id: 'guide-deep',
    title: 'Think Longer Mode',
    tag: 'Structured Reasoning',
    description:
      'Allocates deeper reasoning steps for math proofs, multi-file debugging, architectural reviews, and long PDFs.',
  },
  {
    id: 'guide-council',
    title: 'Council Consensus Mode',
    tag: 'Multi-Angle',
    description:
      'Evaluates trade-offs from technical, product, and creative viewpoints before synthesizing a final recommendation.',
  },
  {
    id: 'guide-guest',
    title: 'Guest vs. Signed-In Access',
    tag: '50/Day Cap',
    description:
      'Guest accounts receive 50 quotas and 50 responses per UTC day in AI Chat. Sign in for Play, Studios, ATAF Connect, and full persistence.',
  },
];

export const PHASE_ONE_SHORTCUTS: PhaseShortcutItem[] = [
  { keys: 'Ctrl + K / ⌘K', action: 'Open Command Palette & Quick Calculator', scope: 'Global' },
  { keys: 'Enter', action: 'Send prompt or execute active command', scope: 'AI Chat' },
  { keys: 'Shift + Enter', action: 'Insert new line inside prompt box', scope: 'AI Chat' },
  { keys: 'Esc', action: 'Close Command Palette or active modal', scope: 'Global' },
  { keys: '/shifts · /clockin', action: 'Open Monitor Shifts or clock into a live shift', scope: 'Admin CLI' },
  { keys: '/status · /users', action: 'Inspect Atomic PSD health and active user quotas', scope: 'Admin CLI' },
];
