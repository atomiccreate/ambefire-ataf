import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Chess, Square } from 'chess.js';
import { Trophy, RotateCcw, Volume2, VolumeX, ShieldAlert, ArrowUpDown, Flag, Handshake, Clock, Flame, Medal, Square as StopIcon, Headphones } from 'lucide-react';
import {
  AccountMode,
  AiMood,
  AppLanguage,
  FamilyMember,
  GameLevel,
  GameMatch,
  GameResult,
  GameType,
  LeaderboardEntry,
  ThemeDefinition,
} from '../types';
import { getLanguageOption, getTranslations } from '../i18n';
import { MascotAvatar, VenexThunderboltLogo } from './Branding';
import { getThemeVoiceProfile, pickBrowserVoiceForLanguage } from '../themeVoices';
import { getAiUserHeaders } from '../utils/userRateKey';
import { ChessPieceKey, ChessPieceSvg } from './ChessPieces';
import { BattleshipGame } from './BattleshipGame';
import { CheckersGame } from './CheckersReversiGames';
import { UnoGame } from './UnoGame';
import { BlackjackGame } from './BlackjackGame';
import { Card21Game } from './Card21Game';
import { CricketGame } from './CricketGame';

interface GamesArenaProps {
  mode: AccountMode;
  theme: ThemeDefinition;
  language: AppLanguage;
  childControls: FamilyMember | null;
  recentMatches: GameMatch[];
  leaderboard?: LeaderboardEntry[];
  currentUserUid?: string;
  defaultSoundOn?: boolean;
  initialGame?: GameType;
  onRecordMatch: (match: Omit<GameMatch, 'id' | 'ownerUid' | 'createdAt'>) => Promise<void>;
  onLogActivityMinutes: (mins: number) => void;
}

// --- Web Audio API Sound FX ---
function playTone(freq: number, duration = 0.08, type: OscillatorType = 'sine', enabled = true) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // ignore audio restrictions
  }
}

// --- Tic Tac Toe Helpers ---
const TTT_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkTttWinner(board: (string | null)[]): string | null {
  for (const [a, b, c] of TTT_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return null;
}

function tttMinimax(board: (string | null)[], isMax: boolean): number {
  const winner = checkTttWinner(board);
  if (winner === 'O') return 10;
  if (winner === 'X') return -10;
  if (board.every(Boolean)) return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = isMax ? 'O' : 'X';
      const score = tttMinimax(board, !isMax);
      board[i] = null;
      best = isMax ? Math.max(best, score) : Math.min(best, score);
    }
  }
  return best;
}

function pickTttAiMove(board: (string | null)[], level: GameLevel): number {
  const empty = board.map((v, idx) => (v === null ? idx : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  if (level === 'easy') {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  if (level === 'medium' && Math.random() < 0.35) {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  let bestScore = -Infinity;
  let bestMove = empty[0];
  for (const idx of empty) {
    board[idx] = 'O';
    const score = tttMinimax(board, false);
    board[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

// --- Chess AI Helpers ---
const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluateChessBoard(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? 99999 : -99999;
  }
  if (game.isDraw()) return 0;

  const board = game.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const val = PIECE_VALUES[piece.type] || 0;
      const centerBonus = (r >= 2 && r <= 5 && c >= 2 && c <= 5 ? 15 : 0);
      if (piece.color === 'b') {
        score += val + centerBonus;
      } else {
        score -= val + centerBonus;
      }
    }
  }
  return score;
}

function chessAlphaBeta(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingBlack: boolean
): number {
  if (depth === 0 || game.isGameOver()) {
    return evaluateChessBoard(game);
  }
  const moves = game.moves({ verbose: true });
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  if (maximizingBlack) {
    let maxEval = -Infinity;
    for (const move of moves) {
      game.move(move);
      const ev = chessAlphaBeta(game, depth - 1, alpha, beta, false);
      game.undo();
      maxEval = Math.max(maxEval, ev);
      alpha = Math.max(alpha, ev);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      game.move(move);
      const ev = chessAlphaBeta(game, depth - 1, alpha, beta, true);
      game.undo();
      minEval = Math.min(minEval, ev);
      beta = Math.min(beta, ev);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function pickChessAiMove(fen: string, level: GameLevel) {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (level === 'easy') {
    const captures = moves.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.5) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = level === 'medium' ? 1 : 2;
  let bestScore = -Infinity;
  let bestMoves: typeof moves = [];
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  for (const move of moves) {
    game.move(move);
    const score = chessAlphaBeta(game, depth, -Infinity, Infinity, false);
    game.undo();
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
}

const STARTING_PIECE_COUNTS: Record<'w' | 'b', Record<'q' | 'r' | 'b' | 'n' | 'p', number>> = {
  w: { q: 1, r: 2, b: 2, n: 2, p: 8 },
  b: { q: 1, r: 2, b: 2, n: 2, p: 8 },
};

const CAPTURE_WEIGHTS: Record<'q' | 'r' | 'b' | 'n' | 'p', number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

function getCapturedPieces(game: Chess): {
  capturedByWhite: ChessPieceKey[];
  capturedByBlack: ChessPieceKey[];
  whiteAdvantage: number;
} {
  const onBoard: Record<'w' | 'b', Record<string, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0, k: 1 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0, k: 1 },
  };
  for (const row of game.board()) {
    for (const sq of row) {
      if (sq && sq.type !== 'k') {
        onBoard[sq.color][sq.type] = (onBoard[sq.color][sq.type] || 0) + 1;
      }
    }
  }
  const capturedByWhite: ChessPieceKey[] = [];
  const capturedByBlack: ChessPieceKey[] = [];
  let whitePts = 0;
  let blackPts = 0;
  (['q', 'r', 'b', 'n', 'p'] as const).forEach((t) => {
    const missingBlack = Math.max(0, STARTING_PIECE_COUNTS.b[t] - onBoard.b[t]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(`b${t}` as ChessPieceKey);
      whitePts += CAPTURE_WEIGHTS[t];
    }
    const missingWhite = Math.max(0, STARTING_PIECE_COUNTS.w[t] - onBoard.w[t]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(`w${t}` as ChessPieceKey);
      blackPts += CAPTURE_WEIGHTS[t];
    }
  });
  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whitePts - blackPts,
  };
}

function formatChessClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// --- Connect Four Helpers ---
const C4_ROWS = 6;
const C4_COLS = 7;

function createC4Board(): (null | 'P' | 'AI')[][] {
  return Array.from({ length: C4_ROWS }, () => Array(C4_COLS).fill(null));
}

function checkC4Winner(board: (null | 'P' | 'AI')[][]): 'P' | 'AI' | null {
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      if (c + 3 < C4_COLS && cell === board[r][c + 1] && cell === board[r][c + 2] && cell === board[r][c + 3]) return cell;
      if (r + 3 < C4_ROWS && cell === board[r + 1][c] && cell === board[r + 2][c] && cell === board[r + 3][c]) return cell;
      if (r + 3 < C4_ROWS && c + 3 < C4_COLS && cell === board[r + 1][c + 1] && cell === board[r + 2][c + 2] && cell === board[r + 3][c + 3]) return cell;
      if (r + 3 < C4_ROWS && c - 3 >= 0 && cell === board[r + 1][c - 1] && cell === board[r + 2][c - 2] && cell === board[r + 3][c - 3]) return cell;
    }
  }
  return null;
}

function dropRowInCol(board: (null | 'P' | 'AI')[][], col: number): number {
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (!board[r][col]) return r;
  }
  return -1;
}

function pickC4AiCol(board: (null | 'P' | 'AI')[][], level: GameLevel): number {
  const validCols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (dropRowInCol(board, c) !== -1) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  if (level === 'easy') {
    return validCols[Math.floor(Math.random() * validCols.length)];
  }

  // Check immediate AI win
  for (const col of validCols) {
    const row = dropRowInCol(board, col);
    board[row][col] = 'AI';
    const win = checkC4Winner(board) === 'AI';
    board[row][col] = null;
    if (win) return col;
  }

  // Block immediate player win
  for (const col of validCols) {
    const row = dropRowInCol(board, col);
    board[row][col] = 'P';
    const win = checkC4Winner(board) === 'P';
    board[row][col] = null;
    if (win) return col;
  }

  if (level === 'hard') {
    // Prefer center columns and avoid giving player winning row above
    const centerOrder = [3, 2, 4, 1, 5, 0, 6];
    for (const col of centerOrder) {
      if (!validCols.includes(col)) continue;
      const row = dropRowInCol(board, col);
      if (row > 0) {
        board[row][col] = 'AI';
        board[row - 1][col] = 'P';
        const givesWin = checkC4Winner(board) === 'P';
        board[row - 1][col] = null;
        board[row][col] = null;
        if (!givesWin) return col;
      } else {
        return col;
      }
    }
  }

  return validCols.includes(3) ? 3 : validCols[Math.floor(Math.random() * validCols.length)];
}

export function GamesArena({
  mode,
  theme,
  language,
  childControls,
  recentMatches,
  leaderboard = [],
  currentUserUid,
  defaultSoundOn = true,
  initialGame,
  onRecordMatch,
  onLogActivityMinutes,
}: GamesArenaProps) {
  const langOpt = getLanguageOption(language);
  const t = getTranslations(language);
  const gt = t.games;
  const [lbSort, setLbSort] = useState<'points' | 'wins' | 'streak'>('points');
  const [gameType, setGameType] = useState<GameType>(initialGame || 'blackjack');
  useEffect(() => {
    if (initialGame) {
      setGameType(initialGame);
    }
  }, [initialGame]);

  const sortedLeaderboard = useMemo(() => {
    return [...leaderboard]
      .sort((a, b) => {
        if (lbSort === 'wins') {
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.points - a.points;
        }
        if (lbSort === 'streak') {
          if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
          if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
          return b.points - a.points;
        }
        if (b.points !== a.points) return b.points - a.points;
        return b.wins - a.wins;
      })
      .slice(0, 20);
  }, [leaderboard, lbSort]);

  const myRankIndex = useMemo(() => {
    if (!currentUserUid) return -1;
    return sortedLeaderboard.findIndex((entry) => entry.userId === currentUserUid);
  }, [sortedLeaderboard, currentUserUid]);
  const [level, setLevel] = useState<GameLevel>('medium');
  const lvlLabel = gt.levels[level];
  const [soundOn, setSoundOn] = useState<boolean>(defaultSoundOn);
  const [banter, setBanter] = useState<string>(() => gt.chessStartBanter(gt.levels.medium));
  const banterTouchedRef = useRef(false);

  useEffect(() => {
    if (!banterTouchedRef.current) {
      setBanter(gt.chessStartBanter(lvlLabel));
    }
  }, [gt, lvlLabel]);

  useEffect(() => {
    setSoundOn(defaultSoundOn);
  }, [defaultSoundOn]);

  // Tic-Tac-Toe state
  const [tttBoard, setTttBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [tttStatus, setTttStatus] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [tttThinking, setTttThinking] = useState(false);

  // Chess state
  const [chessGame, setChessGame] = useState(() => new Chess());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [lastChessMove, setLastChessMove] = useState<{ from: Square; to: Square } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [dragOrigin, setDragOrigin] = useState<Square | null>(null);
  const [chessFlipped, setChessFlipped] = useState(false);
  const [chessThinking, setChessThinking] = useState(false);
  const [chessStatus, setChessStatus] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [chessOutcomeNote, setChessOutcomeNote] = useState<string>('');
  const [timeControl, setTimeControl] = useState<0 | 180 | 300 | 600>(300);
  const [whiteSeconds, setWhiteSeconds] = useState<number>(300);
  const [blackSeconds, setBlackSeconds] = useState<number>(300);

  // Connect Four state
  const [c4Board, setC4Board] = useState(createC4Board);
  const [c4Status, setC4Status] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [c4Thinking, setC4Thinking] = useState(false);

  // Extended games (Battleship, Checkers, Reversi) HUD state
  const [extStatus, setExtStatus] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [extThinking, setExtThinking] = useState(false);
  const [rpsPlayerPick, setRpsPlayerPick] = useState<string | null>(null);
  const [rpsAiPick, setRpsAiPick] = useState<string | null>(null);
  const [rpsResult, setRpsResult] = useState<GameResult | null>(null);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const isGameBlocked =
    mode === 'child' &&
    childControls &&
    ((gameType === 'tictactoe' && !childControls.allowTicTacToe) ||
      (gameType === 'chess' && !childControls.allowChess) ||
      (gameType === 'connect4' && !childControls.allowConnectFour) ||
      childControls.minutesUsedToday >= childControls.dailyLimitMinutes);

  const [autoVoiceBanter, setAutoVoiceBanter] = useState(false);
  const [speakingBanter, setSpeakingBanter] = useState(false);
  const autoVoiceBanterRef = useRef(false);
  const banterAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceProfile = useMemo(
    () => getThemeVoiceProfile(theme.id, mode),
    [theme.id, mode]
  );

  useEffect(() => {
    autoVoiceBanterRef.current = autoVoiceBanter;
  }, [autoVoiceBanter]);

  const stopBanterSpeech = useCallback(() => {
    if (banterAudioRef.current) {
      banterAudioRef.current.pause();
      banterAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingBanter(false);
  }, []);

  useEffect(() => {
    return () => {
      stopBanterSpeech();
    };
  }, [stopBanterSpeech]);

  const speakBanterLine = useCallback(
    async (lineText: string) => {
      const clean = lineText.trim();
      if (!clean) return;
      stopBanterSpeech();
      setSpeakingBanter(true);
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: getAiUserHeaders(currentUserUid),
          body: JSON.stringify({
            text: clean,
            mode,
            themeId: theme.id,
            language: langOpt.aiLanguageName,
            locale: langOpt.locale,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.audioBase64 === 'string' && data.audioBase64) {
            const audio = new Audio(
              `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
            );
            banterAudioRef.current = audio;
            audio.onended = () => setSpeakingBanter(false);
            audio.onerror = () => setSpeakingBanter(false);
            await audio.play();
            return;
          }
        }
        throw new Error('fallback');
      } catch {
        if ('speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(clean);
          utter.lang = langOpt.locale;
          utter.pitch = voiceProfile.fallbackPitch;
          utter.rate = voiceProfile.fallbackRate;
          const picked = pickBrowserVoiceForLanguage(
            window.speechSynthesis.getVoices(),
            langOpt.locale,
            voiceProfile
          );
          if (picked) utter.voice = picked;
          utter.onend = () => setSpeakingBanter(false);
          utter.onerror = () => setSpeakingBanter(false);
          window.speechSynthesis.speak(utter);
        } else {
          setSpeakingBanter(false);
        }
      }
    },
    [currentUserUid, langOpt.aiLanguageName, langOpt.locale, mode, stopBanterSpeech, theme.id, voiceProfile]
  );

  const fetchAiBanter = useCallback(
    async (event: string, boardSummary = '') => {
      try {
        const res = await fetch('/api/ai/game-banter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gameType,
            level,
            event,
            boardSummary,
            mode,
            personaName: theme.name,
            language: langOpt.aiLanguageName,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.line) {
            banterTouchedRef.current = true;
            setBanter(data.line);
            if (autoVoiceBanterRef.current) {
              void speakBanterLine(data.line);
            }
          }
        }
      } catch {
        // non-blocking
      }
    },
    [gameType, level, mode, theme.name, langOpt.aiLanguageName, speakBanterLine]
  );

  const handleStatusUpdate = useCallback((text: string) => {
    banterTouchedRef.current = true;
    setBanter(text);
  }, []);

  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const handlePlayTone = useCallback(
    (freq: number, duration = 0.08, type: OscillatorType = 'sine') => {
      playTone(freq, duration, type, soundOnRef.current);
    },
    []
  );

  const handleExtMatchEnd = useCallback(
    (result: GameResult, movesCount: number, banterEvent: string, summary = '') => {
      void onRecordMatch({
        gameType,
        level,
        result,
        movesCount,
      });
      onLogActivityMinutes(4);
      void fetchAiBanter(banterEvent, summary);
    },
    [gameType, level, onRecordMatch, onLogActivityMinutes, fetchAiBanter]
  );

  const handleExtBanter = useCallback(
    (event: string, summary = '') => {
      void fetchAiBanter(event, summary);
    },
    [fetchAiBanter]
  );

  const playRockPaperScissors = (pick: 'rock' | 'paper' | 'scissors') => {
    if (rpsResult) return;
    const choices = ['rock', 'paper', 'scissors'] as const;
    const aiPick = choices[Math.floor(Math.random() * choices.length)];
    const result: GameResult =
      pick === aiPick
        ? 'draw'
        : (pick === 'rock' && aiPick === 'scissors') ||
          (pick === 'paper' && aiPick === 'rock') ||
          (pick === 'scissors' && aiPick === 'paper')
        ? 'win'
        : 'loss';
    setRpsPlayerPick(pick);
    setRpsAiPick(aiPick);
    setRpsResult(result);
    setExtStatus(result === 'win' ? 'WIN' : result === 'loss' ? 'LOSS' : 'DRAW');
    const resultText = `Rock Paper Scissors: you chose ${pick}, Amberfire chose ${aiPick}.`;
    setBanter(resultText);
    banterTouchedRef.current = true;
    void onRecordMatch({ gameType: 'rockpaperscissors', level, result, movesCount: 1 });
    onLogActivityMinutes(1);
    void fetchAiBanter(resultText);
  };

  // Chess live clock tick
  useEffect(() => {
    if (
      gameType !== 'chess' ||
      chessStatus !== 'PLAYING' ||
      timeControl === 0 ||
      isGameBlocked ||
      chessGame.history().length === 0
    ) {
      return;
    }

    const activeColor = chessGame.turn();
    const id = window.setInterval(() => {
      if (activeColor === 'w') {
        setWhiteSeconds((prev) => Math.max(0, prev - 1));
      } else {
        setBlackSeconds((prev) => Math.max(0, prev - 1));
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [gameType, chessStatus, timeControl, isGameBlocked, chessGame]);

  // Handle Chess timeout when either clock hits 0
  useEffect(() => {
    if (gameType !== 'chess' || chessStatus !== 'PLAYING' || timeControl === 0) return;

    if (whiteSeconds === 0) {
      setChessStatus('LOSS');
      setChessOutcomeNote(gt.chessLoss);
      playTone(210, 0.25, 'sawtooth', soundOn);
      void onRecordMatch({
        gameType: 'chess',
        level,
        result: 'loss',
        movesCount: chessGame.history().length,
      });
      void fetchAiBanter('Player ran out of time on the chess clock!');
    } else if (blackSeconds === 0) {
      setChessStatus('WIN');
      setChessOutcomeNote(gt.chessWin);
      playTone(784, 0.25, 'triangle', soundOn);
      void onRecordMatch({
        gameType: 'chess',
        level,
        result: 'win',
        movesCount: chessGame.history().length,
      });
      void fetchAiBanter('Amberfire ran out of time on the chess clock!');
    }
  }, [gameType, chessStatus, timeControl, whiteSeconds, blackSeconds, chessGame, level, soundOn, onRecordMatch, fetchAiBanter, gt.chessLoss, gt.chessWin]);

  // --- Tic-Tac-Toe Handlers ---
  const resetTtt = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setTttBoard(Array(9).fill(null));
    setTttStatus('PLAYING');
    setTttThinking(false);
    banterTouchedRef.current = true;
    setBanter(gt.tttSub(lvlLabel));
  };

  const handleTttCell = (idx: number) => {
    if (tttStatus !== 'PLAYING' || tttThinking || tttBoard[idx] || isGameBlocked) return;
    const next = [...tttBoard];
    next[idx] = 'X';
    setTttBoard(next);
    playTone(520, 0.06, 'sine', soundOn);

    const w = checkTttWinner(next);
    if (w === 'X') {
      setTttStatus('WIN');
      playTone(784, 0.2, 'triangle', soundOn);
      void onRecordMatch({ gameType: 'tictactoe', level, result: 'win', movesCount: next.filter(Boolean).length });
      onLogActivityMinutes(2);
      void fetchAiBanter('Player won Tic-Tac-Toe!');
      return;
    }
    if (next.every(Boolean)) {
      setTttStatus('DRAW');
      void onRecordMatch({ gameType: 'tictactoe', level, result: 'draw', movesCount: 9 });
      onLogActivityMinutes(2);
      void fetchAiBanter('Tic-Tac-Toe ended in a draw.');
      return;
    }

    setTttThinking(true);
    timerRef.current = window.setTimeout(() => {
      const aiIdx = pickTttAiMove([...next], level);
      if (aiIdx !== -1) {
        next[aiIdx] = 'O';
        setTttBoard([...next]);
        playTone(360, 0.07, 'sine', soundOn);
      }
      const aiWin = checkTttWinner(next);
      if (aiWin === 'O') {
        setTttStatus('LOSS');
        playTone(220, 0.22, 'sawtooth', soundOn);
        void onRecordMatch({ gameType: 'tictactoe', level, result: 'loss', movesCount: next.filter(Boolean).length });
        onLogActivityMinutes(2);
        void fetchAiBanter('Amberfire won Tic-Tac-Toe!');
      } else if (next.every(Boolean)) {
        setTttStatus('DRAW');
        void onRecordMatch({ gameType: 'tictactoe', level, result: 'draw', movesCount: 9 });
        onLogActivityMinutes(2);
        void fetchAiBanter('Tic-Tac-Toe draw.');
      }
      setTttThinking(false);
    }, 450);
  };

  // --- Chess Handlers ---
  const resetChess = (overrideTimeControl?: 0 | 180 | 300 | 600) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const tc = overrideTimeControl !== undefined ? overrideTimeControl : timeControl;
    setChessGame(new Chess());
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastChessMove(null);
    setPendingPromotion(null);
    setDragOrigin(null);
    setChessStatus('PLAYING');
    setChessOutcomeNote('');
    setWhiteSeconds(tc);
    setBlackSeconds(tc);
    setChessThinking(false);
    banterTouchedRef.current = true;
    setBanter(gt.chessStartBanter(lvlLabel));
  };

  const handleTimeControlChange = (tc: 0 | 180 | 300 | 600) => {
    setTimeControl(tc);
    resetChess(tc);
  };

  const handleChessResign = () => {
    if (chessStatus !== 'PLAYING' || chessThinking) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setChessStatus('LOSS');
    setChessOutcomeNote(gt.chessResigned);
    playTone(220, 0.2, 'sawtooth', soundOn);
    void onRecordMatch({
      gameType: 'chess',
      level,
      result: 'loss',
      movesCount: chessGame.history().length,
    });
    onLogActivityMinutes(2);
    void fetchAiBanter('Player resigned the chess game.', `Moves played: ${chessGame.history().length}`);
  };

  const handleChessOfferDraw = () => {
    if (chessStatus !== 'PLAYING' || chessThinking) return;
    if (chessGame.history().length < 2 && !chessGame.isDraw()) {
      banterTouchedRef.current = true;
      setBanter(gt.chessDrawPrompt);
      return;
    }

    // Evaluate board from Black (Amberfire)'s perspective: <= 150 centipawns means Amberfire is behind or roughly equal
    const blackScore = evaluateChessBoard(chessGame);
    if (chessGame.isDraw() || blackScore <= 150) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setChessStatus('DRAW');
      setChessOutcomeNote(gt.chessDrawAgreed);
      playTone(520, 0.16, 'sine', soundOn);
      void onRecordMatch({
        gameType: 'chess',
        level,
        result: 'draw',
        movesCount: chessGame.history().length,
      });
      onLogActivityMinutes(2);
      banterTouchedRef.current = true;
      setBanter(gt.chessDrawAccepted);
    } else {
      banterTouchedRef.current = true;
      setBanter(gt.chessDrawDeclined);
    }
  };

  const finishChessIfOver = (g: Chess) => {
    if (!g.isGameOver()) return false;
    let res: GameResult = 'draw';
    let note = gt.chessDraw;
    if (g.isCheckmate()) {
      res = g.turn() === 'b' ? 'win' : 'loss';
      note = res === 'win' ? gt.chessWin : gt.chessLoss;
    }
    setChessStatus(res === 'win' ? 'WIN' : res === 'loss' ? 'LOSS' : 'DRAW');
    setChessOutcomeNote(note);
    void onRecordMatch({
      gameType: 'chess',
      level,
      result: res,
      movesCount: g.history().length,
    });
    onLogActivityMinutes(5);
    void fetchAiBanter(`Chess ended: ${res}`, `Moves: ${g.history().slice(-4).join(' ')}`);
    return true;
  };

  const executeWhiteChessMove = (from: Square, to: Square, promotion: 'q' | 'r' | 'b' | 'n' = 'q') => {
    const next = new Chess(chessGame.fen());
    const move = next.move({ from, to, promotion });
    if (!move) return;

    setChessGame(next);
    setSelectedSquare(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setDragOrigin(null);
    setLastChessMove({ from: move.from, to: move.to });
    playTone(move.captured ? 620 : 440, 0.08, 'triangle', soundOn);

    if (finishChessIfOver(next)) return;

    setChessThinking(true);
    timerRef.current = window.setTimeout(() => {
      const aiMove = pickChessAiMove(next.fen(), level);
      if (aiMove) {
        const afterAi = new Chess(next.fen());
        const played = afterAi.move(aiMove);
        setChessGame(afterAi);
        if (played) {
          setLastChessMove({ from: played.from, to: played.to });
        }
        playTone(aiMove.captured ? 300 : 380, 0.08, 'sine', soundOn);
        if (!finishChessIfOver(afterAi)) {
          if (afterAi.inCheck()) {
            void fetchAiBanter('Amberfire put the player in check!', aiMove.san);
          } else if (aiMove.captured) {
            void fetchAiBanter('Amberfire captured a piece.', aiMove.san);
          }
        }
      }
      setChessThinking(false);
    }, 520);
  };

  const attemptChessMove = (from: Square, to: Square) => {
    const piece = chessGame.get(from);
    if (piece?.type === 'p' && piece.color === 'w' && to[1] === '8') {
      const legalPromos = chessGame
        .moves({ square: from, verbose: true })
        .filter((m) => m.to === to && m.promotion);
      if (legalPromos.length > 0) {
        setPendingPromotion({ from, to });
        return;
      }
    }
    executeWhiteChessMove(from, to, 'q');
  };

  const handleChessSquareClick = (sq: Square) => {
    if (
      chessStatus !== 'PLAYING' ||
      chessThinking ||
      chessGame.turn() !== 'w' ||
      isGameBlocked ||
      pendingPromotion
    ) {
      return;
    }

    if (selectedSquare && legalTargets.includes(sq)) {
      attemptChessMove(selectedSquare, sq);
      return;
    }

    const piece = chessGame.get(sq);
    if (piece && piece.color === 'w') {
      setSelectedSquare(sq);
      const moves = chessGame.moves({ square: sq, verbose: true });
      setLegalTargets(moves.map((m) => m.to));
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  // --- Connect Four Handlers ---
  const resetC4 = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setC4Board(createC4Board());
    setC4Status('PLAYING');
    setC4Thinking(false);
    banterTouchedRef.current = true;
    setBanter(gt.c4StartBanter(lvlLabel));
  };

  const handleC4Drop = (col: number) => {
    if (c4Status !== 'PLAYING' || c4Thinking || isGameBlocked) return;
    const row = dropRowInCol(c4Board, col);
    if (row === -1) return;

    const next = c4Board.map((r) => [...r]);
    next[row][col] = 'P';
    setC4Board(next);
    playTone(540, 0.06, 'sine', soundOn);

    if (checkC4Winner(next) === 'P') {
      setC4Status('WIN');
      playTone(800, 0.2, 'triangle', soundOn);
      void onRecordMatch({ gameType: 'connect4', level, result: 'win', movesCount: next.flat().filter(Boolean).length });
      onLogActivityMinutes(3);
      void fetchAiBanter('Player won Connect Four!');
      return;
    }
    if (next[0].every(Boolean)) {
      setC4Status('DRAW');
      void onRecordMatch({ gameType: 'connect4', level, result: 'draw', movesCount: 42 });
      onLogActivityMinutes(3);
      return;
    }

    setC4Thinking(true);
    timerRef.current = window.setTimeout(() => {
      const aiCol = pickC4AiCol(next.map((r) => [...r]), level);
      if (aiCol !== -1) {
        const aiRow = dropRowInCol(next, aiCol);
        if (aiRow !== -1) {
          next[aiRow][aiCol] = 'AI';
          setC4Board(next.map((r) => [...r]));
          playTone(340, 0.07, 'sine', soundOn);
        }
      }
      if (checkC4Winner(next) === 'AI') {
        setC4Status('LOSS');
        playTone(210, 0.22, 'sawtooth', soundOn);
        void onRecordMatch({ gameType: 'connect4', level, result: 'loss', movesCount: next.flat().filter(Boolean).length });
        onLogActivityMinutes(3);
        void fetchAiBanter('Amberfire won Connect Four!');
      } else if (next[0].every(Boolean)) {
        setC4Status('DRAW');
        void onRecordMatch({ gameType: 'connect4', level, result: 'draw', movesCount: 42 });
        onLogActivityMinutes(3);
      }
      setC4Thinking(false);
    }, 450);
  };

  const chessGrid = chessGame.board();
  const ranks = chessFlipped ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayRanks = chessFlipped ? [...ranks].reverse() : ranks;
  const files = chessFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const fileLetters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  return (
    <div className="space-y-6">
      {/* Arena Controls Bar */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                'blackjack',
                'uno',
                'duel21',
                'battleship',
                'chess',
                'checkers',
                'connect4',
                'tictactoe',
                'cricket',
                'rockpaperscissors',
              ] as GameType[]
            ).map((gid) => (
              <button
                key={gid}
                type="button"
                onClick={() => {
                  setGameType(gid);
                  setExtThinking(false);
                  setExtStatus('PLAYING');
                  setRpsPlayerPick(null);
                  setRpsAiPick(null);
                  setRpsResult(null);
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  gameType === gid
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                }`}
              >
                {gt.names[gid]}
              </button>
            ))}
          </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs font-medium ${theme.textSecondary}`}>{gt.levelLabel}</span>
          {(['easy', 'medium', 'hard'] as GameLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevel(lvl)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border capitalize transition-colors whitespace-nowrap shrink-0 ${
                level === lvl
                  ? 'bg-red-600 text-white border-red-600'
                  : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
              }`}
            >
              {gt.levels[lvl]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            aria-label={soundOn ? gt.muteSounds : gt.enableSounds}
            className={`p-2 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`}
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
        </div>
        <div className={`text-[11px] font-medium pt-1 border-t ${theme.border} ${theme.textSecondary}`}>
          {gt.modeArenaNote[mode]}
        </div>
      </div>

      {/* Main Play Viewport + Side HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`lg:col-span-8 rounded-xl border ${theme.border} ${theme.bgSurface} p-6`}>
          {isGameBlocked ? (
            <div className="py-12 text-center space-y-3 max-w-md mx-auto">
              <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
              <h3 className="text-lg font-bold font-display">{gt.blockedTitle}</h3>
              <p className={`text-sm ${theme.textSecondary}`}>
                {childControls && childControls.minutesUsedToday >= childControls.dailyLimitMinutes
                  ? gt.blockedLimit(childControls.dailyLimitMinutes)
                  : gt.blockedParent}
              </p>
            </div>
          ) : gameType === 'battleship' ? (
            <BattleshipGame
              theme={theme}
              level={level}
              language={language}
              soundOn={soundOn}
              onPlayTone={handlePlayTone}
              onMatchEnd={handleExtMatchEnd}
              onStatusUpdate={handleStatusUpdate}
              onBanterEvent={handleExtBanter}
              onThinkingChange={setExtThinking}
              onMatchStatusChange={setExtStatus}
            />
          ) : gameType === 'checkers' ? (
            <CheckersGame
              theme={theme}
              level={level}
              language={language}
              onPlayTone={handlePlayTone}
              onMatchEnd={handleExtMatchEnd}
              onStatusUpdate={handleStatusUpdate}
              onBanterEvent={handleExtBanter}
              onThinkingChange={setExtThinking}
              onMatchStatusChange={setExtStatus}
            />
          ) : gameType === 'blackjack' ? (
            <BlackjackGame
              theme={theme}
              level={level}
              language={language}
              onPlayTone={handlePlayTone}
              onMatchEnd={handleExtMatchEnd}
              onStatusUpdate={handleStatusUpdate}
              onBanterEvent={handleExtBanter}
              onThinkingChange={setExtThinking}
              onMatchStatusChange={setExtStatus}
            />
          ) : gameType === 'uno' ? (
            <UnoGame
              theme={theme}
              level={level}
              language={language}
              onPlayTone={handlePlayTone}
              onMatchEnd={handleExtMatchEnd}
              onStatusUpdate={handleStatusUpdate}
              onBanterEvent={handleExtBanter}
              onThinkingChange={setExtThinking}
              onMatchStatusChange={setExtStatus}
            />
          ) : gameType === 'duel21' ? (
            <Card21Game
              theme={theme}
              level={level}
              language={language}
              onPlayTone={handlePlayTone}
              onMatchEnd={handleExtMatchEnd}
              onStatusUpdate={handleStatusUpdate}
              onBanterEvent={handleExtBanter}
              onThinkingChange={setExtThinking}
              onMatchStatusChange={setExtStatus}
            />
          ) : gameType === 'cricket' ? (
            <CricketGame
              theme={theme}
              level={level}
              onPlayTone={(freq, duration, type) => playTone(freq, duration, type, soundOn)}
              onMatchEnd={handleExtMatchEnd}
              onStatusUpdate={handleStatusUpdate}
              onThinkingChange={setExtThinking}
              onMatchStatusChange={setExtStatus}
            />
          ) : gameType === 'rockpaperscissors' ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold font-display">Rock Paper Scissors</h2>
                <p className={`text-xs ${theme.textSecondary}`}>Choose your move and see if you can beat Amberfire.</p>
              </div>
              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
                {([
                  ['rock', '🪨'],
                  ['paper', '📄'],
                  ['scissors', '✂️'],
                ] as const).map(([pick, emoji]) => (
                  <button
                    key={pick}
                    type="button"
                    disabled={Boolean(rpsResult)}
                    onClick={() => playRockPaperScissors(pick)}
                    className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-4 text-3xl hover:opacity-80 disabled:cursor-default disabled:opacity-60`}
                    aria-label={pick}
                  >
                    {emoji}
                    <span className="block mt-2 text-xs font-semibold capitalize">{pick}</span>
                  </button>
                ))}
              </div>
              {rpsResult && (
                <div className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-4 text-center space-y-3`}>
                  <p className="text-sm font-bold">
                    You: {rpsPlayerPick} · Amberfire: {rpsAiPick}
                  </p>
                  <p className={`text-lg font-bold ${rpsResult === 'win' ? 'text-emerald-500' : rpsResult === 'loss' ? 'text-red-500' : theme.textSecondary}`}>
                    {rpsResult === 'win' ? 'You win!' : rpsResult === 'loss' ? 'Amberfire wins' : 'It’s a draw'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRpsPlayerPick(null);
                      setRpsAiPick(null);
                      setRpsResult(null);
                      setExtStatus('PLAYING');
                    }}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    Play again
                  </button>
                </div>
              )}
            </div>
          ) : gameType === 'tictactoe' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold font-display">{gt.tttTitle}</h2>
                  <p className={`text-xs ${theme.textSecondary}`}>
                    {gt.tttSub(lvlLabel)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetTtt}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {gt.playAgain}
                </button>
              </div>

              <div className="max-w-xs mx-auto grid grid-cols-3 gap-3">
                {tttBoard.map((cell, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(cell) || tttStatus !== 'PLAYING' || tttThinking}
                    onClick={() => handleTttCell(idx)}
                    className={`aspect-square rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-center text-4xl font-display font-extrabold transition-transform active:scale-95 disabled:cursor-default ${
                      cell === 'X' ? 'text-blue-500' : cell === 'O' ? 'text-red-500' : 'hover:opacity-80'
                    }`}
                  >
                    {cell}
                  </button>
                ))}
              </div>

              {tttStatus !== 'PLAYING' && (
                <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
                  <span className="text-sm font-bold">
                    {tttStatus === 'WIN'
                      ? gt.tttWin
                      : tttStatus === 'LOSS'
                      ? gt.tttLoss
                      : gt.tttDraw}
                  </span>
                  <button
                    type="button"
                    onClick={resetTtt}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    {gt.playAgain}
                  </button>
                </div>
              )}
            </div>
          ) : gameType === 'chess' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold font-display">{gt.chessTitle}</h2>
                  <p className={`text-xs ${theme.textSecondary}`}>
                    {chessThinking
                      ? gt.chessCalculating
                      : chessGame.inCheck()
                      ? gt.chessCheck
                      : chessGame.turn() === 'w'
                      ? gt.chessTurnYour(lvlLabel)
                      : gt.chessTurnAi(lvlLabel)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Time Control Selector */}
                  <div className={`flex items-center gap-1 p-1 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                    {([
                      { label: '3m', value: 180 },
                      { label: '5m', value: 300 },
                      { label: '10m', value: 600 },
                      { label: gt.timeOff, value: 0 },
                    ] as const).map((tc) => (
                      <button
                        key={tc.value}
                        type="button"
                        onClick={() => handleTimeControlChange(tc.value)}
                        className={`px-2 py-1 text-[11px] font-mono font-semibold rounded transition-colors whitespace-nowrap ${
                          timeControl === tc.value
                            ? `${theme.accentBg} text-white`
                            : theme.textSecondary
                        }`}
                      >
                        {tc.label}
                      </button>
                    ))}
                  </div>

                  {chessStatus === 'PLAYING' && (
                    <>
                      <button
                        type="button"
                        disabled={chessThinking}
                        onClick={handleChessOfferDraw}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1 whitespace-nowrap`}
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        {gt.drawBtn}
                      </button>
                      <button
                        type="button"
                        disabled={chessThinking}
                        onClick={handleChessResign}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-500/40 text-red-500 hover:bg-red-500/10 flex items-center gap-1 whitespace-nowrap"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        {gt.resignBtn}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setChessFlipped((f) => !f)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1 whitespace-nowrap`}
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    {gt.flipBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => resetChess()}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {gt.newMatchBtn}
                  </button>
                </div>
              </div>

              {(() => {
                const { capturedByWhite, capturedByBlack, whiteAdvantage } = getCapturedPieces(chessGame);
                const topCaptured = chessFlipped ? capturedByWhite : capturedByBlack;
                const bottomCaptured = chessFlipped ? capturedByBlack : capturedByWhite;
                const topAdvantage = chessFlipped ? whiteAdvantage : -whiteAdvantage;
                const bottomAdvantage = chessFlipped ? -whiteAdvantage : whiteAdvantage;
                const checkedColor = chessGame.inCheck() ? chessGame.turn() : null;
                const topIsWhite = chessFlipped;
                const topSeconds = topIsWhite ? whiteSeconds : blackSeconds;
                const bottomSeconds = topIsWhite ? blackSeconds : whiteSeconds;
                const topTurnActive =
                  chessStatus === 'PLAYING' &&
                  ((topIsWhite && chessGame.turn() === 'w') || (!topIsWhite && chessGame.turn() === 'b'));
                const bottomTurnActive =
                  chessStatus === 'PLAYING' &&
                  ((!topIsWhite && chessGame.turn() === 'w') || (topIsWhite && chessGame.turn() === 'b'));

                return (
                  <div className="max-w-[490px] mx-auto space-y-2.5">
                    {/* Top Player / Captured Pieces & Chess Clock Bar */}
                    <div className={`flex items-center justify-between px-3 py-2 rounded-lg border ${topTurnActive ? 'border-amber-500' : theme.border} ${theme.bgSubtle} min-h-[42px]`}>
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full border ${chessFlipped ? 'bg-[#FAF7F0] border-slate-500' : 'bg-[#1E2430] border-slate-600'}`} />
                        <span className="text-xs font-semibold">
                          {chessFlipped ? gt.youWhite : `Amberfire (${lvlLabel})`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          {topCaptured.map((p, idx) => (
                            <div key={`${p}-${idx}`} className="w-5 h-5 flex items-center justify-center">
                              <ChessPieceSvg piece={p} className="w-full h-full" />
                            </div>
                          ))}
                          {topAdvantage > 0 && (
                            <span className="ml-1 text-xs font-mono font-bold text-emerald-500">
                              +{topAdvantage}
                            </span>
                          )}
                        </div>
                        {timeControl > 0 && (
                          <div
                            className={`px-2.5 py-1 rounded font-mono text-xs font-bold tabular-nums flex items-center gap-1 ${
                              topSeconds <= 30 && topTurnActive
                                ? 'bg-red-600 text-white'
                                : topTurnActive
                                ? `${theme.accentBg} text-white`
                                : `${theme.bgSurface} ${theme.textSecondary}`
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {formatChessClock(topSeconds)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Tournament Walnut & Maple Chessboard */}
                    <div className="relative p-2.5 sm:p-3 rounded-xl bg-gradient-to-br from-[#4A2E1B] to-[#2B190E] shadow-[0_14px_34px_rgba(0,0,0,0.45)] border border-[#613E26]">
                      <div className="aspect-square grid grid-cols-8 rounded-sm overflow-hidden ring-1 ring-black/40 select-none">
                        {displayRanks.map((rIdx, visualRow) =>
                          files.map((fIdx, visualCol) => {
                            const sq = `${fileLetters[fIdx]}${8 - rIdx}` as Square;
                            const piece = chessGrid[rIdx]?.[fIdx];
                            const isDarkSquare = (rIdx + fIdx) % 2 === 1;
                            const isSelected = selectedSquare === sq;
                            const isLegal = legalTargets.includes(sq);
                            const isLastMove =
                              lastChessMove?.from === sq || lastChessMove?.to === sq;
                            const isCheckedKing =
                              Boolean(checkedColor) &&
                              piece?.type === 'k' &&
                              piece?.color === checkedColor;
                            const pieceKey = piece
                              ? (`${piece.color}${piece.type}` as ChessPieceKey)
                              : null;

                            let squareBg = isDarkSquare ? 'bg-[#B58863]' : 'bg-[#F0D9B5]';
                            if (isLastMove) {
                              squareBg = isDarkSquare ? 'bg-[#AAA23A]' : 'bg-[#CDD26A]';
                            }
                            if (isSelected) {
                              squareBg = isDarkSquare ? 'bg-[#646F40]' : 'bg-[#829769]';
                            }

                            const coordTextColor = isDarkSquare
                              ? 'text-[#F0D9B5]/90'
                              : 'text-[#8C5E3C]/90';

                            return (
                              <button
                                key={sq}
                                type="button"
                                draggable={Boolean(piece && piece.color === 'w' && !chessThinking)}
                                onDragStart={() => {
                                  if (piece && piece.color === 'w' && !chessThinking) {
                                    setDragOrigin(sq);
                                    setSelectedSquare(sq);
                                    const moves = chessGame.moves({ square: sq, verbose: true });
                                    setLegalTargets(moves.map((m) => m.to));
                                  }
                                }}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  if (
                                    dragOrigin &&
                                    dragOrigin !== sq &&
                                    legalTargets.includes(sq) &&
                                    chessStatus === 'PLAYING' &&
                                    !chessThinking
                                  ) {
                                    attemptChessMove(dragOrigin, sq);
                                  }
                                  setDragOrigin(null);
                                }}
                                onClick={() => handleChessSquareClick(sq)}
                                className={`relative flex items-center justify-center transition-colors ${squareBg}`}
                                aria-label={`Square ${sq}`}
                              >
                                {isCheckedKing && (
                                  <span
                                    className="absolute inset-0 pointer-events-none"
                                    style={{
                                      background:
                                        'radial-gradient(circle, rgba(220,38,38,0.85) 0%, rgba(220,38,38,0.28) 58%, transparent 80%)',
                                    }}
                                  />
                                )}

                                {visualCol === 0 && (
                                  <span
                                    className={`absolute top-0.5 left-1 text-[10px] font-mono font-bold leading-none pointer-events-none ${coordTextColor}`}
                                  >
                                    {8 - rIdx}
                                  </span>
                                )}
                                {visualRow === 7 && (
                                  <span
                                    className={`absolute bottom-0.5 right-1 text-[10px] font-mono font-bold leading-none pointer-events-none ${coordTextColor}`}
                                  >
                                    {fileLetters[fIdx]}
                                  </span>
                                )}

                                {isLegal && !piece && (
                                  <span className="w-3.5 h-3.5 rounded-full bg-black/22 pointer-events-none z-10" />
                                )}
                                {isLegal && piece && (
                                  <span className="absolute inset-1 rounded-full border-[3.5px] border-black/28 pointer-events-none z-10" />
                                )}

                                {pieceKey && (
                                  <ChessPieceSvg
                                    piece={pieceKey}
                                    className="w-[84%] h-[84%] z-10 transition-transform duration-150 hover:scale-105"
                                  />
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>

                      {/* Pawn Promotion Picker Overlay */}
                      {pendingPromotion && (
                        <div className="absolute inset-0 z-20 bg-black/60 backdrop-blur-[2px] rounded-xl flex items-center justify-center p-4">
                          <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSurface} shadow-xl space-y-3`}>
                            <p className="text-xs font-bold text-center font-display">
                              {gt.choosePromo}
                            </p>
                            <div className="flex items-center gap-2">
                              {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                                <button
                                  key={promo}
                                  type="button"
                                  onClick={() =>
                                    executeWhiteChessMove(
                                      pendingPromotion.from,
                                      pendingPromotion.to,
                                      promo
                                    )
                                  }
                                  className="w-14 h-14 rounded-lg bg-[#F0D9B5] hover:bg-[#CDD26A] border border-[#8C5E3C] flex items-center justify-center transition-colors"
                                  aria-label={`Promote to ${promo}`}
                                >
                                  <ChessPieceSvg piece={`w${promo}`} className="w-11 h-11" />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Bottom Player / Captured Pieces & Chess Clock Bar */}
                    <div className={`flex items-center justify-between px-3 py-2 rounded-lg border ${bottomTurnActive ? 'border-amber-500' : theme.border} ${theme.bgSubtle} min-h-[42px]`}>
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full border ${chessFlipped ? 'bg-[#1E2430] border-slate-600' : 'bg-[#FAF7F0] border-slate-500'}`} />
                        <span className="text-xs font-semibold">
                          {chessFlipped ? `Amberfire (${lvlLabel})` : gt.youWhite}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          {bottomCaptured.map((p, idx) => (
                            <div key={`${p}-${idx}`} className="w-5 h-5 flex items-center justify-center">
                              <ChessPieceSvg piece={p} className="w-full h-full" />
                            </div>
                          ))}
                          {bottomAdvantage > 0 && (
                            <span className="ml-1 text-xs font-mono font-bold text-emerald-500">
                              +{bottomAdvantage}
                            </span>
                          )}
                        </div>
                        {timeControl > 0 && (
                          <div
                            className={`px-2.5 py-1 rounded font-mono text-xs font-bold tabular-nums flex items-center gap-1 ${
                              bottomSeconds <= 30 && bottomTurnActive
                                ? 'bg-red-600 text-white'
                                : bottomTurnActive
                                ? `${theme.accentBg} text-white`
                                : `${theme.bgSurface} ${theme.textSecondary}`
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {formatChessClock(bottomSeconds)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {chessStatus !== 'PLAYING' && (
                <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
                  <span className="text-sm font-bold">
                    {chessOutcomeNote ||
                      (chessStatus === 'WIN'
                        ? gt.chessWin
                        : chessStatus === 'LOSS'
                        ? gt.chessLoss
                        : gt.chessDraw)}
                  </span>
                  <button
                    type="button"
                    onClick={() => resetChess()}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    {gt.playAgain}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold font-display">{gt.c4Title}</h2>
                  <p className={`text-xs ${theme.textSecondary}`}>
                    {gt.c4Sub(lvlLabel)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetC4}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {gt.playAgain}
                </button>
              </div>

              <div className="max-w-md mx-auto bg-blue-900 p-3 rounded-xl border border-blue-700 space-y-2">
                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: C4_COLS }, (_, col) => (
                    <button
                      key={col}
                      type="button"
                      disabled={c4Status !== 'PLAYING' || c4Thinking}
                      onClick={() => handleC4Drop(col)}
                      className="py-1.5 text-xs font-mono font-bold text-blue-100 bg-blue-800 hover:bg-blue-700 rounded-md transition-colors"
                    >
                      {gt.dropBtn}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {c4Board.map((row, rIdx) =>
                    row.map((cell, cIdx) => (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        type="button"
                        onClick={() => handleC4Drop(cIdx)}
                        aria-label={`Column ${cIdx + 1}`}
                        className={`aspect-square rounded-full border-2 border-blue-950 transition-colors ${
                          cell === 'P'
                            ? 'bg-sky-400'
                            : cell === 'AI'
                            ? 'bg-red-500'
                            : 'bg-slate-900/70'
                        }`}
                      />
                    ))
                  )}
                </div>
              </div>

              {c4Status !== 'PLAYING' && (
                <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
                  <span className="text-sm font-bold">
                    {c4Status === 'WIN'
                      ? gt.c4Win
                      : c4Status === 'LOSS'
                      ? gt.c4Loss
                      : gt.c4Draw}
                  </span>
                  <button
                    type="button"
                    onClick={resetC4}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
                  >
                    {gt.playAgain}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Amberfire Opponent Reactions & Match Log */}
        <div className="lg:col-span-4 space-y-4">
          <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
            {(() => {
              const activeStatus =
                gameType === 'chess'
                  ? chessStatus
                  : gameType === 'tictactoe'
                  ? tttStatus
                  : gameType === 'connect4'
                  ? c4Status
                  : extStatus;
              const isAiThinking =
                gameType === 'chess'
                  ? chessThinking
                  : gameType === 'tictactoe'
                  ? tttThinking
                  : gameType === 'connect4'
                  ? c4Thinking
                  : extThinking;
              const opponentMood: AiMood = isAiThinking
                ? 'thinking'
                : activeStatus === 'WIN'
                ? 'excited'
                : activeStatus === 'LOSS'
                ? 'playful'
                : activeStatus === 'DRAW'
                ? 'curious'
                : 'neutral';
              return (
                <div className="flex items-center gap-3">
                  {mode === 'child' ? (
                    <MascotAvatar theme={theme} sizeClass="w-11 h-11" mood={opponentMood} />
                  ) : (
                    <VenexThunderboltLogo className="w-10 h-10" mood={opponentMood} />
                  )}
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold font-display truncate">{gt.venexCorner}</h3>
                      <p className={`text-xs ${theme.textSecondary} truncate`}>
                        {voiceProfile.label} · {voiceProfile.voiceBadge}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (speakingBanter) {
                            stopBanterSpeech();
                          } else {
                            void speakBanterLine(banter);
                          }
                        }}
                        title={`Listen (${voiceProfile.label})`}
                        className={`p-1.5 rounded-md border ${theme.border} ${theme.bgSubtle} ${
                          speakingBanter ? theme.accentText : theme.textSecondary
                        } hover:opacity-100`}
                      >
                        {speakingBanter ? <StopIcon className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !autoVoiceBanter;
                          setAutoVoiceBanter(next);
                          if (!next) stopBanterSpeech();
                        }}
                        title="Auto-speak opponent commentary"
                        className={`px-2 py-1 text-[11px] font-semibold rounded-md border inline-flex items-center gap-1 ${
                          autoVoiceBanter
                            ? `${theme.accentBg} text-white border-transparent`
                            : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                        }`}
                      >
                        <Headphones className="w-3 h-3" />
                        <span>{autoVoiceBanter ? 'Auto' : 'Voice'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
            <p className={`text-sm leading-relaxed p-3 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
              {banter}
            </p>
          </div>

          {gameType === 'chess' && (
            <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold font-display">{gt.scoreSheet}</h3>
                <span className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
                  {gt.movesCount(Math.ceil(chessGame.history().length / 2))}
                </span>
              </div>
              {chessGame.history().length === 0 ? (
                <p className={`text-xs ${theme.textSecondary}`}>{gt.noMovesYet}</p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-1 text-xs font-mono tabular-nums">
                  {Array.from(
                    { length: Math.ceil(chessGame.history().length / 2) },
                    (_, idx) => {
                      const hist = chessGame.history();
                      const whiteMove = hist[idx * 2];
                      const blackMove = hist[idx * 2 + 1];
                      return (
                        <div
                          key={idx}
                          className={`grid grid-cols-12 px-2 py-1 rounded ${
                            idx % 2 === 0 ? theme.bgSubtle : ''
                          }`}
                        >
                          <span className={`col-span-2 ${theme.textSecondary}`}>{idx + 1}.</span>
                          <span className="col-span-5 font-semibold">{whiteMove}</span>
                          <span className={`col-span-5 ${theme.textSecondary}`}>{blackMove || ''}</span>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          )}

          <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
                <Medal className="w-4 h-4 text-amber-500" />
                {gt.leaderboardTitle}
              </h3>
              <div className={`flex items-center rounded-lg border ${theme.border} ${theme.bgSubtle} p-0.5 text-[11px]`}>
                {([
                  { id: 'points', label: gt.leaderboardSortPoints },
                  { id: 'wins', label: gt.leaderboardSortWins },
                  { id: 'streak', label: gt.leaderboardSortStreak },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLbSort(tab.id)}
                    className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                      lbSort === tab.id ? `${theme.accentBg} text-white` : theme.textSecondary
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {myRankIndex >= 0 && (
              <div className={`px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-center justify-between text-xs`}>
                <span className="font-semibold">
                  {gt.leaderboardCols.rank} #{myRankIndex + 1} · {sortedLeaderboard[myRankIndex].displayName}
                </span>
                <span className="font-mono tabular-nums font-bold text-amber-500">
                  {sortedLeaderboard[myRankIndex].points.toLocaleString()} pts
                </span>
              </div>
            )}

            {sortedLeaderboard.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>{gt.leaderboardEmpty}</p>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                <div className={`grid grid-cols-12 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${theme.textSecondary}`}>
                  <span className="col-span-2">{gt.leaderboardCols.rank}</span>
                  <span className="col-span-5">{gt.leaderboardCols.player}</span>
                  <span className="col-span-2 text-right">{gt.leaderboardCols.record}</span>
                  <span className="col-span-3 text-right">{gt.leaderboardCols.points}</span>
                </div>
                {sortedLeaderboard.map((entry, idx) => {
                  const isMe = Boolean(currentUserUid && entry.userId === currentUserUid);
                  const winPct = entry.played > 0 ? Math.round((entry.wins / entry.played) * 100) : 0;
                  const rankTone =
                    idx === 0
                      ? 'text-amber-500 font-extrabold'
                      : idx === 1
                      ? 'text-slate-400 font-bold'
                      : idx === 2
                      ? 'text-orange-500 font-bold'
                      : `${theme.textSecondary} font-semibold`;
                  return (
                    <div
                      key={entry.userId}
                      className={`grid grid-cols-12 items-center px-2.5 py-2 rounded-lg border text-xs ${
                        isMe
                          ? 'border-amber-500/60 bg-amber-500/10'
                          : `${theme.border} ${theme.bgSubtle}`
                      }`}
                    >
                      <span className={`col-span-2 font-mono tabular-nums ${rankTone}`}>
                        #{idx + 1}
                      </span>
                      <div className="col-span-5 min-w-0 pr-1">
                        <div className="font-semibold truncate flex items-center gap-1">
                          <span className="truncate">{entry.displayName}</span>
                          {isMe && (
                            <span className={`text-[10px] font-mono ${theme.accentText} shrink-0`}>
                              ({gt.leaderboardYou})
                            </span>
                          )}
                        </div>
                        <div className={`text-[10px] ${theme.textSecondary} truncate font-mono tabular-nums`}>
                          {gt.names[entry.favoriteGame] || entry.favoriteGame} · {winPct}%
                          {entry.currentStreak > 1 ? (
                            <span className="inline-flex items-center gap-0.5 ml-1 text-amber-500 font-semibold">
                              <Flame className="w-2.5 h-2.5" />
                              {entry.currentStreak}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <span className={`col-span-2 text-right font-mono tabular-nums text-[11px] ${theme.textSecondary}`}>
                        {entry.wins}-{entry.losses}
                      </span>
                      <span className="col-span-3 text-right font-mono tabular-nums font-bold">
                        {entry.points.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-3`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-500" />
                {gt.recentMatches}
              </h3>
              <span className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
                {recentMatches.length}
              </span>
            </div>
            {recentMatches.length === 0 ? (
              <p className={`text-xs ${theme.textSecondary}`}>
                {gt.noMatchesYet}
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {recentMatches.slice(0, 8).map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between text-xs px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                  >
                    <span className="font-medium capitalize">
                      {gt.names[m.gameType] || m.gameType} · {gt.levels[m.level] || m.level}
                    </span>
                    <span
                      className={`font-mono font-bold uppercase ${
                        m.result === 'win'
                          ? 'text-emerald-500'
                          : m.result === 'loss'
                          ? 'text-red-500'
                          : theme.textSecondary
                      }`}
                    >
                      {gt.results[m.result] || m.result}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
