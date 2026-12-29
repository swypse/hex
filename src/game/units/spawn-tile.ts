import { SkillId } from '@enums';
import { isTower } from '../economy/buildings';
import { hexNeighbors } from '../map/hex';
import type { GameMap, MapTile } from '../map/map-gen';
import { tileAt } from '../map/tile-index';
import { isIceType, isMountainType, isWaterType } from '../map/tile-types';
import type { Player } from '../players';
import { hasSkill } from '../skills';
import { tileMoveCost } from './movement-cost';

/** Where a unit raised by `village` appears: the village itself, or, while the player's own unit
 *  stands there, a free land cell of the player next to it (cells without a building first, then the easiest to leave). */
export function spawnTileFor(map: GameMap, village: MapTile, player: Player): MapTile | null {
  if (!village.unit) return village;
  if (village.unit.owner !== player.index) return null;
  const climbs = hasSkill(player, SkillId.CLIMBING);
  let best: MapTile | null = null;
  let bestCost = Infinity;
  for (const n of hexNeighbors(village)) {
    const t = tileAt(map, n.q, n.r);
    if (!t || t.ownedBy !== player.index || t.unit || t.settlement || t.fire || isTower(t.building)) continue;
    if (isWaterType(t.terrain) || isIceType(t.terrain) || (isMountainType(t.terrain) && !climbs)) continue;
    const cost = tileMoveCost(map, t, player.index) + (t.building ? BUILDING_COST : 0);
    if (cost < bestCost) {
      best = t;
      bestCost = cost;
    }
  }
  return best;
}

/** Ranks every cell with a building after the ones without. */
const BUILDING_COST = 1000;
