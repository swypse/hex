import { UnitType } from '@enums';

/** Defense a shield gains (damage reduction points, like a wall) when a mounted unit attacks it: ×2 in the open. */
export const SHIELD_CAVALRY_DEFENSE = 10;

export function isCavalry(type: UnitType): boolean {
  return type === UnitType.RIDER || type === UnitType.KNIGHT;
}

/** Extra damage reduction of a `defender` type attacked by an `attacker` type (land units only). */
export function cavalryDefense(attacker: UnitType, defender: UnitType): number {
  return defender === UnitType.SHIELD && isCavalry(attacker) ? SHIELD_CAVALRY_DEFENSE : 0;
}
