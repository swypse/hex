import { BridgeHalf } from '@enums';
import type { Axial } from '../map/hex';
import type { Bridge, GameMap, MapTile } from '../map/map-gen';
import { tileAt } from '../map/tile-index';
import { bridgeCoastOffsets } from './bridges';
import { removeRoad } from './road-kind';

/** The step from this half of a stone bridge to the other one; null for a one-tile bridge. */
function otherHalfOffset(bridge: Bridge): Axial | null {
  if (!bridge.half) return null;
  return bridgeCoastOffsets(bridge.dir)[bridge.half === BridgeHalf.FIRST ? 0 : 1] ?? null;
}

/** Where the other half of the stone bridge on `tile` stands; null when there is none. */
export function otherBridgeHalf(tile: MapTile): Axial | null {
  const step = tile.bridge ? otherHalfOffset(tile.bridge) : null;
  return step && { q: tile.q + step.q, r: tile.r + step.r };
}

/** The two cells the bridge on `tile` leads to. */
export function bridgeShores(tile: MapTile): Axial[] {
  if (!tile.bridge) return [];
  const step = otherHalfOffset(tile.bridge);
  if (!step) return bridgeCoastOffsets(tile.bridge.dir).map((o) => ({ q: tile.q + o.q, r: tile.r + o.r }));
  return [
    { q: tile.q - step.q, r: tile.r - step.r },
    { q: tile.q + 2 * step.q, r: tile.r + 2 * step.r },
  ];
}

/** Removes the bridge on `tile` with its road, both halves of a stone one. Returns the other half's tile. */
export function removeBridge(map: GameMap, tile: MapTile): MapTile | null {
  const at = otherBridgeHalf(tile);
  const other = (at && tileAt(map, at.q, at.r)) ?? null;
  for (const t of [tile, other]) {
    if (!t) continue;
    t.bridge = null;
    removeRoad(t);
  }
  return other;
}
