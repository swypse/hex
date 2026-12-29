import { BridgeDir, BridgeHalf, RoadKind, SkillId } from '@enums';
import { isExploredFor } from '../map/explore';
import type { GameMap, MapTile } from '../map/map-gen';
import { tileAt } from '../map/tile-index';
import { isSolidGround } from '../map/tile-types';
import type { Player } from '../players';
import { hasSkill } from '../skills';
import { bridgeCoastOffsets, canHoldBridge } from './bridges';
import type { Resources } from './resources';
import { placeRoad } from './road-kind';
import { canAffordAt, payAt, villagesJoinedBy } from './stock';

export const STONE_BRIDGE_COST: Resources = { wood: 10, stone: 15, money: 20, ore: 0, food: 0 };

interface StoneBridgeSite {
  dir: BridgeDir;
  /** Which half `tile` becomes; `other` is the second water tile. */
  half: BridgeHalf;
  other: MapTile;
}

/** How a stone bridge with one half on `tile` would lie: two free water tiles in a line between two shores. */
export function stoneBridgeSite(map: GameMap, tile: MapTile, player: Player): StoneBridgeSite | null {
  if (!canHoldBridge(tile)) return null;
  for (const dir of Object.values(BridgeDir)) {
    for (const [i, step] of bridgeCoastOffsets(dir).entries()) {
      const at = (n: number): MapTile | undefined => tileAt(map, tile.q + step.q * n, tile.r + step.r * n);
      const [near, other, far] = [at(-1), at(1), at(2)];
      if (!near || !other || !far || !canHoldBridge(other)) continue;
      if (!isSolidGround(near.terrain) || !isSolidGround(far.terrain)) continue;
      if (![near, other, far].every((t) => isExploredFor(t, player.index))) continue;
      return { dir, half: i === 0 ? BridgeHalf.FIRST : BridgeHalf.SECOND, other };
    }
  }
  return null;
}

export function canBuildStoneBridge(map: GameMap, tile: MapTile, player: Player): boolean {
  return hasSkill(player, SkillId.STONE_BRIDGES) && stoneBridgeSite(map, tile, player) !== null;
}

/** Villages of the networks the bridge would join: they may pay for it. */
function payingVillages(map: GameMap, tile: MapTile, other: MapTile, player: Player): MapTile[] {
  return [...new Set([tile, other].flatMap((t) => villagesJoinedBy(map, player.index, t)))];
}

export function canAffordStoneBridge(map: GameMap, tile: MapTile, player: Player): boolean {
  const site = stoneBridgeSite(map, tile, player);
  return site !== null && canAffordAt(map, player, tile, STONE_BRIDGE_COST, payingVillages(map, tile, site.other, player));
}

export function buildStoneBridge(map: GameMap, tile: MapTile, player: Player): boolean {
  if (!canBuildStoneBridge(map, tile, player)) return false;
  const { dir, half, other } = stoneBridgeSite(map, tile, player)!;
  if (!payAt(map, player, tile, STONE_BRIDGE_COST, payingVillages(map, tile, other, player))) return false;
  const otherHalf = half === BridgeHalf.FIRST ? BridgeHalf.SECOND : BridgeHalf.FIRST;
  tile.bridge = { owner: player.index, dir, half };
  other.bridge = { owner: player.index, dir, half: otherHalf };
  for (const t of [tile, other]) placeRoad(t, player.index, RoadKind.STONE);
  return true;
}
