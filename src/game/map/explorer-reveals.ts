import { axialKey, hexDistance, type Axial } from './hex';
import { explorerScout } from './explorer-scout';
import type { GameMap, MapTile } from './map-gen';
import { sightRadius } from './sight-radius';
import { tileAt } from './tile-index';

/** Cells the explorer bonus uncovers at each stop of its walk (`stops[0]` is the start), out of
 *  `hidden`: a walked cell when the scout steps on it, any other when the scout first sees it. */
export function explorerReveals(map: GameMap, stops: Axial[], playerIndex: number, hidden: Set<string>): MapTile[][] {
  const walked = new Set(stops.map(axialKey));
  const left = new Set(hidden);
  return stops.map((stop) => {
    const center = tileAt(map, stop.q, stop.r);
    if (!center) return [];
    const radius = sightRadius(explorerScout(playerIndex, stop), center);
    const own = axialKey(stop);
    const out = map.tiles.filter((t) => {
      const k = axialKey(t);
      return left.has(k) && hexDistance(t, stop) <= radius && (k === own || !walked.has(k));
    });
    for (const t of out) left.delete(axialKey(t));
    return out;
  });
}
