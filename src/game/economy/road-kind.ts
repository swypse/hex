import { RoadKind } from '@enums';
import type { MapTile } from '../map/map-gen';

export function hasRoad(tile: Pick<MapTile, 'roadOwner'>): boolean {
  return tile.roadOwner !== null && tile.roadOwner !== undefined;
}

export function isStoneRoad(tile: Pick<MapTile, 'roadOwner' | 'roadKind'>): boolean {
  return hasRoad(tile) && tile.roadKind === RoadKind.STONE;
}

/** Puts a road of `owner` on the tile, replacing the one that is there. */
export function placeRoad(tile: MapTile, owner: number, kind: RoadKind = RoadKind.PLAIN): void {
  tile.roadOwner = owner;
  if (kind === RoadKind.PLAIN) delete tile.roadKind;
  else tile.roadKind = kind;
}

export function removeRoad(tile: MapTile): void {
  tile.roadOwner = null;
  delete tile.roadKind;
}
