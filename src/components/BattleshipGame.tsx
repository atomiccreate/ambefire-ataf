import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, Crosshair, Flame, RotateCcw, RotateCw, Shuffle, Target, Trash2 } from 'lucide-react';
import { AppLanguage, GameLevel, GameResult, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

export interface BattleshipGameProps {
  theme: ThemeDefinition;
  level: GameLevel;
  language?: AppLanguage;
  soundOn: boolean;
  onPlayTone: (freq: number, duration?: number, type?: OscillatorType) => void;
  onMatchEnd: (result: GameResult, movesCount: number, banterEvent: string, summary?: string) => void;
  onStatusUpdate: (text: string) => void;
  onBanterEvent: (event: string, summary?: string) => void;
  onThinkingChange: (thinking: boolean) => void;
  onMatchStatusChange: (status: 'PLAYING' | 'WIN' | 'LOSS' | 'DRAW') => void;
}

const GRID_SIZE = 10;
const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

interface ShipBlueprint {
  id: string;
  name: string;
  size: number;
}

const FLEET_BLUEPRINTS: ShipBlueprint[] = [
  { id: 'carrier', name: 'Carrier', size: 5 },
  { id: 'battleship', name: 'Battleship', size: 4 },
  { id: 'cruiser', name: 'Cruiser', size: 3 },
  { id: 'submarine', name: 'Submarine', size: 3 },
  { id: 'destroyer', name: 'Destroyer', size: 2 },
];

interface PlacedShip {
  id: string;
  name: string;
  size: number;
  cells: Array<{ r: number; c: number }>;
  horizontal: boolean;
}

type CellShot = 'hit' | 'miss' | null;

function coordLabel(r: number, c: number): string {
  return `${COL_LABELS[c]}${r + 1}`;
}

function canPlaceShip(
  ships: PlacedShip[],
  shipId: string,
  r: number,
  c: number,
  size: number,
  horizontal: boolean
): Array<{ r: number; c: number }> | null {
  const cells: Array<{ r: number; c: number }> = [];
  for (let i = 0; i < size; i++) {
    const nr = horizontal ? r : r + i;
    const nc = horizontal ? c + i : c;
    if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return null;
    cells.push({ r: nr, c: nc });
  }
  for (const existing of ships) {
    if (existing.id === shipId) continue;
    for (const ec of existing.cells) {
      if (cells.some((nc) => nc.r === ec.r && nc.c === ec.c)) {
        return null;
      }
    }
  }
  return cells;
}

function generateRandomFleet(): PlacedShip[] {
  const placed: PlacedShip[] = [];
  for (const bp of FLEET_BLUEPRINTS) {
    let done = false;
    for (let attempt = 0; attempt < 300; attempt++) {
      const horizontal = Math.random() < 0.5;
      const r = Math.floor(Math.random() * GRID_SIZE);
      const c = Math.floor(Math.random() * GRID_SIZE);
      const cells = canPlaceShip(placed, bp.id, r, c, bp.size, horizontal);
      if (cells) {
        placed.push({
          id: bp.id,
          name: bp.name,
          size: bp.size,
          cells,
          horizontal,
        });
        done = true;
        break;
      }
    }
    if (!done) {
      // Deterministic fallback row if random placement ever collides
      const row = placed.length * 2;
      placed.push({
        id: bp.id,
        name: bp.name,
        size: bp.size,
        cells: Array.from({ length: bp.size }, (_, i) => ({ r: Math.min(9, row), c: i })),
        horizontal: true,
      });
    }
  }
  return placed;
}

function createEmptyShots(): CellShot[][] {
  return Array.from({ length: GRID_SIZE }, () => Array<CellShot>(GRID_SIZE).fill(null));
}

function isShipSunk(ship: PlacedShip, shots: CellShot[][]): boolean {
  return ship.cells.every((cell) => shots[cell.r]?.[cell.c] === 'hit');
}

function findShipAt(ships: PlacedShip[], r: number, c: number): PlacedShip | undefined {
  return ships.find((s) => s.cells.some((cell) => cell.r === r && cell.c === c));
}

function pickBattleshipAiShot(
  playerShips: PlacedShip[],
  aiShots: CellShot[][],
  level: GameLevel
): { r: number; c: number } | null {
  const unshot: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (aiShots[r][c] === null) unshot.push({ r, c });
    }
  }
  if (unshot.length === 0) return null;

  if (level === 'easy') {
    return unshot[Math.floor(Math.random() * unshot.length)];
  }

  // Collect unresolved hits (hits belonging to ships that are NOT yet sunk)
  const activeHits: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (aiShots[r][c] === 'hit') {
        const hitShip = findShipAt(playerShips, r, c);
        if (hitShip && !isShipSunk(hitShip, aiShots)) {
          activeHits.push({ r, c });
        }
      }
    }
  }

  const inBoundsUnshot = (r: number, c: number) =>
    r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && aiShots[r][c] === null;

  // Target mode: finish damaged ships cleanly
  if (activeHits.length > 0) {
    // Check if 2+ active hits align horizontally or vertically to shoot along the ship axis first
    if (activeHits.length >= 2) {
      const axisTargets: Array<{ r: number; c: number }> = [];
      for (const h of activeHits) {
        const hasHorizNeighbor = activeHits.some(
          (other) => other.r === h.r && Math.abs(other.c - h.c) === 1
        );
        const hasVertNeighbor = activeHits.some(
          (other) => other.c === h.c && Math.abs(other.r - h.r) === 1
        );
        if (hasHorizNeighbor) {
          if (inBoundsUnshot(h.r, h.c - 1)) axisTargets.push({ r: h.r, c: h.c - 1 });
          if (inBoundsUnshot(h.r, h.c + 1)) axisTargets.push({ r: h.r, c: h.c + 1 });
        }
        if (hasVertNeighbor) {
          if (inBoundsUnshot(h.r - 1, h.c)) axisTargets.push({ r: h.r - 1, c: h.c });
          if (inBoundsUnshot(h.r + 1, h.c)) axisTargets.push({ r: h.r + 1, c: h.c });
        }
      }
      if (axisTargets.length > 0) {
        return axisTargets[Math.floor(Math.random() * axisTargets.length)];
      }
    }

    const neighborCandidates: Array<{ r: number; c: number }> = [];
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const h of activeHits) {
      for (const [dr, dc] of dirs) {
        const nr = h.r + dr;
        const nc = h.c + dc;
        if (inBoundsUnshot(nr, nc)) {
          neighborCandidates.push({ r: nr, c: nc });
        }
      }
    }
    if (neighborCandidates.length > 0) {
      return neighborCandidates[Math.floor(Math.random() * neighborCandidates.length)];
    }
  }

  // Hunt mode: Medium uses parity checkerboard, Hard computes full probability density heatmap
  if (level === 'medium') {
    const parity = unshot.filter((cell) => (cell.r + cell.c) % 2 === 0);
    const pool = parity.length > 0 ? parity : unshot;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Hard: probability density over remaining unsunk player ships
  const remainingSizes = playerShips
    .filter((s) => !isShipSunk(s, aiShots))
    .map((s) => s.size);

  const heat: number[][] = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  const isBlockedForPlacement = (r: number, c: number) => {
    if (aiShots[r][c] === 'miss') return true;
    if (aiShots[r][c] === 'hit') {
      const s = findShipAt(playerShips, r, c);
      if (s && isShipSunk(s, aiShots)) return true;
    }
    return false;
  };

  for (const size of remainingSizes) {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c <= GRID_SIZE - size; c++) {
        let valid = true;
        for (let k = 0; k < size; k++) {
          if (isBlockedForPlacement(r, c + k)) {
            valid = false;
            break;
          }
        }
        if (valid) {
          for (let k = 0; k < size; k++) {
            if (aiShots[r][c + k] === null) heat[r][c + k] += 1;
          }
        }
      }
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      for (let r = 0; r <= GRID_SIZE - size; r++) {
        let valid = true;
        for (let k = 0; k < size; k++) {
          if (isBlockedForPlacement(r + k, c)) {
            valid = false;
            break;
          }
        }
        if (valid) {
          for (let k = 0; k < size; k++) {
            if (aiShots[r + k][c] === null) heat[r + k][c] += 1;
          }
        }
      }
    }
  }

  let bestScore = -1;
  let bestCells: Array<{ r: number; c: number }> = [];
  for (const cell of unshot) {
    const parityBonus = (cell.r + cell.c) % 2 === 0 ? 0.25 : 0;
    const score = heat[cell.r][cell.c] + parityBonus;
    if (score > bestScore) {
      bestScore = score;
      bestCells = [cell];
    } else if (score === bestScore) {
      bestCells.push(cell);
    }
  }

  return bestCells[Math.floor(Math.random() * bestCells.length)] || unshot[0];
}

export function BattleshipGame({
  theme,
  level,
  language = 'en',
  onPlayTone,
  onMatchEnd,
  onStatusUpdate,
  onBanterEvent,
  onThinkingChange,
  onMatchStatusChange,
}: BattleshipGameProps) {
  const t = getTranslations(language);
  const bt = t.games.battleship;
  const lvlLabel = t.games.levels[level];
  const shipLabel = (id: string, fallback: string) =>
    bt.ships[id as keyof typeof bt.ships] || fallback;

  const [phase, setPhase] = useState<'SETUP' | 'PLAYING' | 'WIN' | 'LOSS'>('SETUP');
  const [playerShips, setPlayerShips] = useState<PlacedShip[]>(() => generateRandomFleet());
  const [aiShips, setAiShips] = useState<PlacedShip[]>(() => generateRandomFleet());
  const [selectedShipId, setSelectedShipId] = useState<string>('carrier');
  const [horizontal, setHorizontal] = useState<boolean>(true);
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(null);

  const [playerShots, setPlayerShots] = useState<CellShot[][]>(createEmptyShots);
  const [aiShots, setAiShots] = useState<CellShot[][]>(createEmptyShots);
  const [aiThinking, setAiThinking] = useState(false);
  const [lastPlayerShot, setLastPlayerShot] = useState<{ r: number; c: number } | null>(null);
  const [lastAiShot, setLastAiShot] = useState<{ r: number; c: number } | null>(null);
  const [combatLog, setCombatLog] = useState<string[]>(() => [bt.initLog]);

  useEffect(() => {
    if (phase === 'SETUP') {
      setCombatLog((prev) =>
        prev.length <= 1 ? [bt.initLog] : prev
      );
    }
  }, [bt.initLog, phase]);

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
    onMatchStatusChange(phase === 'WIN' ? 'WIN' : phase === 'LOSS' ? 'LOSS' : 'PLAYING');
  }, [phase, onMatchStatusChange]);

  const placedIds = new Set(playerShips.map((s) => s.id));
  const selectedBlueprint =
    FLEET_BLUEPRINTS.find((b) => b.id === selectedShipId) || FLEET_BLUEPRINTS[0];

  const previewCells = useMemo(() => {
    if (phase !== 'SETUP' || !hoverCell) return { cells: [] as Array<{ r: number; c: number }>, valid: false };
    const validPlacement = canPlaceShip(
      playerShips,
      selectedBlueprint.id,
      hoverCell.r,
      hoverCell.c,
      selectedBlueprint.size,
      horizontal
    );
    if (validPlacement) {
      return { cells: validPlacement, valid: true };
    }
    const rawCells: Array<{ r: number; c: number }> = [];
    for (let i = 0; i < selectedBlueprint.size; i++) {
      const nr = horizontal ? hoverCell.r : hoverCell.r + i;
      const nc = horizontal ? hoverCell.c + i : hoverCell.c;
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
        rawCells.push({ r: nr, c: nc });
      }
    }
    return { cells: rawCells, valid: false };
  }, [phase, hoverCell, playerShips, selectedBlueprint, horizontal]);

  const resetAll = (clearFleet = false) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPhase('SETUP');
    setPlayerShips(clearFleet ? [] : generateRandomFleet());
    setAiShips(generateRandomFleet());
    setSelectedShipId('carrier');
    setPlayerShots(createEmptyShots());
    setAiShots(createEmptyShots());
    setAiThinking(false);
    setLastPlayerShot(null);
    setLastAiShot(null);
    setCombatLog([bt.resetLog]);
    onStatusUpdate(bt.readyStatus(lvlLabel));
  };

  const handlePlaceManual = (r: number, c: number) => {
    if (phase !== 'SETUP') return;
    const validCells = canPlaceShip(
      playerShips,
      selectedBlueprint.id,
      r,
      c,
      selectedBlueprint.size,
      horizontal
    );
    if (!validCells) {
      onPlayTone(190, 0.08, 'sawtooth');
      return;
    }

    onPlayTone(480, 0.06, 'triangle');
    const updated = [
      ...playerShips.filter((s) => s.id !== selectedBlueprint.id),
      {
        id: selectedBlueprint.id,
        name: selectedBlueprint.name,
        size: selectedBlueprint.size,
        cells: validCells,
        horizontal,
      },
    ];
    setPlayerShips(updated);

    const nextUnplaced = FLEET_BLUEPRINTS.find(
      (b) => b.id !== selectedBlueprint.id && !updated.some((u) => u.id === b.id)
    );
    if (nextUnplaced) {
      setSelectedShipId(nextUnplaced.id);
    }
  };

  const handleStartBattle = () => {
    if (playerShips.length < FLEET_BLUEPRINTS.length) return;
    setAiShips(generateRandomFleet());
    setPlayerShots(createEmptyShots());
    setAiShots(createEmptyShots());
    setLastPlayerShot(null);
    setLastAiShot(null);
    setPhase('PLAYING');
    setCombatLog([bt.battleStartLog]);
    onPlayTone(620, 0.12, 'triangle');
    onStatusUpdate(bt.deployedStatus(lvlLabel));
  };

  const handlePlayerFire = (r: number, c: number) => {
    if (phase !== 'PLAYING' || aiThinking || playerShots[r][c] !== null) return;

    const nextPlayerShots = playerShots.map((row) => [...row]);
    const hitShip = findShipAt(aiShips, r, c);
    const isHit = Boolean(hitShip);
    nextPlayerShots[r][c] = isHit ? 'hit' : 'miss';
    setPlayerShots(nextPlayerShots);
    setLastPlayerShot({ r, c });

    const shotCount = nextPlayerShots.flat().filter(Boolean).length;
    const label = coordLabel(r, c);

    let logMsg = isHit ? bt.youFiredHit(label) : bt.youFiredMiss(label);
    if (isHit && hitShip) {
      onPlayTone(220, 0.14, 'sawtooth');
      if (isShipSunk(hitShip, nextPlayerShots)) {
        const sName = shipLabel(hitShip.id, hitShip.name);
        logMsg = bt.youFiredSunk(label, sName);
        onPlayTone(740, 0.18, 'triangle');
        onBanterEvent(`Player sunk Amberfire's ${hitShip.name} at ${label}!`, logMsg);
      }
    } else {
      onPlayTone(320, 0.07, 'sine');
    }

    const allAiSunk = aiShips.every((s) => isShipSunk(s, nextPlayerShots));
    if (allAiSunk) {
      setPhase('WIN');
      setCombatLog((prev) => [logMsg, ...prev].slice(0, 6));
      onPlayTone(880, 0.25, 'triangle');
      onMatchEnd(
        'win',
        shotCount,
        'Player sunk the entire Amberfire fleet in Battleship!',
        `Sunk all 5 ships in ${shotCount} shots`
      );
      return;
    }

    setAiThinking(true);
    timerRef.current = window.setTimeout(() => {
      const target = pickBattleshipAiShot(playerShips, aiShots, level);
      if (target) {
        const nextAiShots = aiShots.map((row) => [...row]);
        const playerHitShip = findShipAt(playerShips, target.r, target.c);
        const aiHit = Boolean(playerHitShip);
        nextAiShots[target.r][target.c] = aiHit ? 'hit' : 'miss';
        setAiShots(nextAiShots);
        setLastAiShot(target);

        const aiLabel = coordLabel(target.r, target.c);
        let aiLog = aiHit ? bt.aiFiredHit(aiLabel) : bt.aiFiredMiss(aiLabel);
        if (aiHit && playerHitShip) {
          onPlayTone(180, 0.14, 'sawtooth');
          if (isShipSunk(playerHitShip, nextAiShots)) {
            const pShipName = shipLabel(playerHitShip.id, playerHitShip.name);
            aiLog = bt.aiFiredSunk(aiLabel, pShipName);
            onBanterEvent(`Amberfire sunk the player's ${playerHitShip.name}!`, aiLog);
          }
        } else {
          onPlayTone(410, 0.06, 'sine');
        }

        setCombatLog((prev) => [aiLog, logMsg, ...prev].slice(0, 6));

        const allPlayerSunk = playerShips.every((s) => isShipSunk(s, nextAiShots));
        if (allPlayerSunk) {
          setPhase('LOSS');
          onPlayTone(160, 0.28, 'sawtooth');
          onMatchEnd(
            'loss',
            shotCount,
            'Amberfire sunk the entire player fleet in Battleship!',
            `Amberfire won in ${nextAiShots.flat().filter(Boolean).length} AI shots`
          );
        }
      }
      setAiThinking(false);
    }, 520);
  };

  const playerHitsCount = playerShots.flat().filter((s) => s === 'hit').length;
  const playerTotalShots = playerShots.flat().filter(Boolean).length;
  const accuracyPct = playerTotalShots > 0 ? Math.round((playerHitsCount / playerTotalShots) * 100) : 0;

  const aiSunkCount = aiShips.filter((s) => isShipSunk(s, playerShots)).length;
  const playerSunkCount = playerShips.filter((s) => isShipSunk(s, aiShots)).length;

  return (
    <div className="space-y-4">
      {/* Header & Fleet Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">{bt.title}</h2>
          <p className={`text-xs ${theme.textSecondary}`}>
            {phase === 'SETUP'
              ? bt.setupDesc(playerShips.length)
              : phase === 'PLAYING'
              ? aiThinking
                ? bt.aiLocking
                : bt.yourSalvo(accuracyPct, playerHitsCount, playerTotalShots, lvlLabel)
              : phase === 'WIN'
              ? bt.winDesc(playerTotalShots)
              : bt.lossDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {phase === 'SETUP' && (
            <>
              <button
                type="button"
                onClick={() => setHorizontal((h) => !h)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5 whitespace-nowrap`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                {horizontal ? bt.horizontal : bt.vertical}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayerShips(generateRandomFleet());
                  onPlayTone(520, 0.06, 'sine');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5 whitespace-nowrap`}
              >
                <Shuffle className="w-3.5 h-3.5" />
                {bt.randomize}
              </button>
              <button
                type="button"
                onClick={() => resetAll(true)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5 whitespace-nowrap`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {bt.clear}
              </button>
              <button
                type="button"
                disabled={playerShips.length < FLEET_BLUEPRINTS.length}
                onClick={handleStartBattle}
                className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white disabled:opacity-45 inline-flex items-center gap-1.5 whitespace-nowrap`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                {bt.launchBattle}
              </button>
            </>
          )}
          {phase !== 'SETUP' && (
            <button
              type="button"
              onClick={() => resetAll(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5 whitespace-nowrap`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {bt.newBattle}
            </button>
          )}
        </div>
      </div>

      {/* Ship Selector Dock during Setup */}
      {phase === 'SETUP' && (
        <div className="flex flex-wrap items-center gap-2">
          {FLEET_BLUEPRINTS.map((bp) => {
            const isPlaced = placedIds.has(bp.id);
            const isSelected = selectedShipId === bp.id;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => setSelectedShipId(bp.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors inline-flex items-center gap-2 ${
                  isSelected
                    ? `${theme.accentBg} text-white border-transparent`
                    : isPlaced
                    ? `border-emerald-500/40 bg-emerald-500/10 ${theme.textPrimary}`
                    : `${theme.border} ${theme.bgSubtle} ${theme.textSecondary}`
                }`}
              >
                <Anchor className="w-3.5 h-3.5" />
                <span>{shipLabel(bp.id, bp.name)}</span>
                <span className="font-mono text-[11px] opacity-80">({bp.size})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Dual Tactical Naval Grids */}
      <div className={`grid grid-cols-1 ${phase === 'SETUP' ? '' : 'xl:grid-cols-2'} gap-5 items-start`}>
        {/* Enemy Radar Grid (shown in battle / finished) */}
        {phase !== 'SETUP' && (
          <div className="rounded-xl bg-[#0A192F] border border-cyan-500/30 p-3.5 space-y-2.5 text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-bold tracking-wide uppercase font-display">
                  {bt.enemyWaters}
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-cyan-300">
                {bt.sunkCount(aiSunkCount)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[300px] max-w-[380px] mx-auto select-none">
                <div className="grid grid-cols-11 gap-1 mb-1 text-[10px] font-mono text-cyan-300/80 text-center">
                  <span />
                  {COL_LABELS.map((col) => (
                    <span key={col}>{col}</span>
                  ))}
                </div>
                <div className="space-y-1">
                  {Array.from({ length: GRID_SIZE }, (_, r) => (
                    <div key={r} className="grid grid-cols-11 gap-1 items-center">
                      <span className="text-[10px] font-mono text-cyan-300/80 text-center tabular-nums">
                        {r + 1}
                      </span>
                      {Array.from({ length: GRID_SIZE }, (_, c) => {
                        const shot = playerShots[r][c];
                        const shipHere = findShipAt(aiShips, r, c);
                        const sunkHere = shipHere ? isShipSunk(shipHere, playerShots) : false;
                        const revealShipOnLoss = phase === 'LOSS' && Boolean(shipHere) && shot === null;
                        const isLast = lastPlayerShot?.r === r && lastPlayerShot?.c === c;

                        return (
                          <button
                            key={`${r}-${c}`}
                            type="button"
                            disabled={phase !== 'PLAYING' || aiThinking || shot !== null}
                            onClick={() => handlePlayerFire(r, c)}
                            aria-label={`Fire at ${coordLabel(r, c)}`}
                            className={`aspect-square rounded border flex items-center justify-center transition-all ${
                              sunkHere
                                ? 'bg-red-700/80 border-red-400 text-white'
                                : shot === 'hit'
                                ? 'bg-red-600/60 border-orange-400 text-amber-200'
                                : shot === 'miss'
                                ? 'bg-slate-800/80 border-slate-700 text-cyan-400/70'
                                : revealShipOnLoss
                                ? 'bg-slate-600/70 border-amber-400/70'
                                : 'bg-[#0F2942] border-cyan-500/25 hover:bg-cyan-500/25 hover:border-cyan-300 active:scale-95'
                            } ${isLast ? 'ring-2 ring-amber-400' : ''}`}
                          >
                            {shot === 'hit' ? (
                              <Flame className="w-3.5 h-3.5 text-amber-200" />
                            ) : shot === 'miss' ? (
                              <span className="w-2 h-2 rounded-full bg-cyan-300/60" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Enemy Fleet Integrity Pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {aiShips.map((ship) => {
                const sunk = isShipSunk(ship, playerShots);
                return (
                  <span
                    key={ship.id}
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                      sunk
                        ? 'border-red-500/50 bg-red-500/20 text-red-200 line-through'
                        : 'border-cyan-500/30 bg-[#0F2942] text-cyan-200'
                    }`}
                  >
                    {shipLabel(ship.id, ship.name)} ({ship.size})
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Your Fleet Grid */}
        <div
          className={`rounded-xl bg-[#0F172A] border border-slate-700 p-3.5 space-y-2.5 text-slate-100 ${
            phase === 'SETUP' ? 'max-w-[420px] mx-auto w-full' : ''
          }`}
          onMouseLeave={() => setHoverCell(null)}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Anchor className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold tracking-wide uppercase font-display">
                {phase === 'SETUP' ? bt.yourSetupGrid : bt.yourWaters}
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-emerald-300">
              {phase === 'SETUP' ? bt.shipsPlaced(playerShips.length) : bt.intactCount(5 - playerSunkCount)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[300px] max-w-[380px] mx-auto select-none">
              <div className="grid grid-cols-11 gap-1 mb-1 text-[10px] font-mono text-slate-400 text-center">
                <span />
                {COL_LABELS.map((col) => (
                  <span key={col}>{col}</span>
                ))}
              </div>
              <div className="space-y-1">
                {Array.from({ length: GRID_SIZE }, (_, r) => (
                  <div key={r} className="grid grid-cols-11 gap-1 items-center">
                    <span className="text-[10px] font-mono text-slate-400 text-center tabular-nums">
                      {r + 1}
                    </span>
                    {Array.from({ length: GRID_SIZE }, (_, c) => {
                      const ship = findShipAt(playerShips, r, c);
                      const shot = aiShots[r][c];
                      const sunk = ship ? isShipSunk(ship, aiShots) : false;
                      const isPreview = previewCells.cells.some((pc) => pc.r === r && pc.c === c);
                      const isLastAi = lastAiShot?.r === r && lastAiShot?.c === c;

                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          disabled={phase !== 'SETUP'}
                          onMouseEnter={() => {
                            if (phase === 'SETUP') setHoverCell({ r, c });
                          }}
                          onClick={() => handlePlaceManual(r, c)}
                          aria-label={`Your grid ${coordLabel(r, c)}`}
                          className={`aspect-square rounded border flex items-center justify-center transition-colors ${
                            sunk
                              ? 'bg-red-800/80 border-red-400'
                              : shot === 'hit'
                              ? 'bg-red-600/75 border-orange-400'
                              : isPreview
                              ? previewCells.valid
                                ? 'bg-emerald-500/50 border-emerald-300'
                                : 'bg-red-500/50 border-red-400'
                              : ship
                              ? 'bg-slate-500 border-slate-300'
                              : shot === 'miss'
                              ? 'bg-slate-800/80 border-slate-700'
                              : 'bg-slate-900/90 border-slate-700/80 hover:border-blue-400'
                          } ${isLastAi ? 'ring-2 ring-amber-400' : ''}`}
                        >
                          {shot === 'hit' ? (
                            <Flame className="w-3.5 h-3.5 text-amber-200" />
                          ) : shot === 'miss' ? (
                            <span className="w-2 h-2 rounded-full bg-slate-400/70" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {playerShips.map((ship) => {
              const sunk = isShipSunk(ship, aiShots);
              return (
                <span
                  key={ship.id}
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                    sunk
                      ? 'border-red-500/50 bg-red-500/20 text-red-200 line-through'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  }`}
                >
                  {shipLabel(ship.id, ship.name)} ({ship.size})
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Combat Log */}
      <div className={`rounded-lg border ${theme.border} ${theme.bgSubtle} px-3.5 py-2.5 space-y-1`}>
        <div className={`text-[11px] font-semibold uppercase tracking-wide ${theme.textSecondary}`}>
          {bt.radarFeed}
        </div>
        <div className="space-y-0.5">
          {combatLog.slice(0, 3).map((entry, idx) => (
            <div
              key={idx}
              className={`text-xs font-mono ${idx === 0 ? theme.textPrimary : theme.textSecondary}`}
            >
              {entry}
            </div>
          ))}
        </div>
      </div>

      {/* End Banner */}
      {(phase === 'WIN' || phase === 'LOSS') && (
        <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex items-center justify-between gap-3`}>
          <span className="text-sm font-bold">
            {phase === 'WIN'
              ? bt.winBanner(playerTotalShots, accuracyPct)
              : bt.lossBanner}
          </span>
          <button
            type="button"
            onClick={() => resetAll(false)}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white whitespace-nowrap`}
          >
            {bt.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}
