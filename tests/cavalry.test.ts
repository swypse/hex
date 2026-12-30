import { UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import { strike, statsFor } from '../src/game/balance/balance';
import { attackersForTile } from '../src/game/ai/military/gang-attack';
import { HUNT_IDLE_ENEMY_PATTERN } from '../src/game/ai/patterns/unit-role/hunt-idle-enemy';
import type { AiPatternContext } from '../src/game/ai/patterns/pattern-types';
import type { AiPlannerState } from '../src/game/ai/types/planner-state';
import type { GameMap, MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { chooseBestAttack, counterDamageTo, resolveCombat } from '../src/game/units/combat';
import type { Player } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { unitTypeFeatureLines } from '../src/game/units/unit-descriptions';
import { makeUnit, unitMaxHp, type Unit } from '../src/game/units/units';

const tile = (q: number, r: number, unit: Unit | null = null): MapTile => ({
  q, r, terrain: TileType.GrasslandLand, settlement: null, unit, ownedBy: null, claimedByVillage: null, building: null, exploredBy: [0, 1],
});

/** `attacker` at the centre (player 0), `defenders` (player 1) on the cells around it. */
function world(attacker: UnitType, ...defenders: UnitType[]): { map: GameMap; unit: Unit; targets: MapTile[] } {
  const unit = makeUnit(0, attacker, 0, 0);
  const cells = [[1, 0], [0, 1], [-1, 0]];
  const targets = defenders.map((type, i) => tile(cells[i]![0]!, cells[i]![1]!, makeUnit(1, type, cells[i]![0]!, cells[i]![1]!)));
  return { map: { radius: 3, tiles: [tile(0, 0, unit), ...targets], spawns: [] }, unit, targets };
}

const hit = (attacker: UnitType, defender: UnitType): { attackerDamage: number; counterDamage: number } => {
  const { map, unit, targets } = world(attacker, defender);
  return resolveCombat(map, unit, targets[0]!);
};

describe('shields stop cavalry', () => {
  it('doubles the defense of a shield in the open against a knight and a rider', () => {
    expect(hit(UnitType.KNIGHT, UnitType.SHIELD)).toEqual({ attackerDamage: 28, counterDamage: 31 });
    expect(hit(UnitType.RIDER, UnitType.SHIELD)).toEqual({ attackerDamage: 12, counterDamage: 39 });
  });

  it('gives a shield nothing extra against infantry', () => {
    expect(hit(UnitType.WARRIOR, UnitType.SHIELD)).toEqual({ attackerDamage: 15, counterDamage: 30 });
  });

  it('gives other units nothing extra against a knight', () => {
    expect(hit(UnitType.KNIGHT, UnitType.WARRIOR).attackerDamage).toBe(45);
  });

  it('adds to a village wall instead of multiplying it', () => {
    const { map, unit, targets } = world(UnitType.KNIGHT, UnitType.SHIELD);
    targets[0]!.settlement = { owner: 1, level: 2, captureReady: false, wall: true };
    // 20 defense x (1 + (15 + 10) / 10) = 70 against 38
    expect(resolveCombat(map, unit, targets[0]!).attackerDamage).toBe(Math.round((38 / 108) * 38 * 1.5));
  });

  it('does not apply when either side is aboard a ship', () => {
    const attackerAtSea = world(UnitType.KNIGHT, UnitType.SHIELD);
    const base = world(UnitType.KNIGHT, UnitType.SHIELD);
    base.unit.type = UnitType.SWORDSMAN; // not mounted, same attack
    base.unit.hp = unitMaxHp(base.unit);
    attackerAtSea.unit.shipLevel = 1;
    base.unit.shipLevel = 1;
    expect(resolveCombat(attackerAtSea.map, attackerAtSea.unit, attackerAtSea.targets[0]!).counterDamage)
      .toBe(resolveCombat(base.map, base.unit, base.targets[0]!).counterDamage);
  });

  it('the balance simulator uses the same numbers', () => {
    const s = strike(UnitType.KNIGHT, UnitType.SHIELD, statsFor(UnitType.KNIGHT), statsFor(UnitType.SHIELD), 70, 80, { distance: 1 });
    expect({ attackerDamage: s.dmg, counterDamage: s.counter }).toEqual(hit(UnitType.KNIGHT, UnitType.SHIELD));
  });

  it('a shield that holds its ground outlasts a knight but not a swordsman', () => {
    /** HP left on both sides after `attacker` strikes a passive shield until one of them falls. */
    const siege = (attacker: UnitType): { attacker: number; shield: number } => {
      const { map, unit, targets } = world(attacker, UnitType.SHIELD);
      const shield = targets[0]!.unit!;
      while (unit.hp > 0 && shield.hp > 0) {
        const { attackerDamage, counterDamage } = resolveCombat(map, unit, targets[0]!);
        shield.hp -= attackerDamage;
        if (shield.hp > 0) unit.hp -= counterDamage;
      }
      return { attacker: unit.hp, shield: shield.hp };
    };
    expect(siege(UnitType.KNIGHT).shield).toBeGreaterThan(0);
    expect(siege(UnitType.SWORDSMAN).attacker).toBeGreaterThan(0);
  });
});

describe('ai cavalry', () => {
  it('attacks another unit rather than a healthy shield', () => {
    const { map, unit, targets } = world(UnitType.KNIGHT, UnitType.SHIELD, UnitType.SWORDSMAN);
    expect(chooseBestAttack(map, unit, 0)).toBe(targets[1]);
  });

  it('does not charge a lone healthy shield', () => {
    for (const type of [UnitType.KNIGHT, UnitType.RIDER]) {
      const { map, unit } = world(type, UnitType.SHIELD);
      expect(chooseBestAttack(map, unit, 0)).toBeNull();
    }
  });

  it('finishes off a shield its hit really kills, not one it only seems to kill', () => {
    const { map, unit, targets } = world(UnitType.KNIGHT, UnitType.SHIELD);
    const shield = targets[0]!.unit!;
    shield.hp = 38;
    const { attackerDamage } = resolveCombat(map, unit, targets[0]!);
    expect(chooseBestAttack(map, unit, 0)).toBe(attackerDamage >= shield.hp ? targets[0] : null);
    shield.hp = 10;
    expect(counterDamageTo(map, unit, targets[0]!)).toBe(0);
    expect(chooseBestAttack(map, unit, 0)).toBe(targets[0]);
  });

  const player: Player = { index: 0, tribe: Tribe.Sand, isHuman: false, name: 'ai', isActive: true, score: 0, kills: 0, skills: [], resources: { wood: 0, stone: 0, money: 0, ore: 0, food: 0 } };
  const state = (): AiPlannerState => ({ moved: new Set(), acted: new Set(), upgraded: new Set(), spawned: new Set(), built: new Set(), opened: new Set(), occupied: new Set() });

  /** A full-HP enemy shield at the centre with own units of `types` around it. */
  function gang(...types: UnitType[]): UnitType[] {
    const cells = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const shield = tile(0, 0, makeUnit(1, UnitType.SHIELD, 0, 0));
    const own = types.map((type, i) => tile(cells[i]![0]!, cells[i]![1]!, makeUnit(0, type, cells[i]![0]!, cells[i]![1]!)));
    return attackersForTile({ radius: 3, tiles: [shield, ...own], spawns: [] }, player, shield, state()).map((a) => a.unit.type);
  }

  it('keeps knights out of a group attack that would not kill the shield', () => {
    expect(gang(UnitType.KNIGHT, UnitType.WARRIOR)).toEqual([UnitType.WARRIOR]);
  });

  it('lets knights join a group attack that kills the shield', () => {
    expect(gang(UnitType.KNIGHT, UnitType.KNIGHT, UnitType.KNIGHT)).toHaveLength(3);
  });

  it('does not hunt a healthy shield', () => {
    const { map, targets } = world(UnitType.KNIGHT, UnitType.SHIELD);
    const situation = { enemies: [{ tile: targets[0]!, unit: targets[0]!.unit! }] };
    expect(HUNT_IDLE_ENEMY_PATTERN.evaluate({ map, player, state: state(), situation } as unknown as AiPatternContext)).toBeNull();
  });
});

describe('help texts', () => {
  it('tell about the bonus on the shield and on both mounted units', () => {
    for (const type of [UnitType.SHIELD, UnitType.RIDER, UnitType.KNIGHT]) {
      expect(unitTypeFeatureLines(type).some((line) => /\+10 defense/.test(line)), type).toBe(true);
    }
  });
});
