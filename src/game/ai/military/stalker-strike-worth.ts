import type { GameMap, MapTile } from '../../map/map-gen';
import { resolveCombat } from '../../units/combat';
import { isMoveStealthed } from '../../units/stalker';
import type { Unit } from '../../units/units';

/** Share of the defender's hp an ambush must take to be worth giving the stalker away. */
const AMBUSH_MIN_SHARE = 0.5;

/** Whether a stalker should strike the unit on `target`: always for a kill, from stealth also for a heavy blow. */
export function stalkerStrikeWorth(map: GameMap, stalker: Unit, target: MapTile): boolean {
  const hidden = isMoveStealthed(stalker);
  const damage = resolveCombat(map, { ...stalker, isStealthed: hidden }, target).attackerDamage;
  return damage >= target.unit!.hp * (hidden ? AMBUSH_MIN_SHARE : 1);
}
