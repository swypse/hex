import { UnitFacing } from '@enums';

/** The side a unit at screen x `fromX` turns to when it moves or strikes toward `toX`; straight up or down it keeps `current`. */
export function facingToward(fromX: number, toX: number, current: UnitFacing): UnitFacing {
  if (Math.abs(toX - fromX) < 0.5) return current;
  return toX < fromX ? UnitFacing.LEFT : UnitFacing.RIGHT;
}
