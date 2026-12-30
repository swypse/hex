import { AiActionType, BuildingKind, SkillId, UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import { MIN_ARMY_FOR_SPECIAL, TRAP_ENEMY_RADIUS } from '../src/game/ai/config/tuning';
import { BUILDER_WORK_PATTERN } from '../src/game/ai/patterns/unit-role/builder-work';
import { TRAPPER_LAY_PATTERN } from '../src/game/ai/patterns/unit-role/trapper-lay';
import type { AiPlannerState } from '../src/game/ai/types/planner-state';
import { specialUnitWanted } from '../src/game/ai/unit-roles/special-unit-wanted';
import type { GameMap } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import type { Player } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';
import { giveResources, makeTestMap, makeUnit, tileAt } from './helpers/test-map';

const player = (tribe: Tribe): Player => ({ index: 0, tribe, isHuman: false, name: 'ai', isActive: true, score: 0, kills: 0, skills: [], resources: { money: 30 } });

const state = (): AiPlannerState => ({ moved: new Set(), acted: new Set(), upgraded: new Set(), spawned: new Set(), built: new Set(), opened: new Set(), occupied: new Set() });

/** Own land around the centre with unexplored ground beyond it (a frontier), and an enemy village far away. */
function world(warriors: number, special?: UnitType): GameMap {
  const map = makeTestMap(6);
  for (const t of map.tiles) {
    if (Math.max(Math.abs(t.q), Math.abs(t.r), Math.abs(t.q + t.r)) <= 1) t.ownedBy = 0;
  }
  tileAt(map, 2, 0)!.exploredBy = [1];
  tileAt(map, -6, 0)!.settlement = { owner: 1, level: 1, captureReady: false };
  for (let i = 0; i < warriors; i++) tileAt(map, i - 3, 3)!.unit = makeUnit(`w${i}`, 0, UnitType.WARRIOR, i - 3, 3);
  if (special) tileAt(map, 1, 0)!.unit = makeUnit('special', 0, special, 1, 0);
  return map;
}

describe('ai special units', () => {
  it.each([[Tribe.Cats, UnitType.STALKER], [Tribe.Forest, UnitType.TRAPPER]])('tribe %s raises its %s only behind a real army', (tribe, special) => {
    expect(specialUnitWanted(world(MIN_ARMY_FOR_SPECIAL - 1), player(tribe), undefined)).toBe(false);
    expect(specialUnitWanted(world(MIN_ARMY_FOR_SPECIAL), player(tribe), undefined)).toBe(true);
    // The special unit itself does not count.
    expect(specialUnitWanted(world(MIN_ARMY_FOR_SPECIAL - 1, special), player(tribe), undefined)).toBe(false);
  });

  describe('builder', () => {
    /** The world with an own village of `level` at the centre, a mountain in its land, and Smithery already open. */
    const builderWorld = (warriors: number, level: number, mountain = true): { map: GameMap; p: Player } => {
      const map = world(warriors);
      for (const t of map.tiles) if (t.ownedBy === 0) t.claimedByVillage = { q: 0, r: 0 };
      tileAt(map, 0, 0)!.settlement = { owner: 0, level, captureReady: false, capital: true };
      if (mountain) tileAt(map, 0, 1)!.terrain = TileType.GrasslandMountain;
      return { map, p: { ...player(Tribe.Villagers), skills: [SkillId.CLIMBING, SkillId.SMITHERY] } };
    };

    it('is raised behind a real army while there is something to build', () => {
      const few = builderWorld(MIN_ARMY_FOR_SPECIAL - 1, 2);
      expect(specialUnitWanted(few.map, few.p, undefined)).toBe(false);
      const enough = builderWorld(MIN_ARMY_FOR_SPECIAL, 2);
      expect(specialUnitWanted(enough.map, enough.p, undefined)).toBe(true);
      const noSite = builderWorld(MIN_ARMY_FOR_SPECIAL, 2, false);
      expect(specialUnitWanted(noSite.map, noSite.p, undefined)).toBe(false);
    });

    it('is not raised when every building slot is taken', () => {
      const { map, p } = builderWorld(MIN_ARMY_FOR_SPECIAL, 1);
      tileAt(map, 1, 0)!.building = { kind: BuildingKind.PORT, level: 1 };
      expect(specialUnitWanted(map, p, undefined)).toBe(false);
    });

    it('builds a university without Science', () => {
      const { map, p } = builderWorld(0, 5, false);
      p.resources.money = 60;
      giveResources(map, p, { stone: 20, ore: 10 });
      tileAt(map, 1, 0)!.unit = makeUnit('b', 0, UnitType.BUILDER, 1, 0);
      const action = BUILDER_WORK_PATTERN.evaluate({ map, player: p, rng: new SeededRandom(1), state: state() })?.[0];
      expect(action).toMatchObject({ type: AiActionType.BUILDER_BUILD, kind: BuildingKind.UNIVERSITY });
    });
  });

  it('lays traps only where an enemy is near', () => {
    const lay = (enemyAt: number): AiActionType | undefined => {
      const map = world(0, UnitType.TRAPPER);
      tileAt(map, enemyAt, 0)!.unit = makeUnit('e', 1, UnitType.WARRIOR, enemyAt, 0);
      const p = player(Tribe.Forest);
      tileAt(map, 0, 0)!.settlement = { owner: 0, level: 1, captureReady: false, capital: true };
      giveResources(map, p, { ore: 5 });
      return TRAPPER_LAY_PATTERN.evaluate({ map, player: p, rng: new SeededRandom(1), state: state() })?.[0]?.type;
    };
    expect(lay(1 + TRAP_ENEMY_RADIUS)).toBe(AiActionType.TRAP);
    expect(lay(1 + TRAP_ENEMY_RADIUS + 2)).not.toBe(AiActionType.TRAP);
  });
});
