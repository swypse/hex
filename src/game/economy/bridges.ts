import { type GameMap, type MapTile } from '../map/map-gen';
import { builderPrice } from './builder-discount';
import { type Player } from '../players';
import { type Resources } from './resources';
import { payAt, villagesJoinedBy } from './stock';
import { hasSkill } from '../skills';
import { isSolidGround, isWaterType } from '../map/tile-types';
import { BridgeDir, SkillId } from '@enums';
import { tileAt } from '../map/tile-index';
import { placeRoad } from './road-kind';

export const BRIDGE_COST: Resources = { wood: 10, stone: 5, money: 15, ore: 0, food: 0 };

/** Each axis is a pair of opposite hex neighbours of the water tile. */
const AXES: { dir: BridgeDir; offsets: { q: number; r: number }[] }[] = [
  { dir: BridgeDir.WE, offsets: [{ q: 1, r: 0 }, { q: -1, r: 0 }] },
  { dir: BridgeDir.NE, offsets: [{ q: 1, r: -1 }, { q: -1, r: 1 }] },
  { dir: BridgeDir.NW, offsets: [{ q: 0, r: -1 }, { q: 0, r: 1 }] },
];

/** Whether a bridge of player `owner` may rest on these two ends: both are land and at least one is the player's. */
export function areBridgeEnds(ends: (MapTile | undefined)[], owner: number): boolean {
  return ends.every((t) => t !== undefined && isSolidGround(t.terrain)) && ends.some((t) => t!.ownedBy === owner);
}

/** The direction in which player `owner` can bridge `tile`, if any. */
export function bridgeDirFor(map: GameMap, tile: MapTile, owner: number): BridgeDir | null {
  return AXES.find((axis) => areBridgeEnds(axis.offsets.map((o) => tileAt(map, tile.q + o.q, tile.r + o.r)), owner))?.dir ?? null;
}

/** The two opposite-coast neighbour offsets for a bridge direction. */
export function bridgeCoastOffsets(dir: BridgeDir): { q: number; r: number }[] {
  return AXES.find((a) => a.dir === dir)?.offsets ?? [];
}

export function hasBridge(tile: MapTile): boolean {
  return tile.bridge !== undefined && tile.bridge !== null;
}

export function canBuildBridge(map: GameMap, tile: MapTile, player: Player): boolean {
  if (!hasSkill(player, SkillId.BRIDGES)) return false;
  return canBuildBridgeHere(map, tile, player);
}

/** Water-stretch preconditions for a bridge, without requiring the Bridges
 *  skill or the money to pay for it (used by the open-Bridges hint). */
export function canBuildBridgeHere(map: GameMap, tile: MapTile, player: Player): boolean {
  return canHoldBridge(tile) && bridgeDirFor(map, tile, player.index) !== null;
}

/** An empty water tile: no building, bridge or unit. */
export function canHoldBridge(tile: MapTile): boolean {
  return isWaterType(tile.terrain) && !tile.building && !hasBridge(tile) && !tile.unit;
}

export function buildBridge(map: GameMap, tile: MapTile, player: Player): boolean {
  if (!canBuildBridge(map, tile, player)) return false;
  return payAndPlaceBridge(map, tile, player);
}

/** Places a bridge at its cost without re-validating the Bridges skill — used
 *  by the Villagers builder, whose eligibility was already checked by
 *  `canBuildBridgeHere` in `builderBuildable`. */
export function buildBridgeIgnoringSkill(map: GameMap, tile: MapTile, player: Player): boolean {
  return canBuildBridgeHere(map, tile, player) && payAndPlaceBridge(map, tile, player, builderPrice(BRIDGE_COST));
}

function payAndPlaceBridge(map: GameMap, tile: MapTile, player: Player, cost: Resources = BRIDGE_COST): boolean {
  const dir = bridgeDirFor(map, tile, player.index)!;
  // A bridge is a road node: it may be paid by the networks it connects.
  if (!payAt(map, player, tile, cost, villagesJoinedBy(map, player.index, tile))) return false;
  tile.bridge = { owner: player.index, dir };
  placeRoad(tile, player.index);
  return true;
}
