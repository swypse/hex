import { RoadKind, SkillId } from '@enums';
import type { GameMap, MapTile } from '../map/map-gen';
import type { Player } from '../players';
import { hasSkill } from '../skills';
import type { Resources } from './resources';
import { hasRoad, isStoneRoad, placeRoad } from './road-kind';
import { canBuildRoadHere, roadGroundOk, villageConnectedNodes } from './roads';
import { canAffordAt, payAt, villagesJoinedBy } from './stock';

export const STONE_ROAD_COST: Resources = { wood: 5, stone: 10, money: 15, ore: 0, food: 0 };
/** Price of paving a tile that already has a regular road. */
export const STONE_ROAD_UPGRADE_COST: Resources = { wood: 0, stone: 8, money: 10, ore: 0, food: 0 };

export function stoneRoadCost(tile: MapTile): Resources {
  return hasRoad(tile) ? STONE_ROAD_UPGRADE_COST : STONE_ROAD_COST;
}

/** Whether the regular road on `tile` can be paved: the player's own road, or any road on their territory. */
export function canPaveRoadHere(tile: MapTile, player: Player): boolean {
  if (!hasRoad(tile) || isStoneRoad(tile)) return false;
  return (tile.roadOwner === player.index || tile.ownedBy === player.index) && roadGroundOk(tile, player);
}

export function canBuildStoneRoad(
  map: GameMap,
  tile: MapTile,
  player: Player,
  connectedNodes: Set<string> = villageConnectedNodes(map, player.index),
): boolean {
  if (!hasSkill(player, SkillId.STONE_ROADS)) return false;
  if (!canPaveRoadHere(tile, player) && !canBuildRoadHere(map, tile, player, connectedNodes)) return false;
  return canAffordAt(map, player, tile, stoneRoadCost(tile), villagesJoinedBy(map, player.index, tile));
}

export function buildStoneRoad(map: GameMap, tile: MapTile, player: Player): boolean {
  if (!canBuildStoneRoad(map, tile, player)) return false;
  if (!payAt(map, player, tile, stoneRoadCost(tile), villagesJoinedBy(map, player.index, tile))) return false;
  placeRoad(tile, player.index, RoadKind.STONE);
  return true;
}
