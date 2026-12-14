import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, RotateCcw } from 'lucide-react';
import { AppLanguage, GameLevel, GameResult, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

export interface StrategyGameProps {
  theme: ThemeDefinition;
  level: GameLevel;
  language?: AppLanguage;
  onPlayTone: (freq: number, duration?: number, type?: OscillatorType) => void;
  onMatchEnd: (result: GameResult, movesCount: number, banterEvent: string, summary?: string) => void;
  onStatusUpdate: (text: string) => void;
  onBanterEvent: (event: string, summary?: string) => void;
  onThinkingChange: (thinking: boolean) => void;
  onMatchStatusChange: (status: 'PLAYING' | 'WIN' | 'LOSS' | 'DRAW') => void;
}

// ============================================================================
// CHECKERS VS AI
// ============================================================================

type CheckerSide = 'P' | 'AI';
interface CheckerPiece {
  side: CheckerSide;
  king: boolean;
}
type CheckerBoard = (CheckerPiece | null)[][];

interface CheckerCoord {
  r: number;
  c: number;
}

interface CheckerMove {
  from: CheckerCoord;
  to: CheckerCoord;
  captured: CheckerCoord | null;
}

function createCheckersBoard(): CheckerBoard {
  const board: CheckerBoard = Array.from({ length: 8 }, () => Array<CheckerPiece | null>(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = { side: 'AI', king: false };
        else if (r > 4) board[r][c] = { side: 'P', king: false };
      }
    }
  }
  return board;
}

function cloneCheckersBoard(board: CheckerBoard): CheckerBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function getMoveDirs(piece: CheckerPiece): Array<[number, number]> {
  if (piece.king) {
    return [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
  }
  return piece.side === 'P'
    ? [
        [-1, -1],
        [-1, 1],
      ]
    : [
        [1, -1],
        [1, 1],
      ];
}

function getPieceJumps(board: CheckerBoard, r: number, c: number): CheckerMove[] {
  const piece = board[r][c];
  if (!piece) return [];
  const jumps: CheckerMove[] = [];
  for (const [dr, dc] of getMoveDirs(piece)) {
    const mr = r + dr;
    const mc = c + dc;
    const lr = r + dr * 2;
    const lc = c + dc * 2;
    if (lr < 0 || lr >= 8 || lc < 0 || lc >= 8) continue;
    const mid = board[mr][mc];
    if (mid && mid.side !== piece.side && !board[lr][lc]) {
      jumps.push({
        from: { r, c },
        to: { r: lr, c: lc },
        captured: { r: mr, c: mc },
      });
    }
  }
  return jumps;
}

function getLegalCheckerMoves(
  board: CheckerBoard,
  side: CheckerSide,
  lockedFrom?: CheckerCoord | null
): CheckerMove[] {
  if (lockedFrom) {
    return getPieceJumps(board, lockedFrom.r, lockedFrom.c);
  }
  const jumps: CheckerMove[] = [];
  const steps: CheckerMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.side !== side) continue;
      jumps.push(...getPieceJumps(board, r, c));
      for (const [dr, dc] of getMoveDirs(p)) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !board[nr][nc]) {
          steps.push({ from: { r, c }, to: { r: nr, c: nc }, captured: null });
        }
      }
    }
  }
  return jumps.length > 0 ? jumps : steps;
}

function applySingleCheckerStep(
  board: CheckerBoard,
  move: CheckerMove
): { next: CheckerBoard; promoted: boolean } {
  const next = cloneCheckersBoard(board);
  const piece = next[move.from.r][move.from.c];
  if (!piece) return { next, promoted: false };
  next[move.from.r][move.from.c] = null;
  if (move.captured) {
    next[move.captured.r][move.captured.c] = null;
  }
  const willCrown =
    !piece.king &&
    ((piece.side === 'P' && move.to.r === 0) || (piece.side === 'AI' && move.to.r === 7));
  next[move.to.r][move.to.c] = {
    side: piece.side,
    king: piece.king || willCrown,
  };
  return { next, promoted: willCrown };
}

interface CheckerTurnSequence {
  steps: CheckerMove[];
  resultingBoard: CheckerBoard;
}

function expandCheckerTurnSequences(board: CheckerBoard, side: CheckerSide): CheckerTurnSequence[] {
  const initialMoves = getLegalCheckerMoves(board, side);
  if (initialMoves.length === 0) return [];
  const sequences: CheckerTurnSequence[] = [];

  const dfs = (curBoard: CheckerBoard, move: CheckerMove, path: CheckerMove[]) => {
    const { next, promoted } = applySingleCheckerStep(curBoard, move);
    const nextPath = [...path, move];
    if (move.captured && !promoted) {
      const followUps = getPieceJumps(next, move.to.r, move.to.c);
      if (followUps.length > 0) {
        for (const f of followUps) {
          dfs(next, f, nextPath);
        }
        return;
      }
    }
    sequences.push({ steps: nextPath, resultingBoard: next });
  };

  for (const m of initialMoves) {
    dfs(board, m, []);
  }
  return sequences;
}

function evaluateCheckersBoard(board: CheckerBoard): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const base = p.king ? 180 : 100;
      const advance = p.king ? 0 : p.side === 'AI' ? r * 6 : (7 - r) * 6;
      const center = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 10 : 0;
      const val = base + advance + center;
      score += p.side === 'AI' ? val : -val;
    }
  }
  return score;
}

function checkersAlphaBeta(
  board: CheckerBoard,
  depth: number,
  alpha: number,
  beta: number,
  maximizingAi: boolean
): number {
  const side: CheckerSide = maximizingAi ? 'AI' : 'P';
  const turns = expandCheckerTurnSequences(board, side);
  if (turns.length === 0) {
    return maximizingAi ? -50000 - depth * 100 : 50000 + depth * 100;
  }
  if (depth === 0) {
    return evaluateCheckersBoard(board);
  }

  if (maximizingAi) {
    let best = -Infinity;
    for (const t of turns) {
      const val = checkersAlphaBeta(t.resultingBoard, depth - 1, alpha, beta, false);
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const t of turns) {
      const val = checkersAlphaBeta(t.resultingBoard, depth - 1, alpha, beta, true);
      best = Math.min(best, val);
      beta = Math.min(beta, val);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickCheckersAiTurn(board: CheckerBoard, level: GameLevel): CheckerTurnSequence | null {
  const turns = expandCheckerTurnSequences(board, 'AI');
  if (turns.length === 0) return null;

  if (level === 'easy') {
    return turns[Math.floor(Math.random() * turns.length)];
  }

  const depth = level === 'medium' ? 1 : 3;
  let bestScore = -Infinity;
  let bestTurns: CheckerTurnSequence[] = [];
  for (const t of turns) {
    const score = checkersAlphaBeta(t.resultingBoard, depth, -Infinity, Infinity, false);
    if (score > bestScore) {
      bestScore = score;
      bestTurns = [t];
    } else if (score === bestScore) {
      bestTurns.push(t);
    }
  }
  return bestTurns[Math.floor(Math.random() * bestTurns.length)] || turns[0];
}

export function CheckersGame({
  theme,
  level,
  language = 'en',
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onBanterEvent,
  onThinkingChange,
  onMatchStatusChange,
}: StrategyGameProps) {
  const t = getTranslations(language);
  const ct = t.games.checkers;
  const lvlLabel = t.games.levels[level];
  const [board, setBoard] = useState<CheckerBoard>(createCheckersBoard);
  const [selected, setSelected] = useState<CheckerCoord | null>(null);
  const [chainLock, setChainLock] = useState<CheckerCoord | null>(null);
  const [status, setStatus] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [aiThinking, setAiThinking] = useState(false);
  const [movesCount, setMovesCount] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: CheckerCoord; to: CheckerCoord } | null>(null);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    onThinkingChange(aiThinking);
  }, [aiThinking, onThinkingChange]);

  useEffect(() => {
    onMatchStatusChange(status);
  }, [status, onMatchStatusChange]);

  const legalMoves = useMemo(
    () => (status === 'PLAYING' && !aiThinking ? getLegalCheckerMoves(board, 'P', chainLock) : []),
    [board, status, aiThinking, chainLock]
  );

  const hasMandatoryJump = legalMoves.some((m) => m.captured !== null);

  const activeTargets = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.from.r === selected.r && m.from.c === selected.c);
  }, [legalMoves, selected]);

  const resetGame = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBoard(createCheckersBoard());
    setSelected(null);
    setChainLock(null);
    setStatus('PLAYING');
    setAiThinking(false);
    setMovesCount(0);
    setLastMove(null);
    onStatusUpdate(ct.readyStatus(lvlLabel));
  };

  const counts = useMemo(() => {
    let p = 0;
    let ai = 0;
    for (const row of board) {
      for (const cell of row) {
        if (cell?.side === 'P') p++;
        if (cell?.side === 'AI') ai++;
      }
    }
    return { p, ai };
  }, [board]);

  const runAiTurn = (boardAfterPlayer: CheckerBoard, nextMovesCount: number) => {
    const playerHasWon = expandCheckerTurnSequences(boardAfterPlayer, 'AI').length === 0;
    if (playerHasWon) {
      setStatus('WIN');
      onPlayTone(820, 0.22, 'triangle');
      onMatchEnd('win', nextMovesCount, 'Player won Checkers against Amberfire!');
      return;
    }

    setAiThinking(true);
    timerRef.current = window.setTimeout(() => {
      const aiTurn = pickCheckersAiTurn(boardAfterPlayer, level);
      if (!aiTurn) {
        setStatus('WIN');
        onPlayTone(820, 0.22, 'triangle');
        onMatchEnd('win', nextMovesCount, 'Player won Checkers!');
        setAiThinking(false);
        return;
      }

      const finalBoard = aiTurn.resultingBoard;
      const lastStep = aiTurn.steps[aiTurn.steps.length - 1];
      const capturedAny = aiTurn.steps.some((s) => s.captured !== null);
      setBoard(finalBoard);
      setLastMove({ from: aiTurn.steps[0].from, to: lastStep.to });
      const updatedCount = nextMovesCount + 1;
      setMovesCount(updatedCount);
      onPlayTone(capturedAny ? 260 : 380, 0.08, 'sine');

      const playerLegalNext = expandCheckerTurnSequences(finalBoard, 'P');
      if (playerLegalNext.length === 0) {
        setStatus('LOSS');
        onPlayTone(200, 0.24, 'sawtooth');
        onMatchEnd('loss', updatedCount, 'Amberfire won the Checkers match!');
      } else if (capturedAny && aiTurn.steps.length > 1) {
        onBanterEvent('Amberfire landed a multi-jump in Checkers!');
      }
      setAiThinking(false);
    }, 520);
  };

  const handleSquareClick = (r: number, c: number) => {
    if (status !== 'PLAYING' || aiThinking) return;

    const chosenMove = activeTargets.find((m) => m.to.r === r && m.to.c === c);
    if (chosenMove) {
      const { next, promoted } = applySingleCheckerStep(board, chosenMove);
      setBoard(next);
      setLastMove({ from: chosenMove.from, to: chosenMove.to });
      const nextCount = movesCount + 1;
      setMovesCount(nextCount);
      onPlayTone(chosenMove.captured ? 600 : 460, 0.07, 'triangle');

      if (chosenMove.captured && !promoted) {
        const moreJumps = getPieceJumps(next, chosenMove.to.r, chosenMove.to.c);
        if (moreJumps.length > 0) {
          setChainLock(chosenMove.to);
          setSelected(chosenMove.to);
          onStatusUpdate(ct.doubleJumpStatus);
          return;
        }
      }

      if (promoted) {
        onBanterEvent('Player crowned a King in Checkers!');
      }

      setChainLock(null);
      setSelected(null);
      runAiTurn(next, nextCount);
      return;
    }

    if (chainLock) return;

    const clickedPiece = board[r][c];
    if (clickedPiece?.side === 'P') {
      const pieceMoves = legalMoves.filter((m) => m.from.r === r && m.from.c === c);
      if (pieceMoves.length > 0) {
        setSelected({ r, c });
      } else if (hasMandatoryJump) {
        onStatusUpdate(ct.forcedJumpStatus);
      }
    } else {
      setSelected(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{ct.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {aiThinking
              ? ct.aiPlanning
              : chainLock
              ? ct.multiJump
              : hasMandatoryJump
              ? ct.forcedJump
              : ct.scoreLine(counts.p, counts.ai, lvlLabel)}
          </p>
        </div>

        <button
          type="button"
          onClick={resetGame}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {ct.newMatch}
        </button>
      </div>

      <div className="max-w-[440px] mx-auto p-3 rounded-xl bg-gradient-to-br from-[#4A2E1B] to-[#2B190E] border border-[#613E26] shadow-xl">
        <div className="aspect-square grid grid-cols-8 rounded-sm overflow-hidden ring-1 ring-black/40 select-none">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isDark = (r + c) % 2 === 1;
              const isSelected = selected?.r === r && selected?.c === c;
              const isTarget = activeTargets.some((m) => m.to.r === r && m.to.c === c);
              const canPickPiece =
                !chainLock &&
                status === 'PLAYING' &&
                !aiThinking &&
                piece?.side === 'P' &&
                legalMoves.some((m) => m.from.r === r && m.from.c === c);
              const isLast =
                (lastMove?.from.r === r && lastMove?.from.c === c) ||
                (lastMove?.to.r === r && lastMove?.to.c === c);

              let bgClass = isDark ? 'bg-[#8C5E3C]' : 'bg-[#F0D9B5]';
              if (isLast && isDark) bgClass = 'bg-[#9A7B38]';
              if (isSelected) bgClass = 'bg-[#646F40]';

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={!isDark || status !== 'PLAYING' || aiThinking}
                  onClick={() => handleSquareClick(r, c)}
                  aria-label={`Checkers row ${r + 1} column ${c + 1}`}
                  className={`relative flex items-center justify-center transition-colors ${bgClass}`}
                >
                  {isTarget && (
                    <span className="w-4 h-4 rounded-full bg-emerald-400/80 ring-2 ring-white/80 z-10" />
                  )}
                  {piece && (
                    <span
                      className={`w-[76%] h-[76%] rounded-full border-2 flex items-center justify-center shadow-md transition-transform ${
                        piece.side === 'P'
                          ? 'bg-gradient-to-b from-red-500 to-red-700 border-red-200 text-amber-200'
                          : 'bg-gradient-to-b from-slate-700 to-slate-900 border-slate-400 text-amber-300'
                      } ${canPickPiece && hasMandatoryJump ? 'ring-2 ring-amber-400' : ''} ${
                        isSelected ? 'scale-105 ring-2 ring-white' : ''
                      }`}
                    >
                      {piece.king && <Crown className="w-4 h-4" />}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {status !== 'PLAYING' && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
          <span className="text-sm font-bold">
            {status === 'WIN' ? ct.winBanner : ct.lossBanner}
          </span>
          <button
            type="button"
            onClick={resetGame}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
          >
            {ct.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// OTHELLO / REVERSI VS AI
// ============================================================================

type ReversiSide = 'P' | 'AI';
type ReversiBoard = (ReversiSide | null)[][];

const REVERSI_DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const REVERSI_WEIGHTS = [
  [120, -20, 20, 5, 5, 20, -20, 120],
  [-20, -40, -5, -5, -5, -5, -40, -20],
  [20, -5, 15, 3, 3, 15, -5, 20],
  [5, -5, 3, 3, 3, 3, -5, 5],
  [5, -5, 3, 3, 3, 3, -5, 5],
  [20, -5, 15, 3, 3, 15, -5, 20],
  [-20, -40, -5, -5, -5, -5, -40, -20],
  [120, -20, 20, 5, 5, 20, -20, 120],
];

function createReversiBoard(): ReversiBoard {
  const b: ReversiBoard = Array.from({ length: 8 }, () => Array<ReversiSide | null>(8).fill(null));
  b[3][3] = 'AI';
  b[3][4] = 'P';
  b[4][3] = 'P';
  b[4][4] = 'AI';
  return b;
}

function getReversiFlips(board: ReversiBoard, r: number, c: number, side: ReversiSide): Array<[number, number]> {
  if (board[r][c] !== null) return [];
  const opp: ReversiSide = side === 'P' ? 'AI' : 'P';
  const flips: Array<[number, number]> = [];

  for (const [dr, dc] of REVERSI_DIRS) {
    const line: Array<[number, number]> = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === side) {
      flips.push(...line);
    }
  }
  return flips;
}

function getValidReversiMoves(board: ReversiBoard, side: ReversiSide): Array<{ r: number; c: number; flips: number }> {
  const moves: Array<{ r: number; c: number; flips: number }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const f = getReversiFlips(board, r, c, side);
      if (f.length > 0) moves.push({ r, c, flips: f.length });
    }
  }
  return moves;
}

function applyReversiMove(board: ReversiBoard, r: number, c: number, side: ReversiSide): ReversiBoard {
  const flips = getReversiFlips(board, r, c, side);
  const next = board.map((row) => [...row]);
  next[r][c] = side;
  for (const [fr, fc] of flips) {
    next[fr][fc] = side;
  }
  return next;
}

function evaluateReversiBoard(board: ReversiBoard): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 'AI') score += REVERSI_WEIGHTS[r][c];
      else if (board[r][c] === 'P') score -= REVERSI_WEIGHTS[r][c];
    }
  }
  const aiMobility = getValidReversiMoves(board, 'AI').length;
  const pMobility = getValidReversiMoves(board, 'P').length;
  return score + (aiMobility - pMobility) * 8;
}

function pickReversiAiMove(board: ReversiBoard, level: GameLevel): { r: number; c: number } | null {
  const moves = getValidReversiMoves(board, 'AI');
  if (moves.length === 0) return null;

  if (level === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (level === 'medium') {
    let bestScore = -Infinity;
    let bestMoves = [moves[0]];
    for (const m of moves) {
      const score = REVERSI_WEIGHTS[m.r][m.c] + m.flips * 3;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [m];
      } else if (score === bestScore) {
        bestMoves.push(m);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  // Hard: 2-ply lookahead minimizing player's best reply
  let bestScore = -Infinity;
  let bestMoves = [moves[0]];
  for (const m of moves) {
    const afterAi = applyReversiMove(board, m.r, m.c, 'AI');
    const pReplies = getValidReversiMoves(afterAi, 'P');
    let worstForAi = Infinity;
    if (pReplies.length === 0) {
      worstForAi = evaluateReversiBoard(afterAi) + 45;
    } else {
      for (const pm of pReplies) {
        const afterPlayer = applyReversiMove(afterAi, pm.r, pm.c, 'P');
        const ev = evaluateReversiBoard(afterPlayer);
        if (ev < worstForAi) worstForAi = ev;
      }
    }
    if (worstForAi > bestScore) {
      bestScore = worstForAi;
      bestMoves = [m];
    } else if (worstForAi === bestScore) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function countReversiDiscs(board: ReversiBoard): { p: number; ai: number } {
  let p = 0;
  let ai = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 'P') p++;
      if (cell === 'AI') ai++;
    }
  }
  return { p, ai };
}

export function ReversiGame({
  theme,
  level,
  language = 'en',
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onBanterEvent,
  onThinkingChange,
  onMatchStatusChange,
}: StrategyGameProps) {
  const t = getTranslations(language);
  const rt = t.games.reversi;
  const lvlLabel = t.games.levels[level];
  const [board, setBoard] = useState<ReversiBoard>(createReversiBoard);
  const [status, setStatus] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [aiThinking, setAiThinking] = useState(false);
  const [lastPlaced, setLastPlaced] = useState<{ r: number; c: number } | null>(null);
  const [movesCount, setMovesCount] = useState(0);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    onThinkingChange(aiThinking);
  }, [aiThinking, onThinkingChange]);

  useEffect(() => {
    onMatchStatusChange(status);
  }, [status, onMatchStatusChange]);

  const validPlayerMoves = useMemo(
    () => (status === 'PLAYING' && !aiThinking ? getValidReversiMoves(board, 'P') : []),
    [board, status, aiThinking]
  );

  const scores = useMemo(() => countReversiDiscs(board), [board]);

  const resetGame = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBoard(createReversiBoard());
    setStatus('PLAYING');
    setAiThinking(false);
    setLastPlaced(null);
    setMovesCount(0);
    onStatusUpdate(rt.readyStatus(lvlLabel));
  };

  const finalizeMatch = (finalBoard: ReversiBoard, totalMoves: number) => {
    const { p, ai } = countReversiDiscs(finalBoard);
    const res: GameResult = p > ai ? 'win' : p < ai ? 'loss' : 'draw';
    setStatus(res === 'win' ? 'WIN' : res === 'loss' ? 'LOSS' : 'DRAW');
    onPlayTone(res === 'win' ? 840 : res === 'loss' ? 210 : 480, 0.22, res === 'win' ? 'triangle' : 'sine');
    onMatchEnd(
      res,
      totalMoves,
      `Reversi ended ${p}-${ai} (${res})!`,
      `Final score: You ${p} – Amberfire ${ai}`
    );
  };

  const triggerAiSequence = (startingBoard: ReversiBoard, currentMoves: number) => {
    const stepAi = (curBoard: ReversiBoard, count: number) => {
      const aiMove = pickReversiAiMove(curBoard, level);
      if (!aiMove) {
        if (getValidReversiMoves(curBoard, 'P').length === 0) {
          finalizeMatch(curBoard, count);
        } else {
          onStatusUpdate(rt.aiPassedStatus);
        }
        setAiThinking(false);
        return;
      }

      const afterAi = applyReversiMove(curBoard, aiMove.r, aiMove.c, 'AI');
      const nextCount = count + 1;
      setBoard(afterAi);
      setLastPlaced({ r: aiMove.r, c: aiMove.c });
      setMovesCount(nextCount);
      onPlayTone(360, 0.07, 'sine');

      if ((aiMove.r === 0 || aiMove.r === 7) && (aiMove.c === 0 || aiMove.c === 7)) {
        onBanterEvent('Amberfire grabbed a corner square in Othello!');
      }

      const playerHasMoves = getValidReversiMoves(afterAi, 'P').length > 0;
      const aiHasMore = getValidReversiMoves(afterAi, 'AI').length > 0;
      if (!playerHasMoves && !aiHasMore) {
        finalizeMatch(afterAi, nextCount);
        setAiThinking(false);
        return;
      }
      if (!playerHasMoves && aiHasMore) {
        onStatusUpdate(rt.youPassedStatus);
        timerRef.current = window.setTimeout(() => stepAi(afterAi, nextCount), 520);
        return;
      }
      setAiThinking(false);
    };

    setAiThinking(true);
    timerRef.current = window.setTimeout(() => stepAi(startingBoard, currentMoves), 480);
  };

  const handleCellClick = (r: number, c: number) => {
    if (status !== 'PLAYING' || aiThinking) return;
    const valid = validPlayerMoves.find((m) => m.r === r && m.c === c);
    if (!valid) return;

    const nextBoard = applyReversiMove(board, r, c, 'P');
    const nextCount = movesCount + 1;
    setBoard(nextBoard);
    setLastPlaced({ r, c });
    setMovesCount(nextCount);
    onPlayTone(540, 0.07, 'triangle');

    if ((r === 0 || r === 7) && (c === 0 || c === 7)) {
      onBanterEvent('Player captured a corner in Othello!');
    }

    const aiHasMoves = getValidReversiMoves(nextBoard, 'AI').length > 0;
    const playerHasNext = getValidReversiMoves(nextBoard, 'P').length > 0;

    if (!aiHasMoves && !playerHasNext) {
      finalizeMatch(nextBoard, nextCount);
      return;
    }

    if (!aiHasMoves) {
      onStatusUpdate(rt.aiNoMovesStatus);
      return;
    }

    triggerAiSequence(nextBoard, nextCount);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{rt.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {aiThinking
              ? rt.aiFlanking
              : rt.scoreLine(scores.p, scores.ai, validPlayerMoves.length)}
          </p>
        </div>

        <button
          type="button"
          onClick={resetGame}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {rt.newMatch}
        </button>
      </div>

      {/* Live Score Strip */}
      <div className="max-w-[440px] mx-auto grid grid-cols-2 gap-2.5">
        <div className={`px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
          <span className="flex items-center gap-2 text-xs font-semibold">
            <span className="w-3.5 h-3.5 rounded-full bg-slate-950 border border-slate-500" />
            {rt.you}
          </span>
          <span className="text-sm font-mono font-bold tabular-nums">{scores.p}</span>
        </div>
        <div className={`px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
          <span className="flex items-center gap-2 text-xs font-semibold">
            <span className="w-3.5 h-3.5 rounded-full bg-slate-100 border border-slate-400" />
            {rt.venexAi}
          </span>
          <span className="text-sm font-mono font-bold tabular-nums">{scores.ai}</span>
        </div>
      </div>

      {/* Felt Reversi Board */}
      <div className="max-w-[440px] mx-auto p-3 rounded-xl bg-[#0B3B24] border border-emerald-700/70 shadow-xl">
        <div className="aspect-square grid grid-cols-8 gap-1 bg-emerald-950/60 p-1 rounded-md select-none">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const valid = validPlayerMoves.find((m) => m.r === r && m.c === c);
              const isLast = lastPlaced?.r === r && lastPlaced?.c === c;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={!valid || status !== 'PLAYING' || aiThinking}
                  onClick={() => handleCellClick(r, c)}
                  aria-label={`Reversi row ${r + 1} column ${c + 1}`}
                  className={`rounded-sm flex items-center justify-center transition-colors ${
                    valid ? 'bg-[#166D45] hover:bg-[#1E8254]' : 'bg-[#0F5132]'
                  } ${isLast ? 'ring-2 ring-amber-400' : ''}`}
                >
                  {cell ? (
                    <span
                      className={`w-[78%] h-[78%] rounded-full shadow-md transition-transform ${
                        cell === 'P'
                          ? 'bg-gradient-to-b from-slate-800 to-slate-950 border border-slate-600'
                          : 'bg-gradient-to-b from-white to-slate-200 border border-slate-300'
                      }`}
                    />
                  ) : valid ? (
                    <span
                      className="w-3 h-3 rounded-full border-2 border-emerald-200/75"
                      title={`Flip ${valid.flips} disc${valid.flips > 1 ? 's' : ''}`}
                    />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {status !== 'PLAYING' && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between`}>
          <span className="text-sm font-bold">
            {status === 'WIN'
              ? rt.winBanner(scores.p, scores.ai)
              : status === 'LOSS'
              ? rt.lossBanner(scores.ai, scores.p)
              : rt.drawBanner(scores.p)}
          </span>
          <button
            type="button"
            onClick={resetGame}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
          >
            {rt.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}
