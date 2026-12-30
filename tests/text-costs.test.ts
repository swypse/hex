import { describe, it, expect } from 'vitest';
import en from '../src/i18n/locales/en';
import ru from '../src/i18n/locales/ru';
import { BRIDGE_COST } from '../src/game/economy/bridges';
import { BUILDING_COSTS, TOWER_COST } from '../src/game/economy/buildings';
import type { Resources } from '../src/game/economy/resources';
import { STONE_BRIDGE_COST } from '../src/game/economy/stone-bridges';
import { STONE_ROAD_COST, STONE_ROAD_UPGRADE_COST } from '../src/game/economy/stone-roads';
import { WALL_COST } from '../src/game/economy/village';
import { TEMPLE_SCORES } from '../src/game/score';
import { TRIBES } from '../src/game/tribes';
import { WALL_DEFENSE } from '../src/game/units/buffs';
import { unitSpawnCost } from '../src/game/units/units';
import { SkillId, Tribe, UnitType } from '@enums';

const LOCALES: Record<string, Record<string, string>> = { en, ru };

/** Prices each skill text quotes in brackets, in the order they appear. */
const QUOTED_COSTS: Partial<Record<SkillId, Resources[]>> = {
  [SkillId.SWORDSMAN]: [unitSpawnCost(UnitType.SWORDSMAN)],
  [SkillId.SHIELDS]: [unitSpawnCost(UnitType.SHIELD)],
  [SkillId.ARCHER]: [unitSpawnCost(UnitType.ARCHER)],
  [SkillId.CATAPULT]: [unitSpawnCost(UnitType.CATAPULT)],
  [SkillId.RIDING]: [unitSpawnCost(UnitType.RIDER)],
  [SkillId.KNIGHTS]: [unitSpawnCost(UnitType.KNIGHT)],
  [SkillId.TOWER]: [TOWER_COST],
  [SkillId.DEFENSE]: [WALL_COST],
  [SkillId.SCIENCE]: [BUILDING_COSTS.university],
  [SkillId.AGRICULTURE]: [BUILDING_COSTS.farm],
  [SkillId.GRANARY]: [BUILDING_COSTS.granary],
  [SkillId.BRIDGES]: [BRIDGE_COST],
  [SkillId.STONE_BRIDGES]: [STONE_BRIDGE_COST],
  [SkillId.STONE_ROADS]: [STONE_ROAD_COST, STONE_ROAD_UPGRADE_COST],
};

/** The price in each bracket that opens with a resource, e.g. `([money:10] + [ore:2])`. */
function quotedCosts(text: string): Resources[] {
  return [...text.matchAll(/\((\[(?:money|wood|stone|ore):\d+\][^)]*)\)/g)].map(([, group]) => {
    const cost: Resources = { money: 0, wood: 0, stone: 0, ore: 0, food: 0 };
    // Upkeep may follow the price in the same bracket; the first amount of a resource is its price.
    for (const [, resource, amount] of [...group!.matchAll(/\[(\w+):(\d+)\]/g)].reverse()) {
      cost[resource as keyof Resources] = Number(amount);
    }
    return cost;
  });
}

describe.each(Object.keys(LOCALES))('prices in the %s texts match the rules', (locale) => {
  const dict = LOCALES[locale]!;
  const skillTexts = Object.values(SkillId).map((id) => [id, dict[`skill.${id}.desc`]] as const);

  it.each(skillTexts)('%s', (id, text) => {
    expect(text).toBeDefined();
    expect(quotedCosts(text!)).toEqual(QUOTED_COSTS[id] ?? []);
  });

  it.each(['help.building.temple.score', 'guide.building.temple.gives', 'guide.building.forestTemple.gives'])('temple points in %s', (key) => {
    expect(dict[key]).toContain(Object.values(TEMPLE_SCORES).join('/'));
  });

  it('wall defense', () => {
    expect(dict['skill.defense.desc']).toContain(`+${WALL_DEFENSE} `);
    expect(dict['guide.building.wall.gives']).toContain(`+${WALL_DEFENSE} `);
  });

  it('Villagers start money', () => {
    const bonus = TRIBES.find((tribe) => tribe.id === Tribe.Villagers)!.startMoneyBonus;
    expect(dict['tribe.desc.villagers']).toContain(`+${bonus} `);
  });
});
