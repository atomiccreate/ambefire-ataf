import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, RotateCcw, Sparkles } from 'lucide-react';
import { GameResult } from '../types';
import { getTranslations } from '../i18n';
import { StrategyGameProps } from './CheckersReversiGames';

type Suit = '♠' | '♥' | '♦' | '♣';
type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

interface BjCard {
  id: string;
  suit: Suit;
  rank: Rank;
}

interface PlayerHand {
  cards: BjCard[];
  bet: number;
  status: 'active' | 'stood' | 'busted' | 'blackjack';
  doubled: boolean;
  fromSplit: boolean;
  outcome?: 'win' | 'loss' | 'push' | 'blackjack';
  payout?: number;
}

type BjPhase = 'BETTING' | 'PLAYER_TURN' | 'DEALER_TURN' | 'ROUND_OVER';

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const DECK_COUNT = 4;
const TOTAL_SHOE_CARDS = 52 * DECK_COUNT;
const STARTING_CHIPS = 1000;

function createMultiDeckShoe(): BjCard[] {
  const shoe: BjCard[] = [];
  let seq = 0;
  for (let d = 0; d < DECK_COUNT; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ id: `bj_${seq++}_${d}_${suit}${rank}`, suit, rank });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

function getCardValue(rank: Rank): number {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J') return 10;
  return Number(rank);
}

function evaluateBjHand(cards: BjCard[]): { total: number; soft: boolean; isNatural: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aces++;
      total += 11;
    } else {
      total += getCardValue(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return {
    total,
    soft: aces > 0,
    isNatural: cards.length === 2 && total === 21,
  };
}

function getBasicStrategyAdvice(
  hand: PlayerHand,
  dealerUp: BjCard | undefined,
  canDouble: boolean,
  canSplit: boolean
): 'HIT' | 'STAND' | 'DOUBLE' | 'SPLIT' {
  if (!dealerUp || hand.cards.length === 0) return 'HIT';
  const upVal = getCardValue(dealerUp.rank); // Ace = 11

  if (canSplit && !hand.fromSplit && hand.cards.length === 2) {
    const pairVal = getCardValue(hand.cards[0].rank);
    if (pairVal === 11 || pairVal === 8) return 'SPLIT';
    if (pairVal === 9 && ![7, 10, 11].includes(upVal)) return 'SPLIT';
    if ((pairVal === 2 || pairVal === 3 || pairVal === 7) && upVal <= 7) return 'SPLIT';
    if (pairVal === 6 && upVal <= 6) return 'SPLIT';
    if (pairVal === 4 && (upVal === 5 || upVal === 6)) return 'SPLIT';
  }

  const { total, soft } = evaluateBjHand(hand.cards);
  if (soft) {
    if (total >= 19) return 'STAND';
    if (total === 18) {
      if (canDouble && upVal >= 3 && upVal <= 6) return 'DOUBLE';
      if (upVal >= 9) return 'HIT';
      return 'STAND';
    }
    if (canDouble && ((total === 17 && upVal >= 3 && upVal <= 6) || ((total === 15 || total === 16) && upVal >= 4 && upVal <= 6) || ((total === 13 || total === 14) && upVal >= 5 && upVal <= 6))) {
      return 'DOUBLE';
    }
    return 'HIT';
  }

  if (total >= 17) return 'STAND';
  if (total >= 13 && upVal <= 6) return 'STAND';
  if (total === 12 && upVal >= 4 && upVal <= 6) return 'STAND';
  if (canDouble && total === 11) return 'DOUBLE';
  if (canDouble && total === 10 && upVal <= 9) return 'DOUBLE';
  if (canDouble && total === 9 && upVal >= 3 && upVal <= 6) return 'DOUBLE';
  return 'HIT';
}

function PlayingCardView({ card, hidden = false }: { card: BjCard; hidden?: boolean }) {
  if (hidden) {
    return (
      <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl border-2 border-amber-400/75 bg-gradient-to-br from-slate-800 via-slate-900 to-amber-950 shadow-lg flex items-center justify-center select-none">
        <div className="w-10 h-16 rounded-lg border border-amber-400/35 flex items-center justify-center text-amber-300 font-display font-black text-sm">
          AF
        </div>
      </div>
    );
  }
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <div
      className={`w-16 h-24 sm:w-20 sm:h-28 rounded-xl border-2 border-slate-200 bg-white shadow-lg p-1.5 sm:p-2 flex flex-col justify-between select-none transition-transform duration-150 ${
        isRed ? 'text-red-600' : 'text-slate-900'
      }`}
    >
      <div className="flex items-center justify-between text-xs font-bold leading-none">
        <span>{card.rank}</span>
        <span>{card.suit}</span>
      </div>
      <div className="text-center text-2xl sm:text-3xl font-extrabold leading-none">{card.suit}</div>
      <div className="flex items-center justify-between text-xs font-bold leading-none rotate-180">
        <span>{card.rank}</span>
        <span>{card.suit}</span>
      </div>
    </div>
  );
}

export function BlackjackGame({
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
  const bt = t.games.blackjack;
  const lvlLabel = t.games.levels[level];

  const [shoe, setShoe] = useState<BjCard[]>(createMultiDeckShoe);
  const [chips, setChips] = useState(STARTING_CHIPS);
  const [betAmount, setBetAmount] = useState(25);
  const [phase, setPhase] = useState<BjPhase>('BETTING');
  const [playerHands, setPlayerHands] = useState<PlayerHand[]>([]);
  const [activeHandIdx, setActiveHandIdx] = useState(0);
  const [dealerHand, setDealerHand] = useState<BjCard[]>([]);
  const [roundHeadline, setRoundHeadline] = useState('');
  const [coachHint, setCoachHint] = useState<'HIT' | 'STAND' | 'DOUBLE' | 'SPLIT' | null>(null);
  const [handsPlayed, setHandsPlayed] = useState(0);
  const [shoeNote, setShoeNote] = useState(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    onThinkingChange(phase === 'DEALER_TURN');
  }, [phase, onThinkingChange]);

  useEffect(() => {
    if (phase !== 'ROUND_OVER') {
      onMatchStatusChange('PLAYING');
      return;
    }
    const net = playerHands.reduce((acc, h) => acc + ((h.payout ?? 0) - h.bet), 0);
    onMatchStatusChange(net > 0 ? 'WIN' : net < 0 ? 'LOSS' : 'DRAW');
  }, [phase, playerHands, onMatchStatusChange]);

  const drawFromShoe = (currentShoe: BjCard[], count: number): { drawn: BjCard[]; nextShoe: BjCard[]; reshuffled: boolean } => {
    let pool = [...currentShoe];
    let reshuffled = false;
    if (pool.length < Math.max(count + 8, Math.floor(TOTAL_SHOE_CARDS * 0.25))) {
      pool = createMultiDeckShoe();
      reshuffled = true;
    }
    const drawn = pool.slice(0, count);
    return { drawn, nextShoe: pool.slice(count), reshuffled };
  };

  const resolveRound = (finalHands: PlayerHand[], finalDealer: BjCard[], currentChips: number, totalMoves: number) => {
    const dealerEval = evaluateBjHand(finalDealer);
    let totalReturn = 0;
    let totalWagered = 0;

    const settledHands: PlayerHand[] = finalHands.map((hand) => {
      totalWagered += hand.bet;
      const pEval = evaluateBjHand(hand.cards);
      const naturalBj = pEval.isNatural && !hand.fromSplit;

      if (hand.status === 'busted' || pEval.total > 21) {
        return { ...hand, outcome: 'loss', payout: 0 };
      }
      if (naturalBj && dealerEval.isNatural) {
        totalReturn += hand.bet;
        return { ...hand, outcome: 'push', payout: hand.bet };
      }
      if (naturalBj) {
        const pay = Math.floor(hand.bet * 2.5);
        totalReturn += pay;
        return { ...hand, outcome: 'blackjack', payout: pay };
      }
      if (dealerEval.isNatural) {
        return { ...hand, outcome: 'loss', payout: 0 };
      }
      if (dealerEval.total > 21 || pEval.total > dealerEval.total) {
        const pay = hand.bet * 2;
        totalReturn += pay;
        return { ...hand, outcome: 'win', payout: pay };
      }
      if (pEval.total === dealerEval.total) {
        totalReturn += hand.bet;
        return { ...hand, outcome: 'push', payout: hand.bet };
      }
      return { ...hand, outcome: 'loss', payout: 0 };
    });

    const net = totalReturn - totalWagered;
    setPlayerHands(settledHands);
    setDealerHand(finalDealer);
    setChips(currentChips + totalReturn);
    setPhase('ROUND_OVER');
    setCoachHint(null);

    const anyNatural = settledHands.some((h) => h.outcome === 'blackjack');
    const summaryHeadline = anyNatural && net > 0
      ? bt.naturalWin(net)
      : net > 0
      ? bt.roundWin(net)
      : net < 0
      ? bt.roundLoss(Math.abs(net))
      : bt.roundPush;
    setRoundHeadline(summaryHeadline);
    onStatusUpdate(summaryHeadline);

    const res: GameResult = net > 0 ? 'win' : net < 0 ? 'loss' : 'draw';
    onPlayTone(res === 'win' ? 840 : res === 'loss' ? 210 : 480, 0.2, res === 'win' ? 'triangle' : 'sine');
    onMatchEnd(
      res,
      totalMoves,
      anyNatural ? 'Natural Blackjack 3:2!' : `Blackjack hand settled (${res})`,
      `${summaryHeadline} · Dealer ${dealerEval.total}`
    );
  };

  const runDealerTurn = (handsAfterPlayer: PlayerHand[], startingDealer: BjCard[], currentShoe: BjCard[], currentChips: number, movesSoFar: number) => {
    const allBusted = handsAfterPlayer.every((h) => h.status === 'busted' || evaluateBjHand(h.cards).total > 21);
    if (allBusted) {
      resolveRound(handsAfterPlayer, startingDealer, currentChips, movesSoFar);
      return;
    }

    setPhase('DEALER_TURN');
    onStatusUpdate(bt.dealerPlaying);

    let dCards = [...startingDealer];
    let nextShoe = [...currentShoe];
    const hitSoft17 = level !== 'easy';

    const step = () => {
      const ev = evaluateBjHand(dCards);
      const shouldHit = ev.total < 17 || (hitSoft17 && ev.total === 17 && ev.soft);
      if (!shouldHit) {
        setShoe(nextShoe);
        resolveRound(handsAfterPlayer, dCards, currentChips, movesSoFar);
        return;
      }
      const { drawn, nextShoe: updatedShoe, reshuffled } = drawFromShoe(nextShoe, 1);
      if (reshuffled) setShoeNote(true);
      nextShoe = updatedShoe;
      dCards = [...dCards, drawn[0]];
      setDealerHand(dCards);
      onPlayTone(330, 0.06, 'sine');
      timerRef.current = window.setTimeout(step, 520);
    };

    timerRef.current = window.setTimeout(step, 540);
  };

  const handleDeal = () => {
    if (phase !== 'BETTING' && phase !== 'ROUND_OVER') return;
    if (timerRef.current) window.clearTimeout(timerRef.current);

    let workingChips = chips;
    if (workingChips < 10) {
      workingChips = STARTING_CHIPS;
    }
    const wager = Math.min(betAmount, workingChips);
    const afterBetChips = workingChips - wager;

    const { drawn, nextShoe, reshuffled } = drawFromShoe(shoe, 4);
    setShoeNote(reshuffled);
    const pCards = [drawn[0], drawn[2]];
    const dCards = [drawn[1], drawn[3]];

    const pEval = evaluateBjHand(pCards);
    const dEval = evaluateBjHand(dCards);

    const initialHand: PlayerHand = {
      cards: pCards,
      bet: wager,
      status: pEval.isNatural ? 'blackjack' : 'active',
      doubled: false,
      fromSplit: false,
    };

    setShoe(nextShoe);
    setChips(afterBetChips);
    setPlayerHands([initialHand]);
    setActiveHandIdx(0);
    setDealerHand(dCards);
    setCoachHint(null);
    setRoundHeadline('');
    const nextMoves = handsPlayed + 1;
    setHandsPlayed(nextMoves);
    onPlayTone(540, 0.07, 'triangle');

    if (pEval.isNatural || dEval.isNatural) {
      resolveRound([initialHand], dCards, afterBetChips, nextMoves);
      if (pEval.isNatural) onBanterEvent('Player dealt a Natural Blackjack!');
      return;
    }

    setPhase('PLAYER_TURN');
    onStatusUpdate(bt.readyTurn(lvlLabel));
  };

  const advanceOrFinishPlayer = (updatedHands: PlayerHand[], currentShoe: BjCard[], currentChips: number, moves: number) => {
    const nextActiveIdx = updatedHands.findIndex((h, idx) => idx > activeHandIdx && h.status === 'active');
    if (nextActiveIdx !== -1) {
      setPlayerHands(updatedHands);
      setActiveHandIdx(nextActiveIdx);
      setCoachHint(null);
      return;
    }
    setPlayerHands(updatedHands);
    runDealerTurn(updatedHands, dealerHand, currentShoe, currentChips, moves);
  };

  const handleHit = () => {
    if (phase !== 'PLAYER_TURN') return;
    const { drawn, nextShoe, reshuffled } = drawFromShoe(shoe, 1);
    if (reshuffled) setShoeNote(true);

    const card = drawn[0];
    const nextMoves = handsPlayed + 1;
    setHandsPlayed(nextMoves);
    setShoe(nextShoe);
    setCoachHint(null);
    onPlayTone(560, 0.06, 'triangle');

    const updated = playerHands.map((h, idx) => {
      if (idx !== activeHandIdx) return h;
      const cards = [...h.cards, card];
      const { total } = evaluateBjHand(cards);
      return {
        ...h,
        cards,
        status: total > 21 ? ('busted' as const) : total === 21 ? ('stood' as const) : ('active' as const),
      };
    });

    const cur = updated[activeHandIdx];
    if (cur.status === 'active') {
      setPlayerHands(updated);
    } else {
      advanceOrFinishPlayer(updated, nextShoe, chips, nextMoves);
    }
  };

  const handleStand = () => {
    if (phase !== 'PLAYER_TURN') return;
    setCoachHint(null);
    onPlayTone(420, 0.05, 'sine');
    const updated = playerHands.map((h, idx) =>
      idx === activeHandIdx ? { ...h, status: 'stood' as const } : h
    );
    advanceOrFinishPlayer(updated, shoe, chips, handsPlayed);
  };

  const activeHand = playerHands[activeHandIdx];
  const canDouble =
    phase === 'PLAYER_TURN' &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    chips >= activeHand.bet;
  const canSplit =
    phase === 'PLAYER_TURN' &&
    playerHands.length === 1 &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    getCardValue(activeHand.cards[0].rank) === getCardValue(activeHand.cards[1].rank) &&
    chips >= activeHand.bet;

  const handleDoubleDown = () => {
    if (!canDouble || !activeHand) return;
    const { drawn, nextShoe, reshuffled } = drawFromShoe(shoe, 1);
    if (reshuffled) setShoeNote(true);
    const nextChips = chips - activeHand.bet;
    const nextMoves = handsPlayed + 1;
    setChips(nextChips);
    setShoe(nextShoe);
    setHandsPlayed(nextMoves);
    setCoachHint(null);
    onPlayTone(660, 0.08, 'triangle');

    const updated = playerHands.map((h, idx) => {
      if (idx !== activeHandIdx) return h;
      const cards = [...h.cards, drawn[0]];
      const { total } = evaluateBjHand(cards);
      return {
        ...h,
        cards,
        bet: h.bet * 2,
        doubled: true,
        status: total > 21 ? ('busted' as const) : ('stood' as const),
      };
    });

    advanceOrFinishPlayer(updated, nextShoe, nextChips, nextMoves);
  };

  const handleSplit = () => {
    if (!canSplit || !activeHand) return;
    const { drawn, nextShoe, reshuffled } = drawFromShoe(shoe, 2);
    if (reshuffled) setShoeNote(true);
    const nextChips = chips - activeHand.bet;
    const nextMoves = handsPlayed + 1;
    setChips(nextChips);
    setShoe(nextShoe);
    setHandsPlayed(nextMoves);
    setCoachHint(null);
    onPlayTone(620, 0.08, 'triangle');

    const handA: PlayerHand = {
      cards: [activeHand.cards[0], drawn[0]],
      bet: activeHand.bet,
      status: 'active',
      doubled: false,
      fromSplit: true,
    };
    const handB: PlayerHand = {
      cards: [activeHand.cards[1], drawn[1]],
      bet: activeHand.bet,
      status: 'active',
      doubled: false,
      fromSplit: true,
    };

    setPlayerHands([handA, handB]);
    setActiveHandIdx(0);
    onBanterEvent('Player split pairs in Blackjack!');
  };

  const handleCoachHint = () => {
    if (!activeHand || phase !== 'PLAYER_TURN') return;
    const advice = getBasicStrategyAdvice(activeHand, dealerHand[0], canDouble, canSplit);
    setCoachHint(advice);
  };

  const handleResetBankroll = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setShoe(createMultiDeckShoe());
    setChips(STARTING_CHIPS);
    setBetAmount(25);
    setPhase('BETTING');
    setPlayerHands([]);
    setDealerHand([]);
    setRoundHeadline('');
    setCoachHint(null);
    setShoeNote(false);
    onStatusUpdate(bt.readyTurn(lvlLabel));
  };

  const dealerRevealed = phase === 'DEALER_TURN' || phase === 'ROUND_OVER';
  const dealerVisibleCards = dealerRevealed ? dealerHand : dealerHand.slice(0, 1);
  const dealerEval = useMemo(() => evaluateBjHand(dealerVisibleCards), [dealerVisibleCards]);
  const shoePercent = Math.round((shoe.length / TOTAL_SHOE_CARDS) * 100);

  return (
    <div className="space-y-5">
      {/* Header + Bankroll */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{bt.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {bt.sub(lvlLabel)} · {bt.shoeLabel(shoePercent)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs font-mono font-bold tabular-nums`}>
            {bt.bankrollLabel}: {chips.toLocaleString()} {bt.pts}
          </div>
          <button
            type="button"
            onClick={handleResetBankroll}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {bt.resetTable}
          </button>
        </div>
      </div>

      {/* Felt Casino Table */}
      <div className="rounded-xl bg-[#0F5132] border border-emerald-700/75 p-5 sm:p-6 text-white space-y-6 shadow-xl">
        {/* Dealer Zone */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-100">
            <span>
              {dealerHand.length > 0
                ? bt.dealerLabel(dealerEval.total, dealerRevealed)
                : bt.dealerIdle}
            </span>
            <span className="text-[11px] font-mono text-emerald-200/85">
              {level === 'easy' ? bt.standAll17 : bt.hitSoft17}
            </span>
          </div>

          <div className="min-h-[112px] flex flex-wrap items-center gap-2.5">
            {dealerHand.length === 0 ? (
              <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl border-2 border-dashed border-emerald-400/40 flex items-center justify-center text-xs text-emerald-200/60">
                {bt.shoeTag}
              </div>
            ) : (
              dealerHand.map((card, idx) => (
                <PlayingCardView
                  key={card.id}
                  card={card}
                  hidden={!dealerRevealed && idx === 1}
                />
              ))
            )}
          </div>
        </div>

        {/* Center Status / Result Strip */}
        <div className="py-2 border-y border-emerald-400/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-amber-200">
            {roundHeadline ||
              (phase === 'BETTING'
                ? bt.placeBetPrompt
                : phase === 'DEALER_TURN'
                ? bt.dealerPlaying
                : bt.chooseAction)}
          </span>
          {shoeNote && (
            <span className="text-[11px] text-emerald-200">{bt.reshuffledNotice}</span>
          )}
        </div>

        {/* Player Hand(s) Zone */}
        <div className={`grid gap-4 ${playerHands.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
          {playerHands.length === 0 ? (
            <div className="min-h-[112px] flex items-center gap-3">
              <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl border-2 border-dashed border-emerald-400/40 flex items-center justify-center text-xs text-emerald-200/60">
                {bt.yourSeat}
              </div>
              <p className="text-xs text-emerald-100/80 max-w-sm">{bt.tableRules}</p>
            </div>
          ) : (
            playerHands.map((hand, idx) => {
              const ev = evaluateBjHand(hand.cards);
              const isActive = phase === 'PLAYER_TURN' && idx === activeHandIdx;
              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                    isActive
                      ? 'border-amber-300 bg-black/25'
                      : 'border-emerald-400/25 bg-black/15'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold">
                      {playerHands.length > 1 ? `${bt.handLabel(idx + 1)} · ` : ''}
                      {bt.playerTotal(ev.total, ev.soft)}
                    </span>
                    <span className="font-mono text-amber-200 tabular-nums">
                      {bt.betTag}: {hand.bet}
                      {hand.doubled ? ' (2×)' : ''}
                      {hand.outcome ? ` · ${bt.outcomes[hand.outcome]}` : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {hand.cards.map((c) => (
                      <PlayingCardView key={c.id} card={c} />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Coach Hint Strip */}
      {coachHint && phase === 'PLAYER_TURN' && (
        <div className={`px-4 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs flex items-center gap-2`}>
          <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
          <span>
            <strong>{bt.coachLabel}:</strong> {bt.coachAdvice(coachHint)}
          </span>
        </div>
      )}

      {/* Action / Bet Controls */}
      {(phase === 'BETTING' || phase === 'ROUND_OVER') && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-xs font-semibold ${theme.textSecondary}`}>{bt.stakeLabel}</span>
            {[10, 25, 50, 100].map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={chips > 0 && chips < amt}
                onClick={() => setBetAmount(amt)}
                className={`px-3 py-1.5 text-xs font-mono font-bold rounded-lg border transition-colors disabled:opacity-40 ${
                  betAmount === amt
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`
                }`}
              >
                {amt}
              </button>
            ))}
            {chips >= 10 && (
              <button
                type="button"
                onClick={() => setBetAmount(chips)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  betAmount === chips
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`
                }`}
              >
                {bt.allIn}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleDeal}
            className={`px-5 py-2.5 text-xs font-bold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {chips < 10 ? bt.refillAndDeal : phase === 'ROUND_OVER' ? bt.dealAgain : bt.dealBtn}
          </button>
        </div>
      )}

      {phase === 'PLAYER_TURN' && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleHit}
              className={`px-4 py-2.5 text-xs font-bold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white`}
            >
              {bt.hitBtn}
            </button>
            <button
              type="button"
              onClick={handleStand}
              className={`px-4 py-2.5 text-xs font-bold rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
            >
              {bt.standBtn}
            </button>
            <button
              type="button"
              disabled={!canDouble}
              onClick={handleDoubleDown}
              className={`px-4 py-2.5 text-xs font-bold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-40`}
            >
              {bt.doubleBtn}
            </button>
            <button
              type="button"
              disabled={!canSplit}
              onClick={handleSplit}
              className={`px-4 py-2.5 text-xs font-bold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-40`}
            >
              {bt.splitBtn}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCoachHint}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            {bt.coachBtn}
          </button>
        </div>
      )}
    </div>
  );
}
