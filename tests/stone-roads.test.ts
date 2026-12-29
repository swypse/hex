import { describe, expect, it } from 'vitest';
import { CommandType, GameMode, RoadKind, SkillId } from '@enums';
import { isVillageRoadConnected } from '../src/game/economy/roads';
import { buildStoneRoad, canBuildStoneRoad, STONE_ROAD_COST, STONE_ROAD_UPGRADE_COST } from '../src/game/economy/stone-roads';
import { type GameMap, type MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { buildPlayers, type Player } from '../src/game/players';
import { Simulator } from '../src/game/simulator';
import { canOpenSkill } from '../src/game/skills';
import { Tribe } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';

function tile(q: number, over: Partial<MapTile> = {}): MapTile {
  return { q, r: 0, terrain: TileType.GrasslandLand, settlement: null, unit: null, ownedBy: null, claimedByVillage: null, building: null, roadOwner: null, exploredBy: [0], ...over };
}

const village = (q: number, owner: number): MapTile =>
  tile(q, { ownedBy: owner, settlement: { owner, level: 1, captureReady: false, stock: { wood: 20, stone: 40, ore: 0, food: 20 } } });

const mapWith = (...tiles: MapTile[]): GameMap => ({ radius: 4, tiles, spawns: [] });

function player(skills: SkillId[] = [SkillId.FORESTRY, SkillId.ROADS, SkillId.STONE_ROADS], money = 100): Player {
  const p = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1))[0]!;
  p.skills = skills;
  p.resources.money = money;
  return p;
}

describe('stone roads', () => {
  it('has the agreed prices', () => {
    expect(STONE_ROAD_COST).toEqual({ money: 15, wood: 5, stone: 10, ore: 0, food: 0 });
    expect(STONE_ROAD_UPGRADE_COST).toEqual({ money: 10, wood: 0, stone: 8, ore: 0, food: 0 });
  });

  it('is a skill that needs Roads first', () => {
    expect(canOpenSkill(player([SkillId.FORESTRY]), SkillId.STONE_ROADS)).toBe(false);
    expect(canOpenSkill(player([SkillId.FORESTRY, SkillId.ROADS]), SkillId.STONE_ROADS)).toBe(true);
  });

  it('builds a new stone road for the full price', () => {
    const map = mapWith(village(0, 0), tile(1));
    const p = player();
    expect(canBuildStoneRoad(map, map.tiles[1]!, player([SkillId.FORESTRY, SkillId.ROADS]))).toBe(false);
    expect(buildStoneRoad(map, map.tiles[1]!, p)).toBe(true);
    expect(map.tiles[1]).toMatchObject({ roadOwner: 0, roadKind: RoadKind.STONE });
    expect(p.resources.money).toBe(85);
    expect(map.tiles[0]!.settlement!.stock).toMatchObject({ wood: 15, stone: 30 });
  });

  it('paves a regular road for the lower price, once', () => {
    const map = mapWith(village(0, 0), tile(1, { roadOwner: 0 }));
    const p = player();
    expect(buildStoneRoad(map, map.tiles[1]!, p)).toBe(true);
    expect(p.resources.money).toBe(90);
    expect(map.tiles[0]!.settlement!.stock).toMatchObject({ wood: 20, stone: 32 });
    expect(canBuildStoneRoad(map, map.tiles[1]!, p)).toBe(false);
  });

  it('takes over a foreign road only on own territory', () => {
    const map = mapWith(village(0, 0), tile(1, { roadOwner: 1, ownedBy: 0 }), tile(2, { roadOwner: 1 }), tile(3, { roadOwner: 0, ownedBy: 1 }));
    const p = player();
    expect(canBuildStoneRoad(map, map.tiles[2]!, p)).toBe(false);
    expect(canBuildStoneRoad(map, map.tiles[3]!, p)).toBe(false);
    expect(buildStoneRoad(map, map.tiles[1]!, p)).toBe(true);
    expect(map.tiles[1]!.roadOwner).toBe(0);
  });

  it('connects villages together with regular roads, through the simulator command', () => {
    const map = mapWith(village(0, 0), tile(1, { roadOwner: 0 }), tile(2), village(3, 0));
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    players[0]!.skills = [SkillId.FORESTRY, SkillId.ROADS, SkillId.STONE_ROADS];
    players[0]!.resources.money = 100;
    const sim = new Simulator(map, players, GameMode.TURNS30);
    expect(sim.applyCommand({ type: CommandType.BUILD_STONE_ROAD, q: 2, r: 0 })).toBe(true);
    expect(isVillageRoadConnected(map, map.tiles[0]!)).toBe(true);
  });
});
