import { AiActionType, AiPersonalityId, OpeningStage, SkillId, UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import { openingAction } from '../src/game/ai/economy/opening-action';
import { openingStage } from '../src/game/ai/economy/opening-stage';
import { planAiActions } from '../src/game/ai/planner/plan-ai-actions';
import type { AiPlannerState } from '../src/game/ai/types/planner-state';
import type { GameMap } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import type { Player } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';
import { giveResources, makeTestMap, makeUnit, tileAt } from './helpers/test-map';

const state = (): AiPlannerState => ({ moved: new Set(), acted: new Set(), upgraded: new Set(), spawned: new Set(), built: new Set(), opened: new Set(), occupied: new Set() });

/** A level 2 capital with a warrior inside and, in its land, the given terrain on (0,1). */
function world(tribe: Tribe, terrain: TileType, over: Partial<Player> = {}): { map: GameMap; p: Player } {
  const map = makeTestMap(5);
  for (const t of map.tiles) {
    if (Math.max(Math.abs(t.q), Math.abs(t.r), Math.abs(t.q + t.r)) <= 1) {
      t.ownedBy = 0;
      t.claimedByVillage = { q: 0, r: 0 };
    }
  }
  tileAt(map, 0, 0)!.settlement = { owner: 0, level: 2, captureReady: false, capital: true };
  tileAt(map, 0, 0)!.unit = makeUnit('w', 0, UnitType.WARRIOR, 0, 0);
  tileAt(map, 0, 1)!.terrain = terrain;
  const p: Player = { index: 0, tribe, isHuman: false, name: 'ai', isActive: true, score: 0, kills: 0, skills: [], resources: { money: 30 }, personality: AiPersonalityId.BALANCED, ...over };
  giveResources(map, p, { wood: 0, stone: 0, ore: 0, food: 25 });
  return { map, p };
}

describe('ai builder opening', () => {
  it('raises a builder where other tribes learn the skill', () => {
    const forest = TileType.GrasslandForest;
    const villagers = world(Tribe.Villagers, forest);
    expect(openingAction(villagers.map, villagers.p, state())).toEqual([{ type: AiActionType.SPAWN, q: 0, r: 0, unitType: UnitType.BUILDER }]);
    const cats = world(Tribe.Cats, forest);
    expect(openingAction(cats.map, cats.p, state())).toEqual([{ type: AiActionType.OPEN_SKILL, skill: SkillId.FORESTRY }]);
  });

  it('keeps the old opening with the flag off', () => {
    const { map, p } = world(Tribe.Villagers, TileType.GrasslandForest, { aiFlags: { builderOpening: false } });
    expect(openingAction(map, p, state())).toEqual([{ type: AiActionType.OPEN_SKILL, skill: SkillId.FORESTRY }]);
  });

  it('waits for the builder instead of raising a second one', () => {
    const { map, p } = world(Tribe.Villagers, TileType.GrasslandForest);
    tileAt(map, 1, 0)!.unit = makeUnit('b', 0, UnitType.BUILDER, 1, 0);
    expect(openingAction(map, p, state())).toBeNull();
  });

  it('skips a stage the builder has no place for', () => {
    const { map, p } = world(Tribe.Villagers, TileType.GrasslandMountain);
    expect(openingStage(map, p, state())).toBe(OpeningStage.MINE);
    // Both slots taken elsewhere: no builder can ever finish the stage.
    tileAt(map, 1, 0)!.building = { kind: 'port' as never, level: 1 };
    tileAt(map, -1, 0)!.building = { kind: 'port' as never, level: 1 };
    expect(openingStage(map, p, state())).not.toBe(OpeningStage.MINE);
  });

  it('does not buy Forestry or Smithery while a builder is out', () => {
    const { map, p } = world(Tribe.Villagers, TileType.GrasslandMountain, { skills: [SkillId.CLIMBING], resources: { money: 200 } });
    tileAt(map, 1, 0)!.unit = makeUnit('b', 0, UnitType.BUILDER, 1, 0);
    const opened = planAiActions(map, p, new SeededRandom(1)).flatMap((a) => (a.type === AiActionType.OPEN_SKILL ? [a.skill] : []));
    expect(opened).not.toContain(SkillId.FORESTRY);
    expect(opened).not.toContain(SkillId.SMITHERY);
  });
});
