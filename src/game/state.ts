import { type GameMap } from './map/map-gen';
import { type Player } from './players';
import { GameMode, type UnitFacing } from '@enums';
import type { DominationState } from './domination';
import type { TradeState } from './trade';

export interface GameStateSnapshot {
  map: GameMap;
  players: Player[];
  mode: GameMode;
  turn: number;
  currentPlayerIndex: number;
  gameOver: boolean;
  winnerIndex: number | null;
  expectedTurns: number;
  bonusAwarded: boolean;
  /** Running domination streak of capture mode (absent in older saves). */
  domination?: DominationState | null;
  trades?: TradeState;
  /** Side each unit looks to on the map, by unit id (saves only). */
  unitFacings?: Record<string, UnitFacing>;
}

export function stripUndefinedValues(node: unknown): void {
  if (node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) stripUndefinedValues(item);
    return;
  }
  const record = node as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (record[key] === undefined) {
      delete record[key];
    } else {
      stripUndefinedValues(record[key]);
    }
  }
}
