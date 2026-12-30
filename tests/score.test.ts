import { describe, it, expect } from 'vitest';
import { type GameMap, type MapTile, type Building, type Settlement } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { Tribe } from '../src/game/tribes';
import { type Player } from '../src/game/players';
import { type Unit } from '../src/game/units/units';
import {
  ARCHER_SCORE,
  awardScore,
  awardTempleScores,
  boardScore,
  BUILDING_SCORE,
  CAPTURE_SCORE,
  COMBO_SCORE,
  EMPTY_STATS,
  EXPLORED_SCORE,
  gameOverRows,
  KILL_SCORE,
  PIRATE_KILL_SCORE,
  RIDER_SCORE,
  scoreBreakdown,
  SKILL_SCORE,
  TRADE_SCORE,
  totalScore,
  UPGRADE_SCORE,
  VILLAGE_SCORE,
  WARRIOR_SCORE,
} from '../src/game/score';
import { BridgeDir, BuildingKind, SkillId, UnitType } from '@enums';

function unit(type: UnitType, owner: number): Unit {
  return {
    id: 'u',
    owner,
    type,
    q: 0,
    r: 0,
    hasMoved: false,
    hasAttacked: false,
    hasHealed: false,
    hp: 5,
    attack: 2,
    attackDistance: 1,
    spawnVillage: null,
  };
}

function tile(
  q: number,
  r: number,
  ownedBy: number | null,
  settlement: Settlement | null = null,
  u: Unit | null = null,
  building: Building | null = null,
): MapTile {
  return { q, r, terrain: TileType.GrasslandLand, settlement, unit: u, ownedBy, claimedByVillage: null, building };
}

function player(score = 0): Player {
  return {
    index: 0,
    tribe: Tribe.Villagers,
    isHuman: true,
    name: 'p',
    resources: { wood: 0, stone: 0, money: 0, ore: 0, food: 20 },
    isActive: true,
    score,
    kills: 0,
    skills: [],
  };
}

describe('score constants', () => {
  it('has the specified values', () => {
    expect(VILLAGE_SCORE).toBe(50);
    expect(WARRIOR_SCORE).toBe(5);
    expect(RIDER_SCORE).toBe(6);
    expect(ARCHER_SCORE).toBe(6);
    expect(BUILDING_SCORE).toBe(15);
    expect(UPGRADE_SCORE).toBe(20);
    expect(KILL_SCORE).toBe(25);
    expect(CAPTURE_SCORE).toBe(50);
    expect(PIRATE_KILL_SCORE).toBe(30);
    expect(SKILL_SCORE).toBe(15);
    expect(EXPLORED_SCORE).toBe(1);
  });
});

describe('boardScore', () => {
  it('counts villages, units by type, and buildings', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(
      tile(0, 0, 0, { owner: 0, level: 1, captureReady: false }),
      tile(1, 0, 0, null, unit(UnitType.WARRIOR, 0)),
      tile(2, 0, 0, null, unit(UnitType.RIDER, 0)),
      tile(3, 0, 0, null, unit(UnitType.ARCHER, 0)),
      tile(4, 0, 0, null, null, { kind: BuildingKind.SAWMILL, level: 1 }),
      tile(5, 0, 0, null, null, { kind: BuildingKind.MINE, level: 1 }),
    );
    expect(boardScore(map, 0)).toBe(
      VILLAGE_SCORE + WARRIOR_SCORE + RIDER_SCORE + ARCHER_SCORE + BUILDING_SCORE + BUILDING_SCORE,
    );
  });

  it('values the strong units above a warrior', () => {
    const points = (type: UnitType): number => boardScore({ radius: 1, tiles: [tile(0, 0, null, null, unit(type, 0))], spawns: [] }, 0);
    expect([UnitType.SWORDSMAN, UnitType.SHIELD, UnitType.CATAPULT, UnitType.KNIGHT].map(points)).toEqual([10, 8, 15, 14]);
  });

  it('ignores tiles owned by other players', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(
      tile(0, 0, 0, { owner: 0, level: 1, captureReady: false }),
      tile(1, 0, 1, { owner: 1, level: 1, captureReady: false }),
      tile(2, 0, 1, null, unit(UnitType.WARRIOR, 1)),
    );
    expect(boardScore(map, 0)).toBe(VILLAGE_SCORE);
    expect(boardScore(map, 1)).toBe(VILLAGE_SCORE + WARRIOR_SCORE);
  });

  it('counts units for their owner wherever they stand', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(
      tile(0, 0, 0, null, unit(UnitType.WARRIOR, 1)),
      tile(1, 0, null, null, unit(UnitType.RIDER, 0)),
    );
    expect(boardScore(map, 0)).toBe(RIDER_SCORE);
    expect(boardScore(map, 1)).toBe(WARRIOR_SCORE);
    const units = gameOverRows(map, player(), 0).find((row) => row.label === 'Units')!;
    expect(units).toMatchObject({ count: 1, score: RIDER_SCORE });
  });

  it('awards points per tile explored by the player', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    const explored = tile(0, 0, null);
    explored.exploredBy = [0, 1];
    const mine = tile(1, 0, null);
    mine.exploredBy = [1];
    const notExplored = tile(2, 0, null);
    map.tiles.push(explored, mine, notExplored);
    expect(boardScore(map, 0)).toBe(EXPLORED_SCORE);
    expect(boardScore(map, 1)).toBe(EXPLORED_SCORE * 2);
  });

  it('counts explored tiles in addition to owned villages', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    const village = tile(0, 0, 0, { owner: 0, level: 1, captureReady: false });
    village.exploredBy = [0];
    map.tiles.push(village);
    expect(boardScore(map, 0)).toBe(VILLAGE_SCORE + EXPLORED_SCORE);
  });

  it('does not count temples in the generic building score', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(
      tile(0, 0, 0, null, null, { kind: BuildingKind.TEMPLE, level: 4 }),
      tile(1, 0, 0, null, null, { kind: BuildingKind.SAWMILL, level: 1 }),
    );
    expect(boardScore(map, 0)).toBe(BUILDING_SCORE);
  });

  it('does not count forest temples in the generic building score', () => {
    const map: GameMap = {
      radius: 2,
      tiles: [tile(0, 0, 0, null, null, { kind: BuildingKind.FOREST_TEMPLE, level: 4 })],
      spawns: [],
    };
    expect(boardScore(map, 0)).toBe(0);
  });
});

describe('awardScore', () => {
  it('adds the amount to the player score', () => {
    const p = player(10);
    awardScore(p, KILL_SCORE);
    expect(p.score).toBe(10 + KILL_SCORE);
  });
});

describe('awardTempleScores', () => {
  it('grants 30/60/90/120 by temple level at game end for own temples only', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(
      tile(0, 0, 0, null, null, { kind: BuildingKind.TEMPLE, level: 1 }),
      tile(1, 0, 0, null, null, { kind: BuildingKind.TEMPLE, level: 2 }),
      tile(2, 0, 0, null, null, { kind: BuildingKind.TEMPLE, level: 4 }),
      tile(3, 0, 1, null, null, { kind: BuildingKind.TEMPLE, level: 4 }),
    );
    const p0 = player();
    const p1 = { ...player(), index: 1 };
    awardTempleScores(map, [p0, p1]);
    expect(p0.score).toBe(30 + 60 + 120);
    expect(p1.score).toBe(120);
  });

  it('awards end-game temple scores for forest temples', () => {
    const map: GameMap = {
      radius: 2,
      tiles: [
        tile(0, 0, 0, null, null, { kind: BuildingKind.FOREST_TEMPLE, level: 1 }),
        tile(1, 0, 0, null, null, { kind: BuildingKind.FOREST_TEMPLE, level: 3 }),
      ],
      spawns: [],
    };
    const p = player();
    awardTempleScores(map, [p]);
    expect(p.score).toBe(30 + 90);
  });
});

describe('totalScore', () => {
  it('sums stored score and board score', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(tile(0, 0, 0, { owner: 0, level: 1, captureReady: false }));
    const p = player(UPGRADE_SCORE);
    expect(totalScore(map, p)).toBe(UPGRADE_SCORE + VILLAGE_SCORE);
  });
});

describe('scoreBreakdown', () => {
  it('itemizes action scores and board scores, summing to totalScore', () => {
    const map: GameMap = { radius: 2, tiles: [], spawns: [] };
    map.tiles.push(
      tile(0, 0, 0, { owner: 0, level: 1, captureReady: false }, unit(UnitType.WARRIOR, 0)),
      tile(1, 0, 0, null, null, { kind: BuildingKind.SAWMILL, level: 1 }),
      tile(2, 0, 0, null, null, { kind: BuildingKind.TEMPLE, level: 2 }),
      tile(3, 0, 0, null, null, { kind: BuildingKind.FOREST_TEMPLE, level: 3 }),
    );
    const p: Player = {
      index: 0, tribe: Tribe.Villagers, isHuman: true, name: 'p',
      resources: { wood: 0, stone: 0, money: 0, ore: 0, food: 20 },
      score: 25 + 30 + 50 + 20 + 15 + 60 + 90 + 40,
      kills: 2, skills: [SkillId.SWORDSMAN], isActive: true,
      stats: { killedUnits: 3, pirateKills: 1, villagesCaptured: 1, villageUpgrades: 1, knightCombos: 0, enemyShipsKilled: 0, shipsCapturedByPirates: 0, bonusesCollected: 0, tribesEliminated: 0, skillsOpened: 0 },
    };
    const items = scoreBreakdown(map, p, 40);
    const byLabel = new Map(items.map((i) => [i.label, i]));
    expect(byLabel.get('Killed units')!.count).toBe(3);
    expect(byLabel.get('Kills')!.count).toBe(1);
    expect(byLabel.get('Kills')!.score).toBe(KILL_SCORE);
    expect(byLabel.get('Pirate kills')!.count).toBe(1);
    expect(byLabel.get('Pirate kills')!.score).toBe(PIRATE_KILL_SCORE);
    expect(byLabel.get('Buildings')!.count).toBe(1);
    expect(byLabel.get('Buildings')!.score).toBe(BUILDING_SCORE);
    expect(byLabel.get('WaterTemples')!.score).toBe(60);
    expect(byLabel.get('ForestTemples')!.score).toBe(90);
    expect(byLabel.get('Captured villages')!.count).toBe(1);
    expect(byLabel.get('Captured villages')!.score).toBe(CAPTURE_SCORE);
    expect(byLabel.get('Village upgrades')!.count).toBe(1);
    expect(byLabel.get('Village upgrades')!.score).toBe(UPGRADE_SCORE);
    expect(byLabel.get('Skills opened')!.count).toBe(1);
    expect(byLabel.get('Skills opened')!.score).toBe(SKILL_SCORE);
    expect(byLabel.get('Quick capture')!.score).toBe(40);
    const sum = items.reduce((acc, i) => acc + i.score, 0);
    expect(sum).toBe(totalScore(map, p));
  });
});

describe('gameOverRows', () => {
  it('covers every score source in fixed order, summing to totalScore', () => {
    const village = tile(0, 0, 0, { owner: 0, level: 1, captureReady: false });
    village.exploredBy = [0];
    const sawmill = tile(1, 0, 0, null, null, { kind: BuildingKind.SAWMILL, level: 1 });
    sawmill.exploredBy = [0];
    const temple = tile(2, 0, 0, null, null, { kind: BuildingKind.TEMPLE, level: 2 });
    temple.exploredBy = [0];
    const forestTemple = tile(3, 0, 0, null, null, { kind: BuildingKind.FOREST_TEMPLE, level: 3 });
    forestTemple.exploredBy = [0];
    const bridge = {
      q: 4, r: 0, terrain: TileType.Water, settlement: null, building: null,
      unit: null, ownedBy: null, claimedByVillage: null, exploredBy: [0],
      bridge: { owner: 0, dir: BridgeDir.WE },
    };
    const warriorTile = tile(5, 0, 0, null, unit(UnitType.WARRIOR, 0));
    warriorTile.exploredBy = [0];
    const map: GameMap = { radius: 2, tiles: [village, sawmill, temple, forestTemple, bridge, warriorTile], spawns: [] };

    const p: Player = {
      index: 0, tribe: Tribe.Villagers, isHuman: true, name: 'p',
      resources: { wood: 0, stone: 0, money: 0, ore: 0, food: 20 },
      // Award-stock total: 2 normal kills + 1 pirate kill + 2 combos + 1 capture
      // + 2 upgrades + 1 skill + temples (60 + 90) + 5 of 7 trades.
      score: 2 * KILL_SCORE + PIRATE_KILL_SCORE + 2 * COMBO_SCORE + CAPTURE_SCORE + 2 * UPGRADE_SCORE + SKILL_SCORE + 60 + 90 + 5 * TRADE_SCORE,
      kills: 3, skills: [SkillId.SHIELDS], isActive: true,
      stats: { killedUnits: 5, pirateKills: 1, villagesCaptured: 1, villageUpgrades: 2, knightCombos: 2, enemyShipsKilled: 0, shipsCapturedByPirates: 0, bonusesCollected: 0, tribesEliminated: 2, skillsOpened: 1, trades: 7 },
    };
    const rows = gameOverRows(map, p, 0);

    expect(rows.map((r) => r.label)).toEqual([
      'Tribes destroyed', 'Kills', 'Pirate kills', 'Knight combos', 'Captured villages',
      'Village upgrades', 'Buildings', 'Bridges', 'WaterTemples', 'ForestTemples',
      'Skills opened', 'Trades', 'Explored tiles', 'Villages', 'Units', 'Quick capture',
    ]);
    expect(rows[0]!.count).toBe(2);
    expect(rows[0]!.score).toBe(0);
    expect(rows[1]!.count).toBe(2);
    expect(rows[1]!.score).toBe(2 * KILL_SCORE);
    expect(rows[2]!.count).toBe(1);
    expect(rows[2]!.score).toBe(PIRATE_KILL_SCORE);
    expect(rows[3]!.count).toBe(2);
    expect(rows[3]!.score).toBe(2 * COMBO_SCORE);
    expect(rows[4]!.count).toBe(1);
    expect(rows[4]!.score).toBe(CAPTURE_SCORE);
    expect(rows[5]!.count).toBe(2);
    expect(rows[5]!.score).toBe(2 * UPGRADE_SCORE);
    expect(rows[6]!.count).toBe(1);
    expect(rows[6]!.score).toBe(BUILDING_SCORE);
    expect(rows[7]!.count).toBe(1);
    expect(rows[7]!.score).toBe(5);
    expect(rows[8]!.count).toBe(1);
    expect(rows[8]!.score).toBe(60);
    expect(rows[9]!.count).toBe(1);
    expect(rows[9]!.score).toBe(90);
    expect(rows[10]!.count).toBe(1);
    expect(rows[10]!.score).toBe(SKILL_SCORE);
    expect(rows[11]!.count).toBe(7);
    expect(rows[11]!.score).toBe(5 * TRADE_SCORE);
    expect(rows[12]!.count).toBe(6);
    expect(rows[12]!.score).toBe(6 * EXPLORED_SCORE);
    expect(rows[13]!.count).toBe(1);
    expect(rows[13]!.score).toBe(VILLAGE_SCORE);
    expect(rows[14]!.count).toBe(1);
    expect(rows[14]!.score).toBe(WARRIOR_SCORE);
    expect(rows[15]!.count).toBe(0);
    expect(rows[15]!.score).toBe(0);

    // Every listed score is a real source, so the rows add up to totalScore.
    const sum = rows.reduce((acc, r) => acc + r.score, 0);
    expect(sum).toBe(totalScore(map, p));
  });

  it('counts skills opened through the tree, not start skills', () => {
    const map: GameMap = { radius: 1, tiles: [], spawns: [] };
    const p: Player = {
      index: 0, tribe: Tribe.Cats, isHuman: true, name: 'p',
      resources: { wood: 0, stone: 0, money: 0, ore: 0, food: 20 },
      score: SKILL_SCORE, kills: 0, skills: [SkillId.SHIELDS, SkillId.SCIENCE], isActive: true,
      stats: { ...EMPTY_STATS, skillsOpened: 1 },
    };
    const row = gameOverRows(map, p, 0).find((r) => r.label === 'Skills opened')!;
    expect(row.count).toBe(1);
    expect(row.score).toBe(SKILL_SCORE);
  });

  it('defaults missing stats to zero and honors the fast capture bonus', () => {
    const map: GameMap = { radius: 1, tiles: [], spawns: [] };
    const rows = gameOverRows(map, player(), 40);
    for (const row of rows) {
      expect(row.count).toBe(0);
      if (row.label === 'Quick capture') expect(row.score).toBe(40);
      else expect(row.score).toBe(0);
    }
  });
});

describe('bridge score', () => {
  function bridgeTile(owner: number): MapTile {
    return {
      q: 0, r: 0, terrain: TileType.Water, settlement: null, building: null,
      unit: null, ownedBy: null, claimedByVillage: null, exploredBy: [0],
      bridge: { owner, dir: BridgeDir.WE as const },
    };
  }

  it('adds 5 per owned bridge', () => {
    const map: GameMap = { radius: 1, tiles: [bridgeTile(0)], spawns: [] };
    expect(boardScore(map, 0)).toBe(EXPLORED_SCORE + 5);
  });

  it("does not count another player's bridge", () => {
    const map: GameMap = { radius: 1, tiles: [bridgeTile(1)], spawns: [] };
    expect(boardScore(map, 0)).toBe(EXPLORED_SCORE);
  });

  it('breakdown lists owned bridges', () => {
    const map: GameMap = { radius: 1, tiles: [bridgeTile(0)], spawns: [] };
    const items = scoreBreakdown(map, player(), 0);
    const row = items.find((i) => i.label === 'Bridges')!;
    expect(row.count).toBe(1);
    expect(row.score).toBe(5);
  });
});
