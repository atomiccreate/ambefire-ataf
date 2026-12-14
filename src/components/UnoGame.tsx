import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ban, Flame, PlusCircle, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { AppLanguage, GameLevel, GameResult, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

export interface UnoGameProps {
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

type UnoColor = 'red' | 'amber' | 'green' | 'blue';
type UnoCardColor = UnoColor | 'wild';
type UnoValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoValue;
}

const UNO_COLORS: UnoColor[] = ['red', 'amber', 'green', 'blue'];

const COLOR_STYLES: Record<
  UnoCardColor,
  { bg: string; border: string; badge: string; label: string }
> = {
  red: {
    bg: 'bg-gradient-to-br from-rose-600 to-red-700',
    border: 'border-rose-300/70',
    badge: 'bg-red-600 text-white',
    label: 'Red',
  },
  amber: {
    bg: 'bg-gradient-to-br from-amber-500 to-orange-600',
    border: 'border-amber-200/80',
    badge: 'bg-amber-500 text-slate-950',
    label: 'Yellow',
  },
  green: {
    bg: 'bg-gradient-to-br from-emerald-600 to-green-700',
    border: 'border-emerald-300/70',
    badge: 'bg-emerald-600 text-white',
    label: 'Green',
  },
  blue: {
    bg: 'bg-gradient-to-br from-blue-600 to-indigo-700',
    border: 'border-blue-300/70',
    badge: 'bg-blue-600 text-white',
    label: 'Blue',
  },
  wild: {
    bg: 'bg-gradient-to-br from-slate-800 via-zinc-900 to-slate-950',
    border: 'border-amber-400/75',
    badge: 'bg-slate-800 text-white',
    label: 'Wild',
  },
};

function shuffleCards<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 1;
  const push = (color: UnoCardColor, value: UnoValue) => {
    deck.push({ id: `u_${seq++}_${color}_${value}`, color, value });
  };

  for (const c of UNO_COLORS) {
    push(c, '0');
    const numbers: UnoValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    for (const n of numbers) {
      push(c, n);
      push(c, n);
    }
    const actions: UnoValue[] = ['skip', 'reverse', 'draw2'];
    for (const a of actions) {
      push(c, a);
      push(c, a);
    }
  }
  for (let i = 0; i < 4; i++) {
    push('wild', 'wild');
    push('wild', 'wild4');
  }
  return shuffleCards(deck);
}

function canPlayUnoCard(card: UnoCard, topCard: UnoCard, activeColor: UnoColor): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

function drawFromDeck(
  deck: UnoCard[],
  discardPile: UnoCard[],
  count: number
): { drawn: UnoCard[]; nextDeck: UnoCard[]; nextDiscard: UnoCard[] } {
  let workingDeck = [...deck];
  let workingDiscard = [...discardPile];
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (workingDeck.length === 0) {
      if (workingDiscard.length <= 1) break;
      const top = workingDiscard[workingDiscard.length - 1];
      const recycled = shuffleCards(workingDiscard.slice(0, -1));
      workingDeck = recycled;
      workingDiscard = [top];
    }
    const card = workingDeck.pop();
    if (card) drawn.push(card);
  }

  return { drawn, nextDeck: workingDeck, nextDiscard: workingDiscard };
}

function formatCardSymbol(value: UnoValue): string {
  if (value === 'skip') return 'SKIP';
  if (value === 'reverse') return 'REV';
  if (value === 'draw2') return '+2';
  if (value === 'wild') return 'WILD';
  if (value === 'wild4') return '+4';
  return value;
}

function renderCardCenter(card: UnoCard) {
  if (card.value === 'skip') return <Ban className="w-6 h-6" />;
  if (card.value === 'reverse') return <RefreshCw className="w-6 h-6" />;
  if (card.value === 'draw2') return <span className="text-xl font-black">+2</span>;
  if (card.value === 'wild') return <Sparkles className="w-6 h-6 text-amber-300" />;
  if (card.value === 'wild4') return <span className="text-xl font-black text-amber-300">+4</span>;
  return <span className="text-2xl font-black font-display tabular-nums">{card.value}</span>;
}

function pickAiDominantColor(hand: UnoCard[]): UnoColor {
  const counts: Record<UnoColor, number> = { red: 0, amber: 0, green: 0, blue: 0 };
  for (const c of hand) {
    if (c.color !== 'wild') counts[c.color]++;
  }
  let best: UnoColor = UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)];
  let bestScore = -1;
  for (const c of UNO_COLORS) {
    if (counts[c] > bestScore) {
      bestScore = counts[c];
      best = c;
    }
  }
  return best;
}

function pickAiCard(
  hand: UnoCard[],
  topCard: UnoCard,
  activeColor: UnoColor,
  playerCount: number,
  level: GameLevel
): { card: UnoCard; chosenColor: UnoColor } | null {
  const legal = hand.filter((c) => canPlayUnoCard(c, topCard, activeColor));
  if (legal.length === 0) return null;

  if (level === 'easy') {
    const card = legal[Math.floor(Math.random() * legal.length)];
    const chosenColor =
      card.color === 'wild'
        ? UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)]
        : card.color;
    return { card, chosenColor };
  }

  const remainingWithout = (card: UnoCard) => hand.filter((h) => h.id !== card.id);

  if (level === 'medium') {
    const sorted = [...legal].sort((a, b) => {
      const aScore =
        a.color === 'wild'
          ? -10
          : a.value === 'draw2' || a.value === 'skip' || a.value === 'reverse'
          ? playerCount <= 4
            ? 25
            : 10
          : 15;
      const bScore =
        b.color === 'wild'
          ? -10
          : b.value === 'draw2' || b.value === 'skip' || b.value === 'reverse'
          ? playerCount <= 4
            ? 25
            : 10
          : 15;
      return bScore - aScore;
    });
    const card = sorted[0];
    const chosenColor =
      card.color === 'wild' ? pickAiDominantColor(remainingWithout(card)) : card.color;
    return { card, chosenColor };
  }

  // Hard level: tactical color control & attack when player is low
  const colorCounts: Record<UnoColor, number> = { red: 0, amber: 0, green: 0, blue: 0 };
  for (const c of hand) {
    if (c.color !== 'wild') colorCounts[c.color]++;
  }

  const scoreCard = (card: UnoCard): number => {
    let s = 0;
    if (card.color === 'wild') {
      if (card.value === 'wild4') {
        s += playerCount <= 3 ? 65 : -25;
      } else {
        s += -15;
      }
    } else {
      s += colorCounts[card.color] * 5;
      if (card.value === 'draw2') s += playerCount <= 4 ? 55 : 22;
      if (card.value === 'skip' || card.value === 'reverse') s += playerCount <= 4 ? 42 : 18;
      if (/^\d$/.test(card.value)) s += Number(card.value);
    }
    return s;
  };

  const best = [...legal].sort((a, b) => scoreCard(b) - scoreCard(a))[0];
  const chosenColor =
    best.color === 'wild' ? pickAiDominantColor(remainingWithout(best)) : best.color;
  return { card: best, chosenColor };
}

export function UnoGame({
  theme,
  level,
  language = 'en',
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onBanterEvent,
  onThinkingChange,
  onMatchStatusChange,
}: UnoGameProps) {
  const t = getTranslations(language);
  const ug = t.games.uno;
  const lvlLabel = t.games.levels[level];

  const [deck, setDeck] = useState<UnoCard[]>([]);
  const [discardPile, setDiscardPile] = useState<UnoCard[]>([]);
  const [activeColor, setActiveColor] = useState<UnoColor>('red');
  const [playerHand, setPlayerHand] = useState<UnoCard[]>([]);
  const [aiHand, setAiHand] = useState<UnoCard[]>([]);
  const [turn, setTurn] = useState<'P' | 'AI'>('P');
  const [status, setStatus] = useState<'PLAYING' | 'WIN' | 'LOSS'>('PLAYING');
  const [movesCount, setMovesCount] = useState(0);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [drawnCardId, setDrawnCardId] = useState<string | null>(null);
  const [playerCalledUno, setPlayerCalledUno] = useState(false);
  const [aiForgotUno, setAiForgotUno] = useState(false);
  const [actionBanner, setActionBanner] = useState('');

  const timerRef = useRef<number | null>(null);
  const aiLoopTurnRef = useRef(0);

  const colorLabels = useMemo(
    () => ({
      red: ug.colors.red,
      amber: ug.colors.amber,
      green: ug.colors.green,
      blue: ug.colors.blue,
    }),
    [ug.colors]
  );

  const initMatch = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    aiLoopTurnRef.current++;
    const fullDeck = createUnoDeck();
    const pHand = fullDeck.slice(0, 7);
    const aHand = fullDeck.slice(7, 14);
    let rest = fullDeck.slice(14);
    let firstDiscardIdx = rest.findIndex(
      (c) => c.color !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.value)
    );
    if (firstDiscardIdx === -1) firstDiscardIdx = 0;
    const starter = rest[firstDiscardIdx];
    rest = [...rest.slice(0, firstDiscardIdx), ...rest.slice(firstDiscardIdx + 1)];

    setDeck(rest);
    setDiscardPile([starter]);
    setActiveColor(starter.color === 'wild' ? 'red' : starter.color);
    setPlayerHand(pHand);
    setAiHand(aHand);
    setTurn('P');
    setStatus('PLAYING');
    setMovesCount(0);
    setPendingWildCard(null);
    setDrawnCardId(null);
    setPlayerCalledUno(false);
    setAiForgotUno(false);
    setActionBanner(ug.startBanner(lvlLabel));
    onThinkingChange(false);
    onMatchStatusChange('PLAYING');
    onStatusUpdate(ug.readyStatus(lvlLabel));
  }, [lvlLabel, onMatchStatusChange, onStatusUpdate, onThinkingChange, ug]);

  useEffect(() => {
    initMatch();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [initMatch]);

  const topCard = discardPile[discardPile.length - 1];

  const finishMatch = useCallback(
    (winner: 'P' | 'AI', finalMoves: number) => {
      const res: GameResult = winner === 'P' ? 'win' : 'loss';
      const st = winner === 'P' ? 'WIN' : 'LOSS';
      setStatus(st);
      onThinkingChange(false);
      onMatchStatusChange(st);
      if (winner === 'P') {
        onPlayTone(840, 0.22, 'triangle');
        setActionBanner(ug.winBanner);
        onMatchEnd(
          res,
          finalMoves,
          'Player won UNO!',
          `UNO finished in ${finalMoves} plays.`
        );
      } else {
        onPlayTone(200, 0.25, 'sawtooth');
        setActionBanner(ug.lossBanner);
        onMatchEnd(
          res,
          finalMoves,
          'Amberfire won UNO!',
          `Amberfire emptied its hand in ${finalMoves} plays.`
        );
      }
    },
    [onMatchEnd, onMatchStatusChange, onPlayTone, onThinkingChange, ug.lossBanner, ug.winBanner]
  );

  // Trigger AI turn automatically whenever turn === 'AI' and PLAYING
  useEffect(() => {
    if (status !== 'PLAYING' || turn !== 'AI' || !topCard) return;

    const sessionToken = aiLoopTurnRef.current;
    onThinkingChange(true);

    timerRef.current = window.setTimeout(() => {
      if (aiLoopTurnRef.current !== sessionToken) return;

      const decision = pickAiCard(aiHand, topCard, activeColor, playerHand.length, level);

      if (!decision) {
        // AI draws 1 card; if playable immediately, play it, else pass
        const { drawn, nextDeck, nextDiscard } = drawFromDeck(deck, discardPile, 1);
        const drawnCard = drawn[0];
        if (!drawnCard) {
          setTurn('P');
          onThinkingChange(false);
          setActionBanner(ug.aiPassed);
          return;
        }
        if (canPlayUnoCard(drawnCard, topCard, activeColor)) {
          const nextAiHand = [...aiHand]; // drawn then played immediately -> same count
          const chosenColor =
            drawnCard.color === 'wild' ? pickAiDominantColor(nextAiHand) : drawnCard.color;
          onPlayTone(390, 0.08, 'sine');
          const nextMoves = movesCount + 1;
          setMovesCount(nextMoves);
          setDeck(nextDeck);
          setDiscardPile([...nextDiscard, drawnCard]);
          setActiveColor(chosenColor);

          const isSkipOrRev = drawnCard.value === 'skip' || drawnCard.value === 'reverse';
          const drawPenalty = drawnCard.value === 'wild4' ? 4 : drawnCard.value === 'draw2' ? 2 : 0;

          if (drawPenalty > 0) {
            const pDraw = drawFromDeck(nextDeck, [...nextDiscard, drawnCard], drawPenalty);
            setDeck(pDraw.nextDeck);
            setDiscardPile(pDraw.nextDiscard);
            setPlayerHand([...playerHand, ...pDraw.drawn]);
            setPlayerCalledUno(false);
            setActionBanner(ug.aiPlayedPenalty(formatCardSymbol(drawnCard.value), drawPenalty));
            onStatusUpdate(ug.aiActionLog(formatCardSymbol(drawnCard.value)));
            setTurn('AI');
            return;
          }
          if (isSkipOrRev) {
            setActionBanner(ug.aiSkippedYou);
            onStatusUpdate(ug.aiActionLog(formatCardSymbol(drawnCard.value)));
            setTurn('AI');
            return;
          }
          setActionBanner(ug.aiDrewAndPlayed(colorLabels[chosenColor], formatCardSymbol(drawnCard.value)));
          setTurn('P');
          onThinkingChange(false);
          return;
        } else {
          setDeck(nextDeck);
          setDiscardPile(nextDiscard);
          setAiHand([...aiHand, drawnCard]);
          setAiForgotUno(false);
          onPlayTone(310, 0.06, 'sine');
          setActionBanner(ug.aiDrewPass);
          setTurn('P');
          onThinkingChange(false);
          return;
        }
      }

      const { card, chosenColor } = decision;
      const nextAiHand = aiHand.filter((c) => c.id !== card.id);
      let workingDeck = deck;
      let workingDiscard = [...discardPile, card];
      const nextMoves = movesCount + 1;
      setMovesCount(nextMoves);
      setActiveColor(chosenColor);
      onPlayTone(410, 0.08, 'sine');

      if (nextAiHand.length === 0) {
        setDeck(workingDeck);
        setDiscardPile(workingDiscard);
        setAiHand([]);
        finishMatch('AI', nextMoves);
        return;
      }

      // Check whether AI forgot to call UNO when dropping to 1 card
      let forgotUno = false;
      if (nextAiHand.length === 1) {
        const rememberProb = level === 'hard' ? 1 : level === 'medium' ? 0.65 : 0.35;
        forgotUno = Math.random() > rememberProb;
        setAiForgotUno(forgotUno);
        if (!forgotUno) {
          onBanterEvent('Amberfire called UNO!', 'Amberfire has 1 card left!');
        }
      } else {
        setAiForgotUno(false);
      }

      const drawPenalty = card.value === 'wild4' ? 4 : card.value === 'draw2' ? 2 : 0;
      const isSkipOrRev = card.value === 'skip' || card.value === 'reverse';

      if (drawPenalty > 0) {
        const pDraw = drawFromDeck(workingDeck, workingDiscard, drawPenalty);
        workingDeck = pDraw.nextDeck;
        workingDiscard = pDraw.nextDiscard;
        setDeck(workingDeck);
        setDiscardPile(workingDiscard);
        setAiHand(nextAiHand);
        setPlayerHand([...playerHand, ...pDraw.drawn]);
        setPlayerCalledUno(false);
        setActionBanner(ug.aiPlayedPenalty(formatCardSymbol(card.value), drawPenalty));
        onStatusUpdate(ug.aiActionLog(formatCardSymbol(card.value)));
        if (drawPenalty === 4) {
          onBanterEvent('Amberfire dropped a Wild +4!', `Color is now ${colorLabels[chosenColor]}.`);
        }
        setTurn('AI');
        return;
      }

      setDeck(workingDeck);
      setDiscardPile(workingDiscard);
      setAiHand(nextAiHand);

      if (isSkipOrRev) {
        setActionBanner(ug.aiSkippedYou);
        onStatusUpdate(ug.aiActionLog(formatCardSymbol(card.value)));
        setTurn('AI');
        return;
      }

      setActionBanner(
        forgotUno
          ? ug.aiForgotUnoHint
          : ug.aiPlayedCard(colorLabels[chosenColor], formatCardSymbol(card.value))
      );
      onStatusUpdate(ug.aiActionLog(`${colorLabels[chosenColor]} ${formatCardSymbol(card.value)}`));
      setTurn('P');
      onThinkingChange(false);
    }, 650);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [
    activeColor,
    aiHand,
    colorLabels,
    deck,
    discardPile,
    finishMatch,
    level,
    movesCount,
    onBanterEvent,
    onPlayTone,
    onStatusUpdate,
    onThinkingChange,
    playerHand,
    status,
    topCard,
    turn,
    ug,
  ]);

  const executePlayerPlay = (card: UnoCard, chosenColor: UnoColor) => {
    if (status !== 'PLAYING' || turn !== 'P' || !topCard) return;

    let nextHand = playerHand.filter((c) => c.id !== card.id);
    let workingDeck = deck;
    let workingDiscard = [...discardPile, card];
    const nextMoves = movesCount + 1;

    setDrawnCardId(null);
    setPendingWildCard(null);
    setActiveColor(chosenColor);
    setMovesCount(nextMoves);
    onPlayTone(580, 0.08, 'sine');

    if (nextHand.length === 0) {
      setDeck(workingDeck);
      setDiscardPile(workingDiscard);
      setPlayerHand([]);
      finishMatch('P', nextMoves);
      return;
    }

    // Enforce UNO shout penalty if dropping to 1 card without pressing UNO!
    let penaltyNote = '';
    if (nextHand.length === 1 && !playerCalledUno) {
      const catchChance = level === 'hard' ? 1 : level === 'medium' ? 0.65 : 0.2;
      if (Math.random() < catchChance) {
        const pen = drawFromDeck(workingDeck, workingDiscard, 2);
        workingDeck = pen.nextDeck;
        workingDiscard = pen.nextDiscard;
        nextHand = [...nextHand, ...pen.drawn];
        penaltyNote = ` ${ug.caughtYouPenalty}`;
        onBanterEvent('Amberfire caught you forgetting UNO! +2 cards!', '');
      }
    }
    if (nextHand.length !== 1) {
      setPlayerCalledUno(false);
    }

    const drawPenalty = card.value === 'wild4' ? 4 : card.value === 'draw2' ? 2 : 0;
    const isSkipOrRev = card.value === 'skip' || card.value === 'reverse';

    if (drawPenalty > 0) {
      const aDraw = drawFromDeck(workingDeck, workingDiscard, drawPenalty);
      workingDeck = aDraw.nextDeck;
      workingDiscard = aDraw.nextDiscard;
      setDeck(workingDeck);
      setDiscardPile(workingDiscard);
      setPlayerHand(nextHand);
      setAiHand([...aiHand, ...aDraw.drawn]);
      setAiForgotUno(false);
      setActionBanner(
        `${ug.youPlayedPenalty(formatCardSymbol(card.value), drawPenalty)}${penaltyNote}`
      );
      onStatusUpdate(ug.youActionLog(formatCardSymbol(card.value)));
      if (drawPenalty === 4) {
        onBanterEvent('Player unleashed Wild +4!', `Active color switched to ${colorLabels[chosenColor]}.`);
      }
      setTurn('P');
      return;
    }

    setDeck(workingDeck);
    setDiscardPile(workingDiscard);
    setPlayerHand(nextHand);

    if (isSkipOrRev) {
      setActionBanner(`${ug.youSkippedAi}${penaltyNote}`);
      onStatusUpdate(ug.youActionLog(formatCardSymbol(card.value)));
      setTurn('P');
      return;
    }

    setActionBanner(
      `${ug.youPlayedCard(colorLabels[chosenColor], formatCardSymbol(card.value))}${penaltyNote}`
    );
    onStatusUpdate(ug.youActionLog(`${colorLabels[chosenColor]} ${formatCardSymbol(card.value)}`));
    setTurn('AI');
  };

  const handlePlayerCardClick = (card: UnoCard) => {
    if (status !== 'PLAYING' || turn !== 'P' || !topCard || pendingWildCard) return;
    if (!canPlayUnoCard(card, topCard, activeColor)) return;
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    executePlayerPlay(card, card.color);
  };

  const handleDrawCard = () => {
    if (status !== 'PLAYING' || turn !== 'P' || !topCard || drawnCardId || pendingWildCard) return;
    const { drawn, nextDeck, nextDiscard } = drawFromDeck(deck, discardPile, 1);
    const drawnCard = drawn[0];
    setDeck(nextDeck);
    setDiscardPile(nextDiscard);
    setPlayerCalledUno(false);
    if (!drawnCard) {
      setTurn('AI');
      return;
    }
    onPlayTone(440, 0.06, 'sine');
    setPlayerHand([...playerHand, drawnCard]);
    if (canPlayUnoCard(drawnCard, topCard, activeColor)) {
      setDrawnCardId(drawnCard.id);
      setActionBanner(ug.drewPlayableHint);
    } else {
      setActionBanner(ug.drewNoMatch);
      setTurn('AI');
    }
  };

  const handlePassAfterDraw = () => {
    if (status !== 'PLAYING' || turn !== 'P' || !drawnCardId) return;
    setDrawnCardId(null);
    setActionBanner(ug.passedTurn);
    setTurn('AI');
  };

  const handleCallUno = () => {
    if (status !== 'PLAYING') return;
    setPlayerCalledUno(true);
    onPlayTone(760, 0.12, 'triangle');
    setActionBanner(ug.unoShouted);
  };

  const handleCatchAiUno = () => {
    if (status !== 'PLAYING' || !aiForgotUno || aiHand.length !== 1) return;
    const pen = drawFromDeck(deck, discardPile, 2);
    setDeck(pen.nextDeck);
    setDiscardPile(pen.nextDiscard);
    setAiHand([...aiHand, ...pen.drawn]);
    setAiForgotUno(false);
    onPlayTone(800, 0.14, 'triangle');
    setActionBanner(ug.caughtAiBanner);
    onBanterEvent('Player caught Amberfire without calling UNO! (+2 cards)', '');
  };

  const topStyle = topCard ? COLOR_STYLES[topCard.color] : COLOR_STYLES.red;
  const activeColorStyle = COLOR_STYLES[activeColor];

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{ug.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {ug.scoreLine(playerHand.length, aiHand.length, lvlLabel)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {aiForgotUno && aiHand.length === 1 && status === 'PLAYING' && (
            <button
              type="button"
              onClick={handleCatchAiUno}
              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap"
            >
              {ug.catchAiBtn}
            </button>
          )}
          <button
            type="button"
            disabled={status !== 'PLAYING' || playerHand.length > 2 || playerCalledUno}
            onClick={handleCallUno}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap flex items-center gap-1 ${
              playerCalledUno
                ? 'bg-emerald-600 text-white border-transparent'
                : playerHand.length <= 2 && status === 'PLAYING'
                ? 'bg-red-600 hover:bg-red-500 text-white border-transparent'
                : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary} opacity-50 cursor-not-allowed`
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {playerCalledUno ? ug.unoPrimedBtn : ug.unoBtn}
          </button>
          <button
            type="button"
            onClick={initMatch}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {ug.newMatch}
          </button>
        </div>
      </div>

      {/* Card Table Felt Arena */}
      <div className={`rounded-xl border ${theme.border} bg-[#0F2B24] text-white p-5 space-y-5`}>
        {/* Opponent Hand */}
        <div className="flex flex-col items-center gap-2">
          <div className="text-xs font-semibold text-emerald-200/90 tabular-nums">
            {ug.aiHandLabel(aiHand.length)}
          </div>
          <div className="flex items-center justify-center flex-wrap gap-1.5 min-h-[56px]">
            {aiHand.map((card) => (
              <div
                key={card.id}
                className="w-10 h-14 rounded-lg border border-amber-400/50 bg-gradient-to-br from-slate-900 to-zinc-800 flex items-center justify-center shadow"
              >
                <span className="text-[10px] font-black tracking-tight text-amber-400">UNO</span>
              </div>
            ))}
          </div>
        </div>

        {/* Center Draw Pile, Discard Pile & Active Color */}
        <div className="flex flex-wrap items-center justify-center gap-6 py-2">
          {/* Draw Deck */}
          <button
            type="button"
            disabled={status !== 'PLAYING' || turn !== 'P' || Boolean(drawnCardId) || Boolean(pendingWildCard)}
            onClick={handleDrawCard}
            className="w-24 h-36 rounded-xl border-2 border-amber-400/70 bg-gradient-to-br from-slate-900 to-slate-800 flex flex-col items-center justify-center gap-1.5 shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:hover:translate-y-0"
          >
            <PlusCircle className="w-6 h-6 text-amber-400" />
            <span className="text-xs font-bold">{ug.drawBtn}</span>
            <span className="text-[10px] font-mono text-slate-300 tabular-nums">{deck.length}</span>
          </button>

          {/* Discard Top Card */}
          {topCard && (
            <div
              className={`w-24 h-36 rounded-xl border-2 ${topStyle.border} ${topStyle.bg} p-2.5 flex flex-col justify-between shadow-xl`}
            >
              <div className="text-[11px] font-black leading-none">{formatCardSymbol(topCard.value)}</div>
              <div className="flex items-center justify-center">{renderCardCenter(topCard)}</div>
              <div className="text-[11px] font-black leading-none self-end rotate-180">
                {formatCardSymbol(topCard.value)}
              </div>
            </div>
          )}

          {/* Turn & Active Color Readout */}
          <div className="space-y-2 text-center sm:text-left min-w-[160px]">
            <div className="text-[11px] font-semibold text-emerald-200/80">{ug.activeColorLabel}</div>
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className={`px-3 py-1 rounded-md text-xs font-bold ${activeColorStyle.badge}`}>
                {colorLabels[activeColor]}
              </span>
              <span className="text-xs font-semibold text-white/90">
                {status !== 'PLAYING'
                  ? status === 'WIN'
                    ? ug.winBanner
                    : ug.lossBanner
                  : turn === 'P'
                  ? ug.yourTurn
                  : ug.aiTurn}
              </span>
            </div>
            <p className="text-xs text-emerald-100/85 max-w-xs">{actionBanner}</p>
            {drawnCardId && turn === 'P' && status === 'PLAYING' && (
              <button
                type="button"
                onClick={handlePassAfterDraw}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
              >
                {ug.passTurnBtn}
              </button>
            )}
          </div>
        </div>

        {/* Wild Color Picker */}
        {pendingWildCard && (
          <div className="rounded-xl border border-amber-400/50 bg-black/40 p-3.5 flex flex-wrap items-center justify-center gap-2.5">
            <span className="text-xs font-bold text-amber-200">{ug.chooseColor}</span>
            {UNO_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => executePlayerPlay(pendingWildCard, c)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${COLOR_STYLES[c].badge} hover:opacity-90 transition-transform active:scale-95`}
              >
                {colorLabels[c]}
              </button>
            ))}
          </div>
        )}

        {/* Player Hand */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-emerald-200/90 text-center tabular-nums">
            {ug.yourHandLabel(playerHand.length)}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {playerHand.map((card) => {
              const playable =
                status === 'PLAYING' &&
                turn === 'P' &&
                !pendingWildCard &&
                Boolean(topCard) &&
                canPlayUnoCard(card, topCard, activeColor);
              const style = COLOR_STYLES[card.color];
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!playable}
                  onClick={() => handlePlayerCardClick(card)}
                  className={`w-16 h-24 rounded-xl border-2 ${style.border} ${style.bg} p-1.5 flex flex-col justify-between text-white shadow-md transition-transform ${
                    playable
                      ? 'hover:-translate-y-1.5 ring-2 ring-white/75 cursor-pointer active:scale-95'
                      : 'opacity-45 cursor-not-allowed'
                  }`}
                >
                  <span className="text-[10px] font-black leading-none self-start">
                    {formatCardSymbol(card.value)}
                  </span>
                  <span className="self-center">{renderCardCenter(card)}</span>
                  <span className="text-[10px] font-black leading-none self-end rotate-180">
                    {formatCardSymbol(card.value)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* End Banner */}
      {status !== 'PLAYING' && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-3`}>
          <span className="text-sm font-bold">
            {status === 'WIN' ? ug.winBanner : ug.lossBanner}
          </span>
          <button
            type="button"
            onClick={initMatch}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white`}
          >
            {ug.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}
