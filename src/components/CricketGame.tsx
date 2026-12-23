import React, { useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { GameLevel, GameResult, ThemeDefinition } from '../types';

interface CricketGameProps {
  theme: ThemeDefinition;
  level: GameLevel;
  onPlayTone: (freq: number, duration?: number, type?: OscillatorType) => void;
  onMatchEnd: (result: GameResult, movesCount: number, banterEvent: string, summary?: string) => void;
  onStatusUpdate: (text: string) => void;
  onThinkingChange: (thinking: boolean) => void;
  onMatchStatusChange: (status: 'PLAYING' | 'WIN' | 'LOSS' | 'DRAW') => void;
}

type Innings = 'batting' | 'bowling' | 'done';

const BALL_OPTIONS = [1, 2, 3, 4, 5, 6];
const BALLS_PER_INNINGS = 6;

export function CricketGame({
  theme,
  level,
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onThinkingChange,
  onMatchStatusChange,
}: CricketGameProps) {
  const [innings, setInnings] = useState<Innings>('batting');
  const [runs, setRuns] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [balls, setBalls] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [lastBall, setLastBall] = useState('');
  const [result, setResult] = useState<GameResult | null>(null);
  const [totalBalls, setTotalBalls] = useState(0);

  const finishMatch = (outcome: GameResult, finalRuns: number, finalBalls: number) => {
    setInnings('done');
    setResult(outcome);
    onThinkingChange(false);
    onMatchStatusChange(outcome === 'win' ? 'WIN' : outcome === 'loss' ? 'LOSS' : 'DRAW');
    onPlayTone(outcome === 'win' ? 784 : outcome === 'loss' ? 220 : 520, 0.2);
    const summary = `Cricket chase finished ${finalRuns} runs from ${finalBalls} balls (target ${target ?? 0}).`;
    onStatusUpdate(summary);
    onMatchEnd(outcome, finalBalls, summary);
  };

  const startChase = () => {
    setInnings('bowling');
    setRuns(0);
    setBalls(0);
    setWickets(0);
    setLastBall(`Chase ${runs + 1} runs to win.`);
    onStatusUpdate(`Cricket chase started. Target: ${runs + 1}.`);
  };

  const playBall = (pick: number) => {
    if (innings === 'done') return;

    const opponentPick = Math.floor(Math.random() * BALL_OPTIONS.length) + 1;
    const nextBalls = balls + 1;
    const nextTotalBalls = totalBalls + 1;
    const isOut = pick === opponentPick;

    setBalls(nextBalls);
    setTotalBalls(nextTotalBalls);
    onThinkingChange(false);

    if (innings === 'batting') {
      if (isOut) {
        setWickets(1);
        setTarget(runs + 1);
        setLastBall(`Wicket! Both chose ${pick}. Your innings: ${runs} runs.`);
        onPlayTone(220, 0.18, 'sawtooth');
        onStatusUpdate(`You are out for ${runs}. Target: ${runs + 1}.`);
        return;
      }

      const nextRuns = runs + pick;
      setRuns(nextRuns);
      setLastBall(pick === 4 || pick === 6 ? `${pick} runs — boundary!` : `${pick} run${pick === 1 ? '' : 's'}.`);
      onPlayTone(pick >= 4 ? 784 : 520, 0.12);
      onStatusUpdate(`You scored ${pick}. Innings total: ${nextRuns}.`);
      if (nextBalls >= BALLS_PER_INNINGS) {
        setTarget(nextRuns + 1);
        setLastBall(`Over complete. Your innings: ${nextRuns} runs.`);
      }
      return;
    }

    const aiRuns = isOut ? runs : runs + opponentPick;
    if (isOut) setWickets(1);
    else setRuns(aiRuns);

    const nextTarget = target ?? 1;
    const nextLastBall = isOut
      ? `Wicket! Both chose ${pick}. Amberfire is out for ${runs}.`
      : `Amberfire scored ${opponentPick}. Chase: ${aiRuns}/${nextTarget}.`;
    setLastBall(nextLastBall);
    onPlayTone(isOut ? 784 : 520, 0.12, isOut ? 'triangle' : 'sine');
    onStatusUpdate(nextLastBall);

    if (isOut || aiRuns >= nextTarget || nextBalls >= BALLS_PER_INNINGS) {
      const firstInningsScore = nextTarget - 1;
      const outcome: GameResult =
        aiRuns < firstInningsScore ? 'win' : aiRuns > firstInningsScore ? 'loss' : 'draw';
      finishMatch(outcome, aiRuns, nextTotalBalls);
    }
  };

  const reset = () => {
    setInnings('batting');
    setRuns(0);
    setTarget(null);
    setBalls(0);
    setWickets(0);
    setLastBall('');
    setResult(null);
    setTotalBalls(0);
    onThinkingChange(false);
    onMatchStatusChange('PLAYING');
    onStatusUpdate(`Cricket match ready (AI ${level}). You bat first.`);
  };

  const scoreLabel = innings === 'batting' ? 'Your innings' : 'Amberfire chase';
  const outcomeLabel =
    result === 'win' ? 'You win!' : result === 'loss' ? 'Amberfire wins' : 'Match tied';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">Cricket · Six-ball match</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            Pick 1–6 runs each ball. Matching the bowler’s number means a wicket.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New match
        </button>
      </div>

      <div className={`rounded-2xl border ${theme.border} ${theme.bgSubtle} p-5 text-center space-y-3`}>
        <div className="flex items-center justify-center gap-2">
          <Trophy className={`w-4 h-4 ${theme.accentText}`} />
          <span className={`text-xs font-semibold uppercase tracking-wide ${theme.textSecondary}`}>
            {innings === 'done' ? 'Final score' : scoreLabel}
          </span>
        </div>
        <div className="text-4xl font-display font-extrabold tabular-nums">
          {runs}<span className={`text-lg font-semibold ${theme.textSecondary}`}>/{wickets}</span>
        </div>
        <div className={`text-xs ${theme.textSecondary}`}>
          {innings === 'batting'
            ? `Ball ${Math.min(balls + 1, BALLS_PER_INNINGS)} of ${BALLS_PER_INNINGS}`
            : innings === 'bowling'
            ? `Target ${target} · Ball ${Math.min(balls + 1, BALLS_PER_INNINGS)} of ${BALLS_PER_INNINGS}`
            : outcomeLabel}
        </div>
        {lastBall && <p className="text-sm font-semibold">{lastBall}</p>}
      </div>

      {innings === 'batting' && wickets === 0 && balls < BALLS_PER_INNINGS ? (
        <div className="space-y-3">
          <p className={`text-center text-xs font-medium ${theme.textSecondary}`}>Choose your runs</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {BALL_OPTIONS.map((pick) => (
              <button
                key={pick}
                type="button"
                onClick={() => playBall(pick)}
                className={`aspect-square rounded-xl border ${theme.border} ${theme.bgSurface} text-xl font-bold hover:opacity-80 transition-opacity`}
              >
                {pick}
              </button>
            ))}
          </div>
        </div>
      ) : innings === 'batting' ? (
        <button
          type="button"
          onClick={startChase}
          className={`w-full px-4 py-2.5 rounded-xl ${theme.accentBg} text-white text-sm font-bold`}
        >
          Start chase · target {target}
        </button>
      ) : innings === 'bowling' ? (
        <div className="space-y-3">
          <p className={`text-center text-xs font-medium ${theme.textSecondary}`}>Pick a delivery to bowl</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {BALL_OPTIONS.map((pick) => (
              <button
                key={pick}
                type="button"
                onClick={() => playBall(pick)}
                className={`aspect-square rounded-xl border ${theme.border} ${theme.bgSurface} text-xl font-bold hover:opacity-80 transition-opacity`}
              >
                {pick}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={reset}
          className={`w-full px-4 py-2.5 rounded-xl ${theme.accentBg} text-white text-sm font-bold`}
        >
          Play again
        </button>
      )}
    </div>
  );
}
