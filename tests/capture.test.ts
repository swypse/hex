import { describe, it, expect } from 'vitest';
import { type GameMap, type MapTile, type Settlement } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { type Unit } from '../src/game/units/units';
import { captureVillage, setCaptureReady, villageIncome, villageIncomeTotal } from '../src/game/economy/capture';
import { UnitType } from '@enums';

function makeTile(
  q: number,
  r: number,
  settlement: Settlement | null = null,
  unit: Unit | null = null,
): MapTile {
  return { q, r, terrain: TileType.GrasslandLand, settlement, unit, ownedBy: settlement ? settlement.owner : null, claimedByVillage: null, building: null };
}

function makeUnit(id: string, owner: number, q: number, r: number): Unit {
  return { id, owner, type: UnitType.WARRIOR, q, r, hasMoved: true, hasAttacked: false, hasHealed: false, hp: 5, attack: 2, attackDistance: 1, spawnVillage: { q: 99, r: 99 } };
}

function makeRoadTile(q: number, r: number, owner: number): MapTile {
  return { q, r, terrain: TileType.GrasslandLand, settlement: null, unit: null, ownedBy: owner, claimedByVillage: null, building: null, roadOwner: owner };
}

describe('setCaptureReady', () => {
  it('sets and clears the flag', () => {
    const tile = makeTile(0, 0, { owner: 1, level: 1, captureReady: false });
    setCaptureReady(tile, true);
    expect(tile.settlement!.captureReady).toBe(true);
  });
});

describe('captureVillage', () => {
  it('transfers ownership and territory, re-links the capturer', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const village = makeTile(0, 0, { owner: 1, level: 1, captureReady: true });
    village.ownedBy = 1;
    village.claimedByVillage = { q: 0, r: 0 };
    const capturer = makeUnit('c', 0, 0, 0);
    village.unit = capturer;
    const territory = makeTile(1, 0);
    territory.ownedBy = 1;
    territory.claimedByVillage = { q: 0, r: 0 };
    map.tiles.push(village, territory);
    const result = captureVillage(map, village, capturer);
    expect(village.settlement!.owner).toBe(0);
    expect(village.ownedBy).toBe(0);
    expect(territory.ownedBy).toBe(0);
    expect(capturer.spawnVillage).toEqual({ q: 0, r: 0 });
    expect(result.ownerDied).toBe(true);
  });

  it('marks the previous owner inactive when it was their last village', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const village = makeTile(0, 0, { owner: 1, level: 1, captureReady: true });
    village.unit = makeUnit('c', 0, 0, 0);
    const leftover = makeTile(2, 0, null, makeUnit('l', 1, 2, 0));
    map.tiles.push(village, leftover);
    const result = captureVillage(map, village, village.unit!);
    expect(result.ownerDied).toBe(true);
    expect(leftover.unit).toBeNull();
  });

  it('transfers only the captured village territory, not other villages of the same owner', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const captured = makeTile(0, 0, { owner: 1, level: 1, captureReady: true });
    captured.ownedBy = 1;
    captured.claimedByVillage = { q: 0, r: 0 };
    captured.unit = makeUnit('c', 0, 0, 0);
    const capturedCell = makeTile(1, 0);
    capturedCell.ownedBy = 1;
    capturedCell.claimedByVillage = { q: 0, r: 0 };
    const otherVillage = makeTile(3, 0, { owner: 1, level: 1, captureReady: false });
    otherVillage.ownedBy = 1;
    otherVillage.claimedByVillage = { q: 3, r: 0 };
    const otherCell = makeTile(4, 0);
    otherCell.ownedBy = 1;
    otherCell.claimedByVillage = { q: 3, r: 0 };
    map.tiles.push(captured, capturedCell, otherVillage, otherCell);
    captureVillage(map, captured, captured.unit!);
    expect(capturedCell.ownedBy).toBe(0);
    expect(otherCell.ownedBy).toBe(1);
    expect(otherVillage.ownedBy).toBe(1);
  });

  it('capturing a free village transfers its radius-1 territory', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const village = makeTile(0, 0, { owner: null, level: 1, captureReady: true });
    village.claimedByVillage = { q: 0, r: 0 };
    village.unit = makeUnit('c', 0, 0, 0);
    const freeCell = makeTile(1, 0);
    freeCell.ownedBy = null;
    freeCell.claimedByVillage = { q: 0, r: 0 };
    const otherFreeCell = makeTile(0, 1);
    otherFreeCell.ownedBy = null;
    otherFreeCell.claimedByVillage = { q: 0, r: 0 };
    map.tiles.push(village, freeCell, otherFreeCell);
    const result = captureVillage(map, village, village.unit!);
    expect(result.ownerDied).toBe(false);
    expect(freeCell.ownedBy).toBe(0);
    expect(otherFreeCell.ownedBy).toBe(0);
    expect(village.settlement!.owner).toBe(0);
  });

  it('disables the capturer for the rest of the round', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const village = makeTile(0, 0, { owner: 1, level: 1, captureReady: true });
    village.ownedBy = 1;
    village.claimedByVillage = { q: 0, r: 0 };
    const capturer = makeUnit('c', 0, 0, 0);
    village.unit = capturer;
    map.tiles.push(village);
    captureVillage(map, village, capturer);
    expect(capturer.hasMoved).toBe(true);
    expect(capturer.hasAttacked).toBe(true);
    expect(capturer.hasHealed).toBe(true);
  });
});

describe('villageIncome', () => {
  function mapWithVillage(level: number): { map: GameMap; village: MapTile } {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const village = makeTile(0, 0, { owner: 0, level, captureReady: false });
    map.tiles.push(village);
    return { map, village };
  }

  it('pays a base of 8 + 2 × level with no units', () => {
    const l1 = mapWithVillage(1);
    expect(villageIncome(l1.map, l1.village)).toBe(10);
    const l3 = mapWithVillage(3);
    expect(villageIncome(l3.map, l3.village)).toBe(14);
  });

  it('subtracts the upkeep of the units the village raised', () => {
    const { map, village } = mapWithVillage(2); // base 12
    for (const [id, type] of [['a', UnitType.WARRIOR], ['b', UnitType.RIDER]] as const) {
      const t = makeTile(1, 0, null, makeUnit(id, 0, 1, 0));
      t.unit!.type = type;
      t.unit!.spawnVillage = { q: 0, r: 0 };
      map.tiles.push(t);
    }
    expect(villageIncome(map, village)).toBe(12 - 1 - 2);
  });

  it('clamps income to zero when upkeep exceeds the base', () => {
    const { map, village } = mapWithVillage(2); // base 12
    const costs: { type: Unit['type']; cost: number }[] = [
      { type: UnitType.KNIGHT, cost: 4 }, { type: UnitType.CATAPULT, cost: 5 }, { type: UnitType.CATAPULT, cost: 5 },
    ];
    for (const [i, c] of costs.entries()) {
      const t = makeTile(1 + i, 0, null, makeUnit(`u${i}`, 0, 1 + i, 0));
      t.unit!.type = c.type;
      t.unit!.spawnVillage = { q: 0, r: 0 };
      map.tiles.push(t);
    }
    expect(villageIncome(map, village)).toBe(0);
  });

  it('charges ships by their level', () => {
    const { map, village } = mapWithVillage(3); // base 14
    for (const [i, level] of [[0, 1], [1, 3]] as const) {
      const t = makeTile(1 + i, 0, null, makeUnit(`s${i}`, 0, 1 + i, 0));
      t.unit!.shipLevel = level;
      t.unit!.spawnVillage = { q: 0, r: 0 };
      map.tiles.push(t);
    }
    // ship upkeep 2 + 4 = 6
    expect(villageIncome(map, village)).toBe(14 - 6);
  });

  it('ignores units that do not belong to the village owner', () => {
    const { map, village } = mapWithVillage(1); // base 10
    const enemy = makeTile(1, 0, null, makeUnit('e', 1, 1, 0));
    enemy.unit!.spawnVillage = { q: 0, r: 0 }; // raised here, but not ours
    map.tiles.push(enemy);
    const foreign = makeTile(2, 0, null, makeUnit('f', 0, 2, 0));
    foreign.unit!.spawnVillage = { q: 9, r: 9 }; // ours, raised elsewhere
    map.tiles.push(foreign);
    expect(villageIncome(map, village)).toBe(10);
  });

  it('yields nothing while an enemy unit stands on the village itself', () => {
    const { map, village } = mapWithVillage(3); // base 14
    const enemy = makeUnit('e', 1, 0, 0);
    enemy.spawnVillage = null;
    village.unit = enemy;
    expect(villageIncome(map, village)).toBe(0);
  });

  it('respects the owner after the enemy leaves', () => {
    const { map, village } = mapWithVillage(1); // base 10
    const enemy = makeUnit('e', 1, 0, 0);
    village.unit = enemy;
    expect(villageIncome(map, village)).toBe(0);
    village.unit = null;
    expect(villageIncome(map, village)).toBe(10);
  });

  it('gives +1 income to each village of a road-connected pair', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const a = makeTile(0, 0, { owner: 0, level: 1, captureReady: false }); // base 10
    const b = makeTile(2, 0, { owner: 0, level: 1, captureReady: false }); // base 10
    a.ownedBy = 0;
    b.ownedBy = 0;
    map.tiles.push(a, b, makeRoadTile(1, 0, 0));
    // The road tile costs 1 upkeep, paid by village a (tie broken by village order).
    expect(villageIncome(map, a)).toBe(10 + 1 - 1);
    expect(villageIncome(map, b)).toBe(10 + 1);
  });

  it('gives +1 (not +2) to each village in a three-village road chain', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const a = makeTile(0, 0, { owner: 0, level: 1, captureReady: false }); // base 10
    const b = makeTile(2, 0, { owner: 0, level: 1, captureReady: false });
    const c = makeTile(4, 0, { owner: 0, level: 1, captureReady: false });
    for (const t of [a, b, c]) t.ownedBy = 0;
    map.tiles.push(a, b, c, makeRoadTile(1, 0, 0), makeRoadTile(3, 0, 0));
    // Two road tiles cost 1 each, paid by the villages winning the distance tie.
    const total = villageIncome(map, a) + villageIncome(map, b) + villageIncome(map, c);
    expect(total).toBe(3 * (10 + 1) - 2);
  });

  it('counts two directly adjacent own villages as connected', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const a = makeTile(0, 0, { owner: 0, level: 1, captureReady: false }); // base 10
    const b = makeTile(1, 0, { owner: 0, level: 1, captureReady: false });
    a.ownedBy = 0;
    b.ownedBy = 0;
    map.tiles.push(a, b);
    expect(villageIncome(map, a)).toBe(10 + 1);
    expect(villageIncome(map, b)).toBe(10 + 1);
  });

  it('gives no bonus to a connected village while an enemy stands on it', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const a = makeTile(0, 0, { owner: 0, level: 3, captureReady: false }); // base 14
    const b = makeTile(2, 0, { owner: 0, level: 1, captureReady: false });
    a.ownedBy = 0;
    b.ownedBy = 0;
    map.tiles.push(a, b, makeRoadTile(1, 0, 0));
    const enemy = makeUnit('e', 1, 0, 0);
    enemy.spawnVillage = null;
    a.unit = enemy;
    expect(villageIncome(map, a)).toBe(0);
  });
});

describe('villageIncomeTotal', () => {
  it('sums the income of all villages owned by the player', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const v1 = makeTile(0, 0, { owner: 0, level: 1, captureReady: false });
    const v2 = makeTile(1, 0, { owner: 0, level: 2, captureReady: false });
    const other = makeTile(2, 0, { owner: 1, level: 1, captureReady: false });
    map.tiles.push(v1, v2, other);
    expect(villageIncomeTotal(map, 0)).toBe(villageIncome(map, v1) + villageIncome(map, v2));
  });

  it('includes the connection bonus for a road-connected pair', () => {
    const map: GameMap = { radius: 4, tiles: [], spawns: [] };
    const a = makeTile(0, 0, { owner: 0, level: 1, captureReady: false }); // base 10
    const b = makeTile(2, 0, { owner: 0, level: 2, captureReady: false }); // base 12
    a.ownedBy = 0;
    b.ownedBy = 0;
    map.tiles.push(a, b, makeRoadTile(1, 0, 0));
    expect(villageIncomeTotal(map, 0)).toBe((10 + 1) + (12 + 1) - 1);
  });
});

