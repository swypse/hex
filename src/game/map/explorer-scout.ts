import { UnitType } from '@enums';
import { makeUnit, type Unit } from '../units/units';
import type { Axial } from './hex';

/** The ghost warrior that walks the explorer bonus's path; it is never on the map. */
export function explorerScout(playerIndex: number, at: Axial): Unit {
  return makeUnit(playerIndex, UnitType.WARRIOR, at.q, at.r, { id: '__explorer__' });
}
