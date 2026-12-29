import { AiSkillStyle, UnitType } from '@enums';
import type { GameMap } from '../../map/map-gen';
import type { Player } from '../../players';
import { hasSkill } from '../../skills';
import { UNIT_SKILL } from '../../units/unit-skills';
import { skillStyleFor } from './skill-style';

/** Army each style builds: unit types with their relative shares, the signature type first. */
const STYLE_ARMY: Record<AiSkillStyle, [type: UnitType, share: number][]> = {
  [AiSkillStyle.WATER]: [[UnitType.SWORDSMAN, 2], [UnitType.WARRIOR, 1]],
  [AiSkillStyle.DEFENSE]: [[UnitType.SHIELD, 1], [UnitType.SWORDSMAN, 2]],
  [AiSkillStyle.SWORDSMAN]: [[UnitType.SWORDSMAN, 1]],
  [AiSkillStyle.KNIGHT]: [[UnitType.KNIGHT, 1], [UnitType.RIDER, 1]],
  [AiSkillStyle.RANGED]: [[UnitType.CATAPULT, 1], [UnitType.ARCHER, 1]],
};

/** The style's unlocked unit types, the one furthest below its share of the current army first. */
export function styleOffenseTypes(map: GameMap, player: Player): UnitType[] {
  const count = new Map<UnitType, number>();
  for (const t of map.tiles) if (t.unit?.owner === player.index) count.set(t.unit.type, (count.get(t.unit.type) ?? 0) + 1);
  return STYLE_ARMY[skillStyleFor(player)]
    .filter(([type]) => { const skill = UNIT_SKILL[type]; return !skill || hasSkill(player, skill); })
    .map(([type, share]) => ({ type, filled: (count.get(type) ?? 0) / share }))
    .sort((a, b) => a.filled - b.filled)
    .map((e) => e.type);
}
