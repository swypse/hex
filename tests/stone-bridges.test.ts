import { describe, expect, it } from 'vitest';
import { BridgeDir, BridgeHalf, RoadKind, SkillId, UnitType } from '@enums';
import { bridgeShores, removeBridge } from '../src/game/economy/bridge-parts';
import { bridgeCoastOffsets } from '../src/game/economy/bridges';
import { burnRoad, demolish } from '../src/game/economy/buildings';
import { buildStoneBridge, canBuildStoneBridge, STONE_BRIDGE_COST } from '../src/game/economy/stone-bridges';
import type { GameMap, MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import type { Player } from '../src/game/players';
import { boardScore } from '../src/game/score';
import { Tribe } from '../src/game/tribes';
import { ignite } from '../src/game/weather/fire';
import { giveResources, makeTestMap, makeUnit, tileAt } from './helpers/test-map';

function player(skills: SkillId[] = [SkillId.STONE_BRIDGES]): Player {
  return {
    index: 0, tribe: Tribe.Sand, isHuman: true, name: 'p', score: 0, kills: 0, skills, isActive: true,
    resources: { wood: 100, stone: 100, money: 100, ore: 0, food: 20 },
  };
}

/** Land everywhere but two water tiles: (0,0) and its neighbour along `dir`; the end next to (0,0) is owned. */
function gap(dir: BridgeDir): { map: GameMap; a: MapTile; b: MapTile } {
  const map = makeTestMap();
  for (const t of map.tiles) {
    t.terrain = TileType.GrasslandLand;
    t.exploredBy = [0];
  }
  const step = bridgeCoastOffsets(dir)[0]!;
  const a = tileAt(map, 0, 0)!;
  const b = tileAt(map, step.q, step.r)!;
  a.terrain = b.terrain = TileType.Water;
  tileAt(map, -step.q, -step.r)!.ownedBy = 0;
  return { map, a, b };
}

function built(): { map: GameMap; a: MapTile; b: MapTile; p: Player } {
  const g = gap(BridgeDir.WE);
  const p = player();
  giveResources(g.map, p, { wood: 100, stone: 100 });
  expect(buildStoneBridge(g.map, g.a, p)).toBe(true);
  return { ...g, p };
}

describe('stone bridges', () => {
  it.each(Object.values(BridgeDir))('spans two water tiles along %s, from either tile', (dir) => {
    for (const from of ['a', 'b'] as const) {
      const g = gap(dir);
      const p = player();
      giveResources(g.map, p, { wood: 100, stone: 100 });
      expect(buildStoneBridge(g.map, g[from], p)).toBe(true);
      expect(g.a.bridge).toEqual({ owner: 0, dir, half: BridgeHalf.FIRST });
      expect(g.b.bridge).toEqual({ owner: 0, dir, half: BridgeHalf.SECOND });
      expect([g.a.roadKind, g.b.roadKind]).toEqual([RoadKind.STONE, RoadKind.STONE]);
      expect(p.resources.money).toBe(100 - STONE_BRIDGE_COST.money);
      const shores = bridgeShores(g.a).map((s) => `${s.q},${s.r}`).sort();
      expect(bridgeShores(g.b).map((s) => `${s.q},${s.r}`).sort()).toEqual(shores);
      expect(bridgeShores(g.a).every((s) => tileAt(g.map, s.q, s.r)!.terrain === TileType.GrasslandLand)).toBe(true);
    }
  });

  it('needs the skill, two free water tiles, and explored shores', () => {
    const { map, a, b } = gap(BridgeDir.WE);
    expect(canBuildStoneBridge(map, a, player([SkillId.BRIDGES]))).toBe(false);
    expect(canBuildStoneBridge(map, a, player())).toBe(true);
    b.unit = makeUnit('u', 0, UnitType.WARRIOR, b.q, b.r);
    expect(canBuildStoneBridge(map, a, player())).toBe(false);
    b.unit = null;
    b.exploredBy = [];
    expect(canBuildStoneBridge(map, a, player())).toBe(false);
    b.exploredBy = [0];
    b.terrain = TileType.GrasslandLand;
    expect(canBuildStoneBridge(map, a, player())).toBe(false);
  });

  it('needs one owned land end, from either tile', () => {
    const { map, a, b } = gap(BridgeDir.WE);
    const [near, far] = [tileAt(map, a.q * 2 - b.q, a.r * 2 - b.r)!, tileAt(map, b.q * 2 - a.q, b.r * 2 - a.r)!];
    const can = (): boolean[] => [a, b].map((t) => canBuildStoneBridge(map, t, player()));
    expect(can()).toEqual([true, true]);
    near.ownedBy = 1;
    a.ownedBy = b.ownedBy = 0;
    expect(can()).toEqual([false, false]);
    far.ownedBy = 0;
    expect(can()).toEqual([true, true]);
  });

  it('falls with both halves, does not burn and scores once', () => {
    const { map, a, b } = built();
    expect(ignite(a)).toBe(false);
    const withBridge = boardScore(map, 0);
    expect(removeBridge(map, b)).toBe(a);
    expect([a.bridge, b.bridge, a.roadOwner, b.roadOwner]).toEqual([null, null, null, null]);
    expect(withBridge - boardScore(map, 0)).toBe(5);
  });

  it('loses both halves to a unit demolishing or burning one', () => {
    const first = built();
    const own = makeUnit('u', 0, UnitType.WARRIOR, first.a.q, first.a.r);
    first.a.unit = own;
    expect(demolish(first.map, first.a, own, () => 0)?.died).toBe(false);
    expect([first.a.bridge, first.b.bridge]).toEqual([null, null]);

    const second = built();
    const enemy = makeUnit('e', 1, UnitType.WARRIOR, second.b.q, second.b.r);
    second.b.unit = enemy;
    expect(burnRoad(second.map, second.b, enemy)).toBe(true);
    expect([second.a.bridge, second.b.bridge]).toEqual([null, null]);
  });
});
