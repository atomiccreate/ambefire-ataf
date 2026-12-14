import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Hand, Plus, RotateCcw } from 'lucide-react';
import { AppLanguage, GameLevel, GameResult, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

export interface Card21GameProps {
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

interface PlayingCard {
  id: string;
  suit: '♠' | '♥' | '♦' | '♣';
  rank: string;
  value: number;
}

const SUITS: Array<PlayingCard['suit']> = ['♠', '♥', '♦', '♣'];
const RANKS: Array<{ rank: string; value: number }> = [
  { rank: 'A', value: 11 },
  { rank: '2', value: 2 },
  { rank: '3', value: 3 },
  { rank: '4', value: 4 },
  { rank: '5', value: 5 },
  { rank: '6', value: 6 },
  { rank: '7', value: 7 },
  { rank: '8', value: 8 },
  { rank: '9', value: 9 },
  { rank: '10', value: 10 },
  { rank: 'J', value: 10 },
  { rank: 'Q', value: 10 },
  { rank: 'K', value: 10 },
];

function createShuffledShoe(): PlayingCard[] {
  const cards: PlayingCard[] = [];
  let seq = 1;
  for (const suit of SUITS) {
    for (const r of RANKS) {
      cards.push({ id: `c_${seq++}_${suit}_${r.rank}`, suit, rank: r.rank, value: r.value });
    }
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function scoreHand(cards: PlayingCard[]): number {
  let total = cards.reduce((acc, c) => acc + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

const MAX_ROUNDS = 5;

export function Card21Game({
  theme,
  level,
  language = 'en',
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onBanterEvent,
  onThinkingChange,
  onMatchStatusChange,
}: Card21GameProps) {
  const t = getTranslations(language);
  const dg = t.games.duel21;
  const lvlLabel = t.games.levels[level];

  const [shoe, setShoe] = useState<PlayingCard[]>([]);
  const [playerCards, setPlayerCards] = useState<PlayingCard[]>([]);
  const [aiCards, setAiCards] = useState<PlayingCard[]>([]);
  const [holeRevealed, setHoleRevealed] = useState(false);
  const [round, setRound] = useState(1);
  const [playerWins, setPlayerWins] = useState(0);
  const [aiWins, setAiWins] = useState(0);
  const [roundState, setRoundState] = useState<'PLAYER' | 'AI' | 'ROUND_OVER' | 'MATCH_OVER'>('PLAYER');
  const [movesCount, setMovesCount] = useState(0);
  const [banner, setBanner] = useState('');

  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef(0);

  const dealRound = useCallback(
    (
      currentShoe: PlayingCard[],
      nextRound: number,
      pWins: number,
      aWins: number,
      totalMoves: number
    ) => {
      const working = currentShoe.length >= 16 ? [...currentShoe] : createShuffledShoe();
      const p = [working.pop()!, working.pop()!];
      const a = [working.pop()!, working.pop()!];
      setShoe(working);
      setPlayerCards(p);
      setAiCards(a);
      setRound(nextRound);
      onThinkingChange(false);

      const pTotal = scoreHand(p);
      const aTotal = scoreHand(a);

      if (pTotal === 21 || aTotal === 21) {
        setHoleRevealed(true);
        let nextPW = pWins;
        let nextAW = aWins;
        let msg = dg.roundPush;
        if (pTotal === 21 && aTotal !== 21) {
          nextPW++;
          msg = dg.roundNaturalWin;
          onPlayTone(780, 0.16, 'triangle');
        } else if (aTotal === 21 && pTotal !== 21) {
          nextAW++;
          msg = dg.roundNaturalLoss;
          onPlayTone(260, 0.16, 'sawtooth');
        }
        setPlayerWins(nextPW);
        setAiWins(nextAW);
        setBanner(msg);
        if (nextRound >= MAX_ROUNDS) {
          setRoundState('MATCH_OVER');
          const res: GameResult = nextPW > nextAW ? 'win' : nextAW > nextPW ? 'loss' : 'draw';
          const st = res === 'win' ? 'WIN' : res === 'loss' ? 'LOSS' : 'DRAW';
          onMatchStatusChange(st);
          onMatchEnd(res, totalMoves, `21 Duel finished ${nextPW}-${nextAW}!`);
        } else {
          setRoundState('ROUND_OVER');
        }
        return;
      }

      setHoleRevealed(false);
      setRoundState('PLAYER');
      setBanner(dg.readyPrompt);
      onStatusUpdate(dg.roundStatus(nextRound, MAX_ROUNDS, lvlLabel));
    },
    [dg, lvlLabel, onMatchEnd, onMatchStatusChange, onPlayTone, onStatusUpdate, onThinkingChange]
  );

  const startNewMatch = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    sessionRef.current++;
    setPlayerWins(0);
    setAiWins(0);
    setMovesCount(0);
    onMatchStatusChange('PLAYING');
    dealRound(createShuffledShoe(), 1, 0, 0, 0);
  }, [dealRound, onMatchStatusChange]);

  useEffect(() => {
    startNewMatch();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [startNewMatch]);

  const resolveRoundEnd = useCallback(
    (finalPlayer: PlayingCard[], finalAi: PlayingCard[], totalMoves: number) => {
      const pScore = scoreHand(finalPlayer);
      const aScore = scoreHand(finalAi);

      let nextPW = playerWins;
      let nextAW = aiWins;
      let msg = dg.roundPush;

      if (pScore > 21) {
        nextAW++;
        msg = dg.roundBustLoss;
        onPlayTone(220, 0.16, 'sawtooth');
      } else if (aScore > 21) {
        nextPW++;
        msg = dg.roundAiBustWin;
        onPlayTone(740, 0.16, 'triangle');
      } else if (pScore > aScore) {
        nextPW++;
        msg = dg.roundScoreWin(pScore, aScore);
        onPlayTone(740, 0.16, 'triangle');
      } else if (aScore > pScore) {
        nextAW++;
        msg = dg.roundScoreLoss(aScore, pScore);
        onPlayTone(240, 0.16, 'sawtooth');
      } else {
        onPlayTone(440, 0.12, 'sine');
      }

      setPlayerWins(nextPW);
      setAiWins(nextAW);
      setBanner(msg);
      onThinkingChange(false);

      if (round >= MAX_ROUNDS) {
        setRoundState('MATCH_OVER');
        const res: GameResult = nextPW > nextAW ? 'win' : nextAW > nextPW ? 'loss' : 'draw';
        const st = res === 'win' ? 'WIN' : res === 'loss' ? 'LOSS' : 'DRAW';
        onMatchStatusChange(st);
        onMatchEnd(
          res,
          totalMoves,
          res === 'win'
            ? `Player won 21 Card Duel ${nextPW}-${nextAW}!`
            : res === 'loss'
            ? `Amberfire won 21 Card Duel ${nextAW}-${nextPW}!`
            : `21 Card Duel tied ${nextPW}-${nextAW}!`
        );
      } else {
        setRoundState('ROUND_OVER');
      }
    },
    [
      aiWins,
      dg,
      onMatchEnd,
      onMatchStatusChange,
      onPlayTone,
      onThinkingChange,
      playerWins,
      round,
    ]
  );

  // AI plays step-by-step when roundState === 'AI'
  useEffect(() => {
    if (roundState !== 'AI') return;
    const token = sessionRef.current;
    onThinkingChange(true);

    timerRef.current = window.setTimeout(() => {
      if (sessionRef.current !== token) return;
      const pScore = scoreHand(playerCards);
      const aScore = scoreHand(aiCards);
      const threshold =
        level === 'easy' ? 15 : level === 'medium' ? 17 : Math.max(17, Math.min(20, pScore));

      if (aScore < threshold && aScore < 21 && shoe.length > 0) {
        const nextWorking = [...shoe];
        const card = nextWorking.pop()!;
        const updatedAi = [...aiCards, card];
        setShoe(nextWorking);
        setAiCards(updatedAi);
        onPlayTone(380, 0.07, 'sine');
      } else {
        resolveRoundEnd(playerCards, aiCards, movesCount);
      }
    }, 520);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [aiCards, level, movesCount, onPlayTone, onThinkingChange, playerCards, resolveRoundEnd, roundState, shoe]);

  const handleHit = () => {
    if (roundState !== 'PLAYER' || shoe.length === 0) return;
    const nextWorking = [...shoe];
    const card = nextWorking.pop()!;
    const updatedPlayer = [...playerCards, card];
    const nextMoves = movesCount + 1;
    setShoe(nextWorking);
    setPlayerCards(updatedPlayer);
    setMovesCount(nextMoves);
    onPlayTone(540, 0.07, 'sine');
    onStatusUpdate(dg.hitLog(`${card.rank}${card.suit}`));

    const total = scoreHand(updatedPlayer);
    if (total > 21) {
      setHoleRevealed(true);
      onBanterEvent(`Player busted at ${total} in 21 Duel!`, '');
      resolveRoundEnd(updatedPlayer, aiCards, nextMoves);
    } else if (total === 21) {
      setHoleRevealed(true);
      setBanner(dg.aiDrawing);
      setRoundState('AI');
    }
  };

  const handleStand = () => {
    if (roundState !== 'PLAYER') return;
    const nextMoves = movesCount + 1;
    setMovesCount(nextMoves);
    setHoleRevealed(true);
    setBanner(dg.aiDrawing);
    onStatusUpdate(dg.standLog(scoreHand(playerCards)));
    setRoundState('AI');
  };

  const pScore = scoreHand(playerCards);
  const aScoreDisplay = holeRevealed ? scoreHand(aiCards) : aiCards[0]?.value || 0;

  const renderCard = (card: PlayingCard, hidden = false) => {
    if (hidden) {
      return (
        <div
          key={card.id}
          className="w-16 h-24 rounded-xl border border-amber-400/50 bg-gradient-to-br from-slate-900 to-zinc-800 flex items-center justify-center shadow"
        >
          <span className="text-xs font-black text-amber-400">21</span>
        </div>
      );
    }
    const isRed = card.suit === '♥' || card.suit === '♦';
    return (
      <div
        key={card.id}
        className="w-16 h-24 rounded-xl border border-slate-300 bg-white text-slate-900 p-1.5 flex flex-col justify-between shadow-md"
      >
        <span className={`text-xs font-bold leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
          {card.rank}
        </span>
        <span className={`text-2xl self-center leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
          {card.suit}
        </span>
        <span className={`text-xs font-bold leading-none self-end rotate-180 ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
          {card.rank}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{dg.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {dg.scoreLine(round, MAX_ROUNDS, playerWins, aiWins, lvlLabel)}
          </p>
        </div>
        <button
          type="button"
          onClick={startNewMatch}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {dg.newMatch}
        </button>
      </div>

      {/* Table Felt */}
      <div className={`rounded-xl border ${theme.border} bg-[#0F2B24] text-white p-5 space-y-6`}>
        {/* Amberfire Hand */}
        <div className="space-y-2 text-center">
          <div className="text-xs font-semibold text-emerald-200 tabular-nums">
            {dg.aiTotalLabel(aScoreDisplay, holeRevealed)}
          </div>
          <div className="flex items-center justify-center flex-wrap gap-2.5 min-h-[96px]">
            {aiCards.map((c, idx) => renderCard(c, !holeRevealed && idx === 1))}
          </div>
        </div>

        {/* Center Status & Controls */}
        <div className="rounded-xl border border-white/15 bg-black/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-amber-100">{banner}</span>
          <div className="flex items-center gap-2">
            {roundState === 'PLAYER' && (
              <>
                <button
                  type="button"
                  onClick={handleHit}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {dg.hitBtn}
                </button>
                <button
                  type="button"
                  onClick={handleStand}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Hand className="w-3.5 h-3.5" />
                  {dg.standBtn}
                </button>
              </>
            )}
            {roundState === 'ROUND_OVER' && (
              <button
                type="button"
                onClick={() => dealRound(shoe, round + 1, playerWins, aiWins, movesCount)}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
              >
                {dg.nextRoundBtn}
              </button>
            )}
          </div>
        </div>

        {/* Player Hand */}
        <div className="space-y-2 text-center">
          <div className="text-xs font-semibold text-emerald-200 tabular-nums">
            {dg.yourTotalLabel(pScore)}
          </div>
          <div className="flex items-center justify-center flex-wrap gap-2.5 min-h-[96px]">
            {playerCards.map((c) => renderCard(c, false))}
          </div>
        </div>
      </div>

      {roundState === 'MATCH_OVER' && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-3`}>
          <span className="text-sm font-bold">
            {playerWins > aiWins
              ? dg.matchWinBanner(playerWins, aiWins)
              : aiWins > playerWins
              ? dg.matchLossBanner(aiWins, playerWins)
              : dg.matchDrawBanner(playerWins)}
          </span>
          <button
            type="button"
            onClick={startNewMatch}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
          >
            {dg.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}
