import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AppLanguage, GameLevel, GameResult, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

export interface MancalaGameProps {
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

// Pits: 0..5 = Player pits, 6 = Player Store, 7..12 = AI pits, 13 = AI Store
type MancalaSide = 'P' | 'AI';

function createInitialPits(): number[] {
  return [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0];
}

function isSideEmpty(pits: number[], side: MancalaSide): boolean {
  const start = side === 'P' ? 0 : 7;
  for (let i = start; i < start + 6; i++) {
    if (pits[i] > 0) return false;
  }
  return true;
}

function applyMancalaMove(
  pits: number[],
  pitIdx: number,
  side: MancalaSide
): { nextPits: number[]; extraTurn: boolean; captured: number; ended: boolean } {
  const next = [...pits];
  let stones = next[pitIdx];
  next[pitIdx] = 0;

  const ownStore = side === 'P' ? 6 : 13;
  const oppStore = side === 'P' ? 13 : 6;

  let cursor = pitIdx;
  while (stones > 0) {
    cursor = (cursor + 1) % 14;
    if (cursor === oppStore) continue;
    next[cursor]++;
    stones--;
  }

  let captured = 0;
  const isOwnPit = side === 'P' ? cursor >= 0 && cursor <= 5 : cursor >= 7 && cursor <= 12;
  if (isOwnPit && next[cursor] === 1) {
    const oppositeIdx = 12 - cursor;
    if (next[oppositeIdx] > 0) {
      captured = next[oppositeIdx] + 1;
      next[ownStore] += captured;
      next[cursor] = 0;
      next[oppositeIdx] = 0;
    }
  }

  const pEmpty = isSideEmpty(next, 'P');
  const aiEmpty = isSideEmpty(next, 'AI');
  let ended = false;

  if (pEmpty || aiEmpty) {
    ended = true;
    for (let i = 0; i <= 5; i++) {
      next[6] += next[i];
      next[i] = 0;
    }
    for (let i = 7; i <= 12; i++) {
      next[13] += next[i];
      next[i] = 0;
    }
  }

  const extraTurn = !ended && cursor === ownStore;
  return { nextPits: next, extraTurn, captured, ended };
}

function evaluateMancala(pits: number[]): number {
  const aiPitsSum = pits.slice(7, 13).reduce((a, b) => a + b, 0);
  const pPitsSum = pits.slice(0, 6).reduce((a, b) => a + b, 0);
  return (pits[13] - pits[6]) * 4 + (aiPitsSum - pPitsSum);
}

function mancalaMinimax(
  pits: number[],
  depth: number,
  maximizingAi: boolean,
  alpha: number,
  beta: number
): number {
  if (depth === 0 || isSideEmpty(pits, 'P') || isSideEmpty(pits, 'AI')) {
    return evaluateMancala(pits);
  }

  const start = maximizingAi ? 7 : 0;
  const side: MancalaSide = maximizingAi ? 'AI' : 'P';
  let best = maximizingAi ? -Infinity : Infinity;

  for (let i = start; i < start + 6; i++) {
    if (pits[i] === 0) continue;
    const { nextPits, extraTurn, ended } = applyMancalaMove(pits, i, side);
    const nextMax = ended ? maximizingAi : extraTurn ? maximizingAi : !maximizingAi;
    const val = ended
      ? (nextPits[13] - nextPits[6]) * 20
      : mancalaMinimax(nextPits, depth - 1, nextMax, alpha, beta);

    if (maximizingAi) {
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
      if (beta <= alpha) break;
    } else {
      best = Math.min(best, val);
      beta = Math.min(beta, val);
      if (beta <= alpha) break;
    }
  }
  return best;
}

function pickAiMancalaPit(pits: number[], level: GameLevel): number {
  const legal = [7, 8, 9, 10, 11, 12].filter((idx) => pits[idx] > 0);
  if (legal.length === 0) return -1;

  if (level === 'easy') {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  if (level === 'medium') {
    let bestPit = legal[0];
    let bestScore = -Infinity;
    for (const idx of legal) {
      const sim = applyMancalaMove(pits, idx, 'AI');
      const s = (sim.extraTurn ? 15 : 0) + sim.captured * 3 + (sim.nextPits[13] - pits[13]);
      if (s > bestScore) {
        bestScore = s;
        bestPit = idx;
      }
    }
    return bestPit;
  }

  let bestPit = legal[0];
  let bestVal = -Infinity;
  for (const idx of legal) {
    const sim = applyMancalaMove(pits, idx, 'AI');
    const val = sim.ended
      ? (sim.nextPits[13] - sim.nextPits[6]) * 20
      : mancalaMinimax(sim.nextPits, 4, sim.extraTurn, -Infinity, Infinity);
    if (val > bestVal) {
      bestVal = val;
      bestPit = idx;
    }
  }
  return bestPit;
}

function renderStoneCluster(count: number, side: 'P' | 'AI' | 'store') {
  const shown = Math.min(count, 12);
  const stoneCls =
    side === 'P'
      ? 'bg-amber-400 border-amber-200'
      : side === 'AI'
      ? 'bg-rose-400 border-rose-200'
      : 'bg-cyan-300 border-white/70';

  return (
    <div className="flex flex-wrap items-center justify-center gap-1 max-w-[44px] min-h-[20px]">
      {Array.from({ length: shown }).map((_, idx) => (
        <span key={idx} className={`w-2 h-2 rounded-full border ${stoneCls}`} />
      ))}
    </div>
  );
}

export function MancalaGame({
  theme,
  level,
  language = 'en',
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onBanterEvent,
  onThinkingChange,
  onMatchStatusChange,
}: MancalaGameProps) {
  const t = getTranslations(language);
  const mg = t.games.mancala;
  const lvlLabel = t.games.levels[level];

  const [pits, setPits] = useState<number[]>(() => createInitialPits());
  const [turn, setTurn] = useState<MancalaSide>('P');
  const [status, setStatus] = useState<'PLAYING' | 'WIN' | 'LOSS' | 'DRAW'>('PLAYING');
  const [movesCount, setMovesCount] = useState(0);
  const [lastPit, setLastPit] = useState<number | null>(null);
  const [note, setNote] = useState('');

  const timerRef = useRef<number | null>(null);
  const loopSessionRef = useRef(0);

  const resetMatch = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    loopSessionRef.current++;
    setPits(createInitialPits());
    setTurn('P');
    setStatus('PLAYING');
    setMovesCount(0);
    setLastPit(null);
    setNote(mg.readyStatus(lvlLabel));
    onThinkingChange(false);
    onMatchStatusChange('PLAYING');
    onStatusUpdate(mg.readyStatus(lvlLabel));
  }, [lvlLabel, mg, onMatchStatusChange, onStatusUpdate, onThinkingChange]);

  useEffect(() => {
    resetMatch();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [resetMatch]);

  const finishGame = useCallback(
    (finalPits: number[], totalMoves: number) => {
      const pScore = finalPits[6];
      const aiScore = finalPits[13];
      const result: GameResult = pScore > aiScore ? 'win' : aiScore > pScore ? 'loss' : 'draw';
      const st = result === 'win' ? 'WIN' : result === 'loss' ? 'LOSS' : 'DRAW';
      setStatus(st);
      onThinkingChange(false);
      onMatchStatusChange(st);

      if (result === 'win') {
        onPlayTone(820, 0.22, 'triangle');
        setNote(mg.winBanner(pScore, aiScore));
        onMatchEnd(result, totalMoves, `Player won Mancala ${pScore}-${aiScore}!`);
      } else if (result === 'loss') {
        onPlayTone(210, 0.24, 'sawtooth');
        setNote(mg.lossBanner(aiScore, pScore));
        onMatchEnd(result, totalMoves, `Amberfire won Mancala ${aiScore}-${pScore}!`);
      } else {
        onPlayTone(440, 0.16, 'sine');
        setNote(mg.drawBanner(pScore));
        onMatchEnd(result, totalMoves, `Mancala tied ${pScore}-${aiScore}!`);
      }
    },
    [mg, onMatchEnd, onMatchStatusChange, onPlayTone, onThinkingChange]
  );

  // Automatic AI Turn
  useEffect(() => {
    if (status !== 'PLAYING' || turn !== 'AI') return;
    const token = loopSessionRef.current;
    onThinkingChange(true);

    timerRef.current = window.setTimeout(() => {
      if (loopSessionRef.current !== token) return;
      const aiPit = pickAiMancalaPit(pits, level);
      if (aiPit === -1) {
        onThinkingChange(false);
        return;
      }

      const { nextPits, extraTurn, captured, ended } = applyMancalaMove(pits, aiPit, 'AI');
      const nextMoves = movesCount + 1;
      setPits(nextPits);
      setMovesCount(nextMoves);
      setLastPit(aiPit);
      onPlayTone(captured > 0 ? 520 : 350, 0.08, 'sine');
      onStatusUpdate(mg.aiPitLog(13 - aiPit));

      if (ended) {
        finishGame(nextPits, nextMoves);
        return;
      }

      if (extraTurn) {
        setNote(mg.aiExtraTurn);
        setTurn('AI');
      } else {
        if (captured > 0) {
          setNote(mg.aiCaptured(captured));
          onBanterEvent(`Amberfire captured ${captured} stones in Mancala!`, '');
        } else {
          setNote(mg.yourTurn);
        }
        setTurn('P');
        onThinkingChange(false);
      }
    }, 620);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [
    finishGame,
    level,
    mg,
    movesCount,
    onBanterEvent,
    onPlayTone,
    onStatusUpdate,
    onThinkingChange,
    pits,
    status,
    turn,
  ]);

  const handlePlayerPit = (idx: number) => {
    if (status !== 'PLAYING' || turn !== 'P' || pits[idx] === 0) return;

    const { nextPits, extraTurn, captured, ended } = applyMancalaMove(pits, idx, 'P');
    const nextMoves = movesCount + 1;
    setPits(nextPits);
    setMovesCount(nextMoves);
    setLastPit(idx);
    onPlayTone(captured > 0 ? 690 : 540, 0.08, 'sine');
    onStatusUpdate(mg.youPitLog(idx + 1));

    if (ended) {
      finishGame(nextPits, nextMoves);
      return;
    }

    if (extraTurn) {
      setNote(mg.youExtraTurn);
      setTurn('P');
      return;
    }

    if (captured > 0) {
      setNote(mg.youCaptured(captured));
      onBanterEvent(`Player captured ${captured} stones in Mancala!`, '');
    } else {
      setNote(mg.aiThinking);
    }
    setTurn('AI');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{mg.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {mg.scoreLine(pits[6], pits[13], lvlLabel)}
          </p>
        </div>
        <button
          type="button"
          onClick={resetMatch}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {mg.newMatch}
        </button>
      </div>

      {/* Turn / Rule Status Line */}
      <div className={`px-4 py-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-medium`}>
        {note}
      </div>

      {/* Wooden Mancala Board */}
      <div className="rounded-2xl border border-amber-900/60 bg-gradient-to-br from-[#3B2618] to-[#26170E] text-amber-50 p-4 sm:p-5 shadow-lg">
        <div className="grid grid-cols-8 gap-2.5 items-stretch">
          {/* AI Store (Left, Index 13) */}
          <div className="col-span-1 rounded-xl border border-amber-500/30 bg-[#1B100A]/80 p-2 flex flex-col items-center justify-between min-h-[168px]">
            <span className="text-[10px] font-bold uppercase tracking-wide text-rose-300">
              {mg.aiStore}
            </span>
            {renderStoneCluster(pits[13], 'store')}
            <span className="text-2xl font-black font-mono tabular-nums text-rose-200">
              {pits[13]}
            </span>
          </div>

          {/* 6x2 Pits Center */}
          <div className="col-span-6 grid grid-rows-2 gap-2.5">
            {/* Top Row: AI Pits (12 down to 7 visually) */}
            <div className="grid grid-cols-6 gap-2">
              {[12, 11, 10, 9, 8, 7].map((idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-2 flex flex-col items-center justify-between min-h-[78px] bg-[#1D120B]/85 ${
                    lastPit === idx ? 'border-rose-400 ring-1 ring-rose-400/60' : 'border-amber-700/40'
                  }`}
                >
                  <span className="text-[10px] font-mono text-amber-200/50">A{13 - idx}</span>
                  {renderStoneCluster(pits[idx], 'AI')}
                  <span className="text-sm font-bold font-mono tabular-nums">{pits[idx]}</span>
                </div>
              ))}
            </div>

            {/* Bottom Row: Player Pits (0 to 5) */}
            <div className="grid grid-cols-6 gap-2">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const clickable = status === 'PLAYING' && turn === 'P' && pits[idx] > 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!clickable}
                    onClick={() => handlePlayerPit(idx)}
                    className={`rounded-xl border p-2 flex flex-col items-center justify-between min-h-[78px] transition-transform ${
                      clickable
                        ? 'bg-[#4E311E] hover:bg-[#5E3B25] border-amber-400/70 active:scale-95 cursor-pointer'
                        : 'bg-[#1D120B]/70 border-amber-700/35 opacity-60 cursor-default'
                    } ${lastPit === idx ? 'ring-2 ring-amber-300' : ''}`}
                  >
                    <span className="text-sm font-bold font-mono tabular-nums text-amber-100">
                      {pits[idx]}
                    </span>
                    {renderStoneCluster(pits[idx], 'P')}
                    <span className="text-[10px] font-mono text-amber-200/65">P{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player Store (Right, Index 6) */}
          <div className="col-span-1 rounded-xl border border-amber-400/50 bg-[#1B100A]/80 p-2 flex flex-col items-center justify-between min-h-[168px]">
            <span className="text-[10px] font-bold uppercase tracking-wide text-amber-300">
              {mg.yourStore}
            </span>
            {renderStoneCluster(pits[6], 'store')}
            <span className="text-2xl font-black font-mono tabular-nums text-amber-200">
              {pits[6]}
            </span>
          </div>
        </div>
      </div>

      {status !== 'PLAYING' && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-3`}>
          <span className="text-sm font-bold">{note}</span>
          <button
            type="button"
            onClick={resetMatch}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
          >
            {mg.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}
