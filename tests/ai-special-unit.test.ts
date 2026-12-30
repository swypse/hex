import { AiActionType, UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import { MIN_ARMY_FOR_SPECIAL, TRAP_ENEMY_RADIUS } from '../src/game/ai/config/tuning';
import { TRAPPER_LAY_PATTERN } from '../src/game/ai/patterns/unit-role/trapper-lay';
import type { AiPlannerState } from '../src/game/ai/types/planner-state';
import { specialUnitWanted } from '../src/game/ai/unit-roles/special-unit-wanted';
import type { GameMap } from '../src/game/map/map-gen';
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
