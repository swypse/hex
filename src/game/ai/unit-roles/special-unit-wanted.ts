import { AiStance,UnitType } from '@enums';
import { isExploredFor } from '../../map/explore';
import type { GameMap } from '../../map/map-gen';
import type { Player } from '../../players';
import { TRIBE_SPECIAL_UNIT } from '../../tribes';
import { MIN_ARMY_FOR_SPECIAL } from '../config/tuning';
import { frontierTile } from '../situation/frontier';
import type { AiSituation } from '../situation/situation';
import { builderHasWork } from './builder-has-work';

/** Whether the player has enough units besides its `special` ones to afford a helper that hardly fights. */
function armyCarriesSpecial(map: GameMap, player: Player, special: UnitType): boolean {
  return map.tiles.filter((t) => t.unit?.owner === player.index && t.unit.type !== special).length >= MIN_ARMY_FOR_SPECIAL;
}

/** Whether the tribe's special unit is worth fielding right now. */
export function specialUnitWanted(
  map: GameMap,
  player: Player,
  situation: AiSituation | undefined,
): boolean {
  const special = TRIBE_SPECIAL_UNIT[player.tribe];
  switch (special) {
    case UnitType.STORMCALLER:
      return !!situation?.navalThreat;
    case UnitType.BANNER:
      return map.tiles.filter((t) => t.unit && t.unit.owner === player.index).length >= 3;
    case UnitType.STALKER:
      return armyCarriesSpecial(map, player, special)
        && map.tiles.some((t) => !isExploredFor(t, player.index) || (t.settlement && t.settlement.owner !== player.index));
    case UnitType.TRAPPER:
      return armyCarriesSpecial(map, player, special) && map.tiles.some((t) => t.ownedBy === player.index && frontierTile(map, t, player.index));
    case UnitType.BUILDER:
      return armyCarriesSpecial(map, player, special) && builderHasWork(map, player);
    case UnitType.STUNNER:
    case UnitType.BERSERKER:
      return (situation?.enemies.length ?? 0) > 0 || situation?.stance === AiStance.WAR;
    default:
      return false;
  }
}
