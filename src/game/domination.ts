import type { GameMap } from './map/map-gen';

/** Rounds in a row a player must dominate the map to win a capture game. */
export const DOMINATION_ROUNDS = 5;
/** Villages a dominating player owns above the runner-up, at least. */
export const DOMINATION_LEAD = 2;

/** A running domination streak: who dominates and for how many round ends in a row. */
export interface DominationState {
  playerIndex: number;
  rounds: number;
}

/** The player who owns more than half of all owned villages and at least
 *  `DOMINATION_LEAD` more than anyone else (free villages do not count). */
export function dominatingPlayerIndex(map: GameMap): number | null {
  const counts = new Map<number, number>();
  let total = 0;
  for (const t of map.tiles) {
    const owner = t.settlement?.owner;
    if (owner === null || owner === undefined) continue;
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
    total += 1;
  }
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  if (!first || first[1] * 2 <= total) return null;
  return first[1] - (second?.[1] ?? 0) >= DOMINATION_LEAD ? first[0] : null;
}

/** The streak after one more round end: extended, restarted by a new player, or broken (null). */
export function nextDomination(map: GameMap, previous: DominationState | null): DominationState | null {
  const playerIndex = dominatingPlayerIndex(map);
  if (playerIndex === null) return null;
  return { playerIndex, rounds: previous?.playerIndex === playerIndex ? previous.rounds + 1 : 1 };
}

/** Rounds the dominating player still has to hold on. */
export function dominationRoundsLeft(state: DominationState): number {
  return Math.max(0, DOMINATION_ROUNDS - state.rounds);
}
