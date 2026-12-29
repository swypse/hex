import { UnitType } from '@enums';
import { shipAttackDistance } from '../units/ship';
import type { Unit } from '../units/units';
import type { MapTile } from './map-gen';
import { isMountainType } from './tile-types';

/** Hexes around `center` that `unit` explores when it visits that cell: at least the
 *  surrounding ring, two from a mountain. */
export function sightRadius(unit: Unit, center: Pick<MapTile, 'terrain'>): number {
  const base = unit.shipLevel !== undefined ? shipAttackDistance(unit) : unit.type === UnitType.CATAPULT ? 1 : unit.attackDistance;
  return Math.max(base, isMountainType(center.terrain) ? 2 : 1);
}
