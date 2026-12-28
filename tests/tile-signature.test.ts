import { describe, it, expect } from 'vitest';
import { generateMap } from '../src/game/map/map-gen';
import { axialKey, hexNeighbors } from '../src/game/map/hex';
import { TileType } from '../src/game/map/tile-types';
import { farmLook, tileSignature, tileInView } from '../src/render/tile-signature';
import { type Viewport } from '../src/render/tile-signature';
import { BridgeDir, BuildingKind, FarmLook, Season, SkillId, UnitType } from '@enums';
import { buildPlayers } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';
import { makeTestMap, tileAt } from './helpers/test-map';

describe('tileSignature farms', () => {
  it('only an idle farm (no food income) differs from a producing one', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    t.building = { kind: BuildingKind.FARM, level: 1 };
    t.ownedBy = 0;
    map.season = Season.SUMMER;
    const summer = tileSignature(t, map, 0, new Set());
    map.season = Season.WINTER;
    const winter = tileSignature(t, map, 0, new Set());
    expect(winter).not.toBe(summer);
    map.season = Season.SUMMER;
    t.fire = { age: 0 };
    expect(tileSignature(t, map, 0, new Set())).toBe(winter);
  });
});

describe('farmLook', () => {
  function agronomyFarm() {
    const map = makeTestMap(3);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    const farm = tileAt(map, 1, 0)!;
    const university = tileAt(map, 0, 1)!;
    for (const t of [farm, university]) {
      t.terrain = TileType.GrasslandLand;
      t.ownedBy = 0;
      t.claimedByVillage = { q: 0, r: 0 };
    }
    farm.building = { kind: BuildingKind.FARM, level: 1 };
    university.building = { kind: BuildingKind.UNIVERSITY, level: 1 };
    players[0]!.skills.push(SkillId.AGRONOMY);
    map.season = Season.SUMMER;
    return { map, players, farm, university };
  }

  it('is rich only while Agronomy adds food: needs the skill and a university in the village', () => {
    const { map, players, farm, university } = agronomyFarm();
    const rich = tileSignature(farm, map, 0, new Set(), undefined, undefined, undefined, players);
    expect(farmLook(map, farm, players)).toBe(FarmLook.RICH);
    university.building = null;
    expect(farmLook(map, farm, players)).toBe(FarmLook.NORMAL);
    expect(tileSignature(farm, map, 0, new Set(), undefined, undefined, undefined, players)).not.toBe(rich);
    university.building = { kind: BuildingKind.UNIVERSITY, level: 1 };
    players[0]!.skills = players[0]!.skills.filter((s) => s !== SkillId.AGRONOMY);
    expect(farmLook(map, farm, players)).toBe(FarmLook.NORMAL);
  });

  it('is rich in winter with Agronomy, idle without it or on fire', () => {
    const { map, players, farm, university } = agronomyFarm();
    map.season = Season.WINTER;
    expect(farmLook(map, farm, players)).toBe(FarmLook.RICH);
    farm.fire = { age: 0 };
    expect(farmLook(map, farm, players)).toBe(FarmLook.IDLE);
    farm.fire = undefined;
    university.building = null;
    expect(farmLook(map, farm, players)).toBe(FarmLook.IDLE);
  });
});

describe('tileSignature', () => {
  it('changes when terrain changes', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    const a = tileSignature(t, map, 0, new Set());
    t.terrain = t.terrain === TileType.Water ? TileType.GrasslandLand : TileType.Water;
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when a unit appears', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    const a = tileSignature(t, map, 0, new Set());
    t.unit = { id: 'u1', owner: 0, type: UnitType.WARRIOR, q: t.q, r: t.r, hasMoved: false, hasAttacked: false, hasHealed: false, hp: 5, attack: 2, attackDistance: 1, spawnVillage: { q: t.q, r: t.r } };
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when the unit is hidden', () => {
    const map = generateMap(2, 42);
    const t = map.tiles.find((x) => x.unit);
    if (!t || !t.unit) return;
    const a = tileSignature(t, map, 0, new Set());
    const b = tileSignature(t, map, 0, new Set([t.unit.id]));
    expect(a).not.toBe(b);
  });

  it('changes when the owner toggles stealth on their own unit', () => {
    const map = generateMap(2, 42);
    const t = map.tiles.find((x) => x.unit);
    if (!t || !t.unit) return;
    const a = tileSignature(t, map, 0, new Set());
    t.unit.isStealthed = true;
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when ownership changes', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    const a = tileSignature(t, map, 0, new Set());
    t.ownedBy = 1;
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when a neighbor ownership changes', () => {
    const map = generateMap(2, 42);
    const byKey = new Map(map.tiles.map((t) => [axialKey(t), t]));
    const withNeighbor = map.tiles.find((t) => hexNeighbors(t).some((n) => byKey.has(axialKey(n))))!;
    const a = tileSignature(withNeighbor, map, 0, new Set());
    const nb = hexNeighbors(withNeighbor)[0]!;
    const nbTile = byKey.get(axialKey(nb));
    if (!nbTile) return;
    nbTile.ownedBy = 1;
    const b = tileSignature(withNeighbor, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when a neighbor road appears', () => {
    const map = generateMap(2, 42);
    const byKey = new Map(map.tiles.map((t) => [axialKey(t), t]));
    const withNeighbor = map.tiles.find((t) => hexNeighbors(t).some((n) => byKey.has(axialKey(n))))!;
    const a = tileSignature(withNeighbor, map, 0, new Set());
    const nb = hexNeighbors(withNeighbor)[0]!;
    const nbTile = byKey.get(axialKey(nb));
    if (!nbTile) return;
    nbTile.roadOwner = 0;
    const b = tileSignature(withNeighbor, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when the owner tribe becomes known', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    t.ownedBy = 1;
    const a = tileSignature(t, map, 0, new Set());
    const b = tileSignature(t, map, 0, new Set(), new Set([1]));
    expect(a).not.toBe(b);
  });

  it('keeps an unknown-owner signature stable across calls', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    t.ownedBy = 1;
    expect(tileSignature(t, map, 0, new Set())).toBe(tileSignature(t, map, 0, new Set()));
  });

  it('changes when a bridge appears', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    const a = tileSignature(t, map, 0, new Set());
    t.bridge = { owner: 0, dir: BridgeDir.WE };
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when a tile joins a water route', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    const a = tileSignature(t, map, 0, new Set());
    const b = tileSignature(t, map, 0, new Set(), undefined, undefined, new Map([[axialKey(t), ['1,0']]]));
    expect(a).not.toBe(b);
  });

  it('changes when a water route reconnects to a different neighbour', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    const a = tileSignature(t, map, 0, new Set(), undefined, undefined, new Map([[axialKey(t), ['1,0']]]));
    const b = tileSignature(t, map, 0, new Set(), undefined, undefined, new Map([[axialKey(t), ['2,0']]]));
    expect(a).not.toBe(b);
  });

  it('changes when a village wall is built', () => {
    const map = generateMap(2, 42);
    const t = map.tiles.find((x) => x.settlement)!;
    const a = tileSignature(t, map, 0, new Set());
    t.settlement!.wall = true;
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when a bottle appears', () => {
    const map = generateMap(2, 42);
    const t = map.tiles.find((x) => x.terrain === TileType.Water);
    if (!t) return;
    const a = tileSignature(t, map, 0, new Set());
    t.bottle = { bornTurn: 3, arrivalTurn: 0 };
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('changes when a bottle ages past its expiry', () => {
    const map = generateMap(2, 42);
    const t = map.tiles.find((x) => x.terrain === TileType.Water);
    if (!t) return;
    t.bottle = { bornTurn: 3, arrivalTurn: 0 };
    const a = tileSignature(t, map, 0, new Set());
    t.bottle.bornTurn = 99;
    const b = tileSignature(t, map, 0, new Set());
    expect(a).not.toBe(b);
  });

  it('is stable for an unchanged tile', () => {
    const map = generateMap(2, 42);
    const t = map.tiles[0]!;
    expect(tileSignature(t, map, 0, new Set())).toBe(tileSignature(t, map, 0, new Set()));
  });
});

describe('tileInView', () => {
  const vp: Viewport = { x: 400, y: 300, scale: 1, width: 800, height: 600 };
  it('is true for the center tile', () => {
    const map = generateMap(2, 42);
    const center = map.tiles.find((t) => t.q === 0 && t.r === 0)!;
    expect(tileInView(center, 40, vp)).toBe(true);
  });
  it('is false for a far tile', () => {
    const map = generateMap(2, 42);
    const far = map.tiles[map.tiles.length - 1]!;
    expect(tileInView(far, 40, vp)).toBe(false);
  });
});
