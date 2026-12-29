import { describe, expect, it } from 'vitest';
import { AiSkillStyle, SkillId, Tribe, UnitType } from '@enums';
import { skillStyleFor, styleAllowsSkill } from '@/game/ai/config/skill-style';
import { styleOffenseTypes } from '@/game/ai/config/style-army';
import { buildPlayers, type Player } from '@/game/players';
import { SeededRandom } from '@/util/random';
import { makeTestMap, makeUnit, tileAt } from './helpers/test-map';

/** A player whose name draws the wanted tech style. */
function playerOf(style: AiSkillStyle): Player {
  const p = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1))[0]!;
  for (let i = 0; skillStyleFor(p) !== style; i++) p.name = `Player ${i}`;
  return p;
}

describe('style army', () => {
  it('offers only unlocked types, and defense fills up with swordsmen behind its shields', () => {
    const map = makeTestMap(3);
    const p = playerOf(AiSkillStyle.DEFENSE);
    p.skills = [SkillId.SHIELDS];
    expect(styleOffenseTypes(map, p)).toEqual([UnitType.SHIELD]);
    p.skills.push(SkillId.SWORDSMAN);
    tileAt(map, 0, 0)!.unit = makeUnit('s', p.index, UnitType.SHIELD, 0, 0);
    expect(styleOffenseTypes(map, p)[0]).toBe(UnitType.SWORDSMAN);
    tileAt(map, 1, 0)!.unit = makeUnit('a', p.index, UnitType.SWORDSMAN, 1, 0);
    tileAt(map, 2, 0)!.unit = makeUnit('b', p.index, UnitType.SWORDSMAN, 2, 0);
    tileAt(map, 0, 1)!.unit = makeUnit('c', p.index, UnitType.SWORDSMAN, 0, 1);
    expect(styleOffenseTypes(map, p)[0]).toBe(UnitType.SHIELD);
  });

  it('lets water and defense learn Swordsman, but not ranged', () => {
    expect(styleAllowsSkill(playerOf(AiSkillStyle.WATER), SkillId.SWORDSMAN)).toBe(true);
    expect(styleAllowsSkill(playerOf(AiSkillStyle.DEFENSE), SkillId.SWORDSMAN)).toBe(true);
    expect(styleAllowsSkill(playerOf(AiSkillStyle.RANGED), SkillId.SWORDSMAN)).toBe(false);
  });
});
