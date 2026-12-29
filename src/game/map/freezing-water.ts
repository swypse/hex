import { IcePhase } from '@enums';
import { axialKey } from './hex';
import { willFreeze } from './ice';
import type { GameMap } from './map-gen';

/** Keys of the water tiles that turn to ice next turn (drawn almost frozen); empty outside the freezing turn. */
export function freezingWater(map: GameMap, icePhase: IcePhase): Set<string> {
  if (icePhase !== IcePhase.FREEZING) return new Set();
  return new Set(map.tiles.filter((t) => willFreeze(map, t)).map(axialKey));
}
