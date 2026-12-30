import { describe, it, expect } from 'vitest';
import { activeBuffs, damageReduction, BUFF_INFO, FOREST_DEFENSE, MAX_FORTIFICATION, towerDefense, VILLAGE_DEFENSE } from '../src/game/units/buffs';
import { type GameMap, type MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { type Unit } from '../src/game/units/units';
import { BuffId, BuildingKind, UnitType } from '@enums';

function tile(q: number, r: number, terrain: TileType, ownedBy: number | null, building: MapTile['building'] = null): MapTile {
  return { q, r, terrain, settlement: null, building, unit: null, ownedBy, claimedByVillage: null };
}

function makeWaterMap(): GameMap {
  return {
    radius: 4,
    tiles: [
      tile(0, 0, TileType.Water, 0, { kind: BuildingKind.TEMPLE, level: 1 }),
      tile(1, 0, TileType.Water, 0, { kind: BuildingKind.TEMPLE, level: 1 }),
      tile(2, 0, TileType.Water, 0, { kind: BuildingKind.TEMPLE, level: 1 }),
      tile(3, 0, TileType.Water, 1, { kind: BuildingKind.TEMPLE, level: 1 }),
    ],
    spawns: [],
  };
}

function makeForestMap(): GameMap {
  return {
    radius: 4,
    tiles: [
      tile(0, 0, TileType.GrasslandForest, 0, { kind: BuildingKind.FOREST_TEMPLE, level: 1 }),
      tile(1, 0, TileType.GrasslandForest, 0, { kind: BuildingKind.FOREST_TEMPLE, level: 1 }),
      tile(2, 0, TileType.GrasslandForest, 0, { kind: BuildingKind.FOREST_TEMPLE, level: 1 }),
    ],
    spawns: [],
  };
}

function makeUnit(id: string, owner: number, q: number, r: number, ship: boolean): Unit {
  return {
    id, owner, type: UnitType.WARRIOR, q, r, hasMoved: false, hasAttacked: false, hasHealed: false,
    hp: 5, attack: 2, attackDistance: 1, spawnVillage: null,
    ...(ship ? { shipLevel: 1 as const } : {}),
  };
}

describe('activeBuffs', () => {
  it('gives no buff below 3 temples', () => {
    expect(activeBuffs(makeWaterMap(), 1)).toEqual([]);
  });

  it('gives water protection at 3 owned water temples', () => {
    expect(activeBuffs(makeWaterMap(), 0)).toContain(BuffId.WATER_PROTECTION);
  });

  it('gives forest protection at 3 owned forest temples', () => {
    expect(activeBuffs(makeForestMap(), 0)).toContain(BuffId.FOREST_PROTECTION);
  });
});

describe('damageReduction', () => {
  it('reduces ship damage with water protection', () => {
    const map = makeWaterMap();
    const ship = makeUnit('s', 0, 0, 0, true);
    expect(damageReduction(map, ship, tile(0, 0, TileType.Water, 0))).toBe(10);
  });

  it('reduces forest-cell damage with forest protection', () => {
    const map = makeForestMap();
    const unit = makeUnit('u', 0, 0, 0, false);
    expect(damageReduction(map, unit, tile(0, 0, TileType.GrasslandForest, 1))).toBe(10 + FOREST_DEFENSE);
  });

  it('returns 0 for a protected player unit not on a forest tile', () => {
    const map = makeForestMap();
    const unit = makeUnit('u', 0, 0, 0, false);
    expect(damageReduction(map, unit, tile(0, 0, TileType.GrasslandLand, 0))).toBe(0);
  });

  it('returns 0 for units of a player without the buff', () => {
    const map = makeWaterMap();
    const unit = makeUnit('u', 1, 3, 0, true);
    expect(damageReduction(map, unit, tile(3, 0, TileType.Water, 1))).toBe(0);
  });

  it('gives a unit +10 defense while standing in its own village', () => {
    const map = makeForestMap();
    const settlementTile = tile(0, 0, TileType.GrasslandLand, 0);
    settlementTile.settlement = { owner: 0, level: 1, captureReady: false };
    const unit = makeUnit('u', 0, 0, 0, false);
    expect(damageReduction(map, unit, settlementTile)).toBe(VILLAGE_DEFENSE);
  });

  it.each([
    { wall: false, tower: false, total: VILLAGE_DEFENSE, towerPart: 0 },
    { wall: true, tower: false, total: MAX_FORTIFICATION, towerPart: 0 },
    { wall: false, tower: true, total: VILLAGE_DEFENSE + 10, towerPart: 10 },
    { wall: true, tower: true, total: MAX_FORTIFICATION, towerPart: 0 },
  ])('caps village, wall and tower defense (wall $wall, tower $tower)', ({ wall, tower, total, towerPart }) => {
    const village = tile(0, 0, TileType.GrasslandLand, 0);
    village.settlement = { owner: 0, level: 1, captureReady: false, wall };
    const next = tile(1, 0, TileType.GrasslandLand, 0);
    if (tower) next.building = { kind: BuildingKind.TOWER, level: 1 };
    const map: GameMap = { radius: 2, tiles: [village, next], spawns: [] };
    const unit = makeUnit('u', 0, 0, 0, false);
    expect(damageReduction(map, unit, village)).toBe(total);
    expect(towerDefense(map, unit, village)).toBe(towerPart);
  });

  it('does not grant village defense to a unit in an enemy village', () => {
    const map = makeForestMap();
    const settlementTile = tile(0, 0, TileType.GrasslandLand, 1);
    settlementTile.settlement = { owner: 1, level: 1, captureReady: false };
    const unit = makeUnit('u', 0, 0, 0, false);
    expect(damageReduction(map, unit, settlementTile)).toBe(0);
  });

  it('defines the requested tooltip texts', () => {
    expect(BUFF_INFO.waterProtection.tooltip).toBe('Water Protection: +10 defense for ships');
    expect(BUFF_INFO.forestProtection.tooltip).toBe('Forest Protection: +10 defense for units in forest');
  });
});
