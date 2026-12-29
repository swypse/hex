import { DominationStake } from '@enums';
import { DOMINATION_LEAD, dominatingPlayerIndex } from '../../domination';
import type { GameMap } from '../../map/map-gen';

/** What the domination victory means for the player right now. */
export function dominationStake(map: GameMap, playerIndex: number): DominationStake {
  const leader = dominatingPlayerIndex(map);
  if (leader === playerIndex) return DominationStake.LEADING;
  if (leader !== null) return DominationStake.THREATENED;
  return oneCaptureShort(map, playerIndex) ? DominationStake.CLOSE : DominationStake.NONE;
}

/** Whether taking one more village from the strongest rival would start a streak (and not already end the game). */
function oneCaptureShort(map: GameMap, playerIndex: number): boolean {
  const counts = new Map<number, number>();
  let total = 0;
  for (const t of map.tiles) {
    const owner = t.settlement?.owner;
    if (owner === null || owner === undefined) continue;
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
    total += 1;
  }
  const own = (counts.get(playerIndex) ?? 0) + 1;
  counts.delete(playerIndex);
  const [first = 0, second = 0] = [...counts.values()].sort((a, b) => b - a);
  return total > own && own * 2 > total && own - Math.max(first - 1, second) >= DOMINATION_LEAD;
}
