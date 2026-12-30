import { SkillId } from '@enums';
import { tileHasUniversity } from '../economy/village';
import type { GameMap, MapTile } from '../map/map-gen';
import type { Player } from '../players';
import { hasSkill } from '../skills';
import { HEAL_AMOUNT, MEDICINE_HEAL_BONUS } from './units';

/** Hp a heal gives a unit of `owner` standing on `tile`: Medicine adds more on the tiles of a village with a university. */
export function healAmountAt(map: GameMap, owner: Player | undefined, tile: MapTile | undefined | null): number {
  if (!owner || !tile || !hasSkill(owner, SkillId.MEDICINE) || !tileHasUniversity(map, tile)) return HEAL_AMOUNT;
  return HEAL_AMOUNT + MEDICINE_HEAL_BONUS;
}
