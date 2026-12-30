import { AiActionType, BuildingKind, SkillId, UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import { wallSkillWanted, wallWanted } from '../src/game/ai/defense/wall-wanted';
import { planAiActions } from '../src/game/ai/planner/plan-ai-actions';
import type { AiPlannerState } from '../src/game/ai/types/planner-state';
import type { GameMap, MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import type { Player } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { makeUnit } from '../src/game/units/units';
import { SeededRandom } from '../src/util/random';

function player(over: Partial<Player> = {}): Player {
  return {
    index: 0, tribe: Tribe.Cats, isHuman: false, name: 'ai', isActive: true, score: 0, kills: 0, skills: [SkillId.SHIELDS, SkillId.DEFENSE],
    resources: { wood: 0, stone: 0, money: 30, ore: 0, food: 0 }, ...over,
  };
}

const state = (): AiPlannerState => ({ moved: new Set(), acted: new Set(), upgraded: new Set(), spawned: new Set(), built: new Set(), opened: new Set(), occupied: new Set() });

/** A village at the centre with a shield inside and `enemies` warriors two or more hexes east of it. */
function world(enemies: number): { map: GameMap; village: MapTile } {
  const tiles: MapTile[] = [];
  for (let q = -6; q <= 6; q++) for (let r = -6; r <= 6; r++) if (Math.abs(q + r) <= 6) {
    tiles.push({ q, r, terrain: TileType.GrasslandLand, settlement: null, unit: null, ownedBy: null, claimedByVillage: null, building: null, exploredBy: [0, 1] });
  }
  const at = (q: number, r: number): MapTile => tiles.find((t) => t.q === q && t.r === r)!;
  const village = at(0, 0);
  village.ownedBy = 0;
  village.settlement = { owner: 0, level: 2, captureReady: false, stock: { wood: 0, stone: 20, ore: 5, food: 20 } };
  village.unit = makeUnit(0, UnitType.SHIELD, 0, 0);
  for (const [q, r] of [[3, 0], [3, -1], [4, -1]].slice(0, enemies)) at(q!, r!).unit = makeUnit(1, UnitType.WARRIOR, q!, r!);
  return { map: { radius: 6, tiles, spawns: [] }, village };
}

describe('ai walls', () => {
  it('walls a garrisoned village with 2+ enemies near it', () => {
    const two = world(2);
    expect(wallWanted(two.map, player(), two.village, state())).toBe(true);
    const one = world(1);
    expect(wallWanted(one.map, player(), one.village, state())).toBe(false);
  });

  it('needs a unit inside, the skill, the money and no wall yet', () => {
    const { map, village } = world(3);
    expect(wallWanted(map, player({ skills: [SkillId.SHIELDS] }), village, state())).toBe(false);
    expect(wallWanted(map, player({ resources: { wood: 0, stone: 0, money: 19, ore: 0, food: 0 } }), village, state())).toBe(false);
    village.settlement!.wall = true;
    expect(wallWanted(map, player(), village, state())).toBe(false);
    village.settlement!.wall = false;
    village.unit = null;
    expect(wallWanted(map, player(), village, state())).toBe(false);
  });

  it('learns Defense for a pressed garrison once Shields are open', () => {
    const { map } = world(2);
    expect(wallSkillWanted(map, player({ skills: [SkillId.SHIELDS] }))).toBe(true);
    expect(wallSkillWanted(map, player({ skills: [] }))).toBe(false);
    expect(wallSkillWanted(map, player())).toBe(false);
    expect(wallSkillWanted(world(1).map, player({ skills: [SkillId.SHIELDS] }))).toBe(false);
  });

  it('can be switched off', () => {
    const { map, village } = world(3);
    expect(wallWanted(map, player({ aiFlags: { walls: false } }), village, state())).toBe(false);
  });

  it('plans one wall for the pressed village, before a tower', () => {
    const { map } = world(3);
    const actions = planAiActions(map, player({ skills: [SkillId.SHIELDS, SkillId.DEFENSE, SkillId.TOWER] }), new SeededRandom(1));
    const wall = actions.findIndex((a) => a.type === AiActionType.BUILD_WALL);
    const tower = actions.findIndex((a) => a.type === AiActionType.BUILD && a.kind === BuildingKind.TOWER);
    expect(actions.filter((a) => a.type === AiActionType.BUILD_WALL)).toHaveLength(1);
    expect(tower === -1 || wall < tower).toBe(true);
  });
});
