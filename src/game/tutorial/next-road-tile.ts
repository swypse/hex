import { canBuildRoadHere, villageConnectedNodes } from '../economy/roads';
import { axialKey, hexDistance, hexNeighbors, type Axial } from '../map/hex';
import type { GameMap, MapTile } from '../map/map-gen';
import { tileAt } from '../map/tile-index';
import { isIceType, isWaterType } from '../map/tile-types';
import type { Player } from '../players';

/** The first tile to pave on the shortest way from the player's road network (or another village)
 *  to the village at `target`; null when there is no way over land. */
export function nextRoadTile(map: GameMap, player: Player, target: Axial): Axial | null {
  const network = villageConnectedNodes(map, player.index);
  const own = (t: MapTile): boolean => t.settlement?.owner === player.index && hexDistance(t, target) > 0;
  // Search from the village outwards, so each step knows its neighbour towards the village.
  const queue: Axial[] = [target];
  const seen = new Set<string>([axialKey(target)]);
  for (let i = 0; i < queue.length; i++) {
    for (const n of hexNeighbors(queue[i]!)) {
      const t = tileAt(map, n.q, n.r);
      if (!t || seen.has(axialKey(t))) continue;
      seen.add(axialKey(t));
      if (own(t) || (t.roadOwner === player.index && network.has(axialKey(t)))) {
        const from = tileAt(map, queue[i]!.q, queue[i]!.r)!;
        return canBuildRoadHere(map, from, player, network) ? { q: from.q, r: from.r } : null;
      }
      const passable = !t.settlement && !isWaterType(t.terrain) && !isIceType(t.terrain)
        && canPave(t, player.index);
      if (passable) queue.push({ q: t.q, r: t.r });
    }
  }
  return null;
}

function canPave(tile: MapTile, owner: number): boolean {
  return (tile.ownedBy === null || tile.ownedBy === owner) && (!tile.unit || tile.unit.owner === owner);
}
