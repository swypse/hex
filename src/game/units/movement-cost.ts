import { RoadKind, Season } from '@enums';
import { Biome } from '../map/biomes';
import { axialKey, hexNeighbors } from '../map/hex';
import { type GameMap, type MapTile } from '../map/map-gen';
import { tileAt } from '../map/tile-index';
import { isForestType, isMountainType, isWaterType } from '../map/tile-types';
import { waterRouteEdges } from '../economy/water-roads';
import { stormOverTile, WEATHER_RULES } from '../weather/weather';

/** Move-points cost to LEAVE a tile of each terrain kind. Land also covers
 *  village/settlement tiles; settlements never reduce the base cost. */
export const TILE_MOVE_COST = { land: 10, water: 10, forest: 14, mountain: 20 };

/** Winter forest cost outside the desert: snowed-in woods are as easy to cross as open land. */
const WINTER_FOREST_MOVE_COST = 10;

/** Cost to leave a forest tile: cheaper in winter, except in the desert. */
function forestMoveCost(map: GameMap, tile: MapTile): number {
  return map.season === Season.WINTER && tile.biome !== Biome.Desert ? WINTER_FOREST_MOVE_COST : TILE_MOVE_COST.forest;
}

/** Keys of water tiles that form a port water route (components holding two
 *  or more of a player's own ports). Computed once per reachability query. */
export function waterRouteKeys(map: GameMap): Set<string> {
  return new Set(waterRouteEdges(map).keys());
}

const WATER_ROUTE_MOVE_DIVISOR = 2;
/** How many times cheaper it is to leave a tile over a road of each kind. */
const ROAD_MOVE_DIVISOR: Record<RoadKind, number> = { [RoadKind.PLAIN]: 2, [RoadKind.STONE]: 3 };

function ownRoadDivisor(tile: MapTile | undefined, owner: number): number {
  return tile?.roadOwner === owner ? ROAD_MOVE_DIVISOR[tile.roadKind ?? RoadKind.PLAIN] : 1;
}

/** An own village is as easy to leave as the best own road next to it. */
function villageDivisor(map: GameMap, tile: MapTile, owner: number): number {
  if (tile.settlement?.owner !== owner) return 1;
  return Math.max(...hexNeighbors(tile).map((n) => ownRoadDivisor(tileAt(map, n.q, n.r), owner)));
}

/** Move-points cost to leave `tile` for a unit of `owner`. Cost is halved
 *  (rounded down) only for the owner: on own roads, own port water-route
 *  tiles, and own villages next to an own road; a stone road divides it by 3.
 *  `waterKeys` is the precomputed `waterRouteKeys(map)` when available. */
export function tileMoveCost(
  map: GameMap,
  tile: MapTile,
  owner: number,
  waterKeys?: Set<string>,
): number {
  const base = isWaterType(tile.terrain)
    ? TILE_MOVE_COST.water
    : isMountainType(tile.terrain)
      ? TILE_MOVE_COST.mountain
      : isForestType(tile.terrain)
        ? forestMoveCost(map, tile)
        : TILE_MOVE_COST.land;
  // Leaving a water tile inside a storm costs more move points.
  const cost = stormOverTile(map, tile) ? base * WEATHER_RULES.storm.moveCostFactor : base;
  const waterRoute = isWaterType(tile.terrain) && tile.ownedBy === owner && waterKeys?.has(axialKey(tile));
  const divisor = Math.max(waterRoute ? WATER_ROUTE_MOVE_DIVISOR : 1, ownRoadDivisor(tile, owner), villageDivisor(map, tile, owner));
  return Math.floor(cost / divisor);
}