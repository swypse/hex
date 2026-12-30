import { t } from '../i18n';
import { isExploredFor } from './map/explore';
import { type GameMap, type MapTile } from './map/map-gen';
import { type Player } from './players';
import { BridgeHalf, BuildingKind, UnitType } from '@enums';

export const VILLAGE_SCORE = 50;
export const WARRIOR_SCORE = 5;
export const RIDER_SCORE = 6;
export const ARCHER_SCORE = 6;
export const BUILDING_SCORE = 15;
export const BRIDGE_SCORE = 5;
export const UPGRADE_SCORE = 20;
export const KILL_SCORE = 25;
export const CAPTURE_SCORE = 50;
export const PIRATE_KILL_SCORE = 30;
export const COMBO_SCORE = 30;
export const SKILL_SCORE = 15;
export const TRADE_SCORE = 10;
/** Only a player's first trades earn points, so friends cannot farm score by trading. */
export const MAX_SCORED_TRADES = 5;
export const EXPLORED_SCORE = 1;
export const TEMPLE_SCORES: Record<number, number> = { 1: 30, 2: 60, 3: 90, 4: 120 };

const UNIT_SCORE: Partial<Record<UnitType, number>> = {
  warrior: WARRIOR_SCORE,
  rider: RIDER_SCORE,
  archer: ARCHER_SCORE,
  swordsman: 10,
  shield: 8,
  catapult: 15,
  knight: 14,
  stalker: 9,
  builder: 7,
  banner: 8,
  berserker: 10,
  trapper: 8,
  stormcaller: 9,
  stunner: 7,
};

/** A stone bridge spans two tiles but counts once. */
function ownsBridge(tile: MapTile, playerIndex: number): boolean {
  return tile.bridge?.owner === playerIndex && tile.bridge.half !== BridgeHalf.SECOND;
}

export function boardScore(map: GameMap, playerIndex: number): number {
  let score = 0;
  for (const tile of map.tiles) {
    if (isExploredFor(tile, playerIndex)) score += EXPLORED_SCORE;
    if (ownsBridge(tile, playerIndex)) score += BRIDGE_SCORE;
    if (tile.unit?.owner === playerIndex) score += UNIT_SCORE[tile.unit.type] ?? 0;
    if (tile.ownedBy !== playerIndex) continue;
    if (tile.settlement) score += VILLAGE_SCORE;
    if (tile.building && tile.building.kind !== BuildingKind.TEMPLE && tile.building.kind !== BuildingKind.FOREST_TEMPLE) score += BUILDING_SCORE;
  }
  return score;
}

export function awardTempleScores(map: GameMap, players: Player[]): void {
  for (const tile of map.tiles) {
    if (!tile.building || (tile.building.kind !== BuildingKind.TEMPLE && tile.building.kind !== BuildingKind.FOREST_TEMPLE) || tile.ownedBy === null) continue;
    const player = players[tile.ownedBy];
    if (player) player.score += TEMPLE_SCORES[tile.building.level] ?? 0;
  }
}

export function awardScore(player: Player, amount: number): void {
  player.score += amount;
}

/** Counts a settled trade of `player` and returns the points it earned. */
export function awardTradeScore(player: Player): number {
  const stats = (player.stats ??= { ...EMPTY_STATS });
  stats.trades = (stats.trades ?? 0) + 1;
  if (stats.trades > MAX_SCORED_TRADES) return 0;
  awardScore(player, TRADE_SCORE);
  return TRADE_SCORE;
}

export function totalScore(map: GameMap, player: Player): number {
  return player.score + boardScore(map, player.index);
}

export interface PlayerStats {
  killedUnits: number;
  pirateKills: number;
  villagesCaptured: number;
  villageUpgrades: number;
  knightCombos: number;
  enemyShipsKilled: number;
  shipsCapturedByPirates: number;
  bonusesCollected: number;
  /** Missing in games saved before it was counted. */
  bottlesCollected?: number;
  /** Tribes whose last village was captured by this player. */
  tribesEliminated: number;
  /** Skills paid for through the skill tree (excludes tribe start skills). */
  skillsOpened: number;
  /** Settled trades, as buyer or seller. Missing in games saved before it was counted. */
  trades?: number;
}

export const EMPTY_STATS: PlayerStats = {
  killedUnits: 0,
  pirateKills: 0,
  villagesCaptured: 0,
  villageUpgrades: 0,
  knightCombos: 0,
  enemyShipsKilled: 0,
  shipsCapturedByPirates: 0,
  bonusesCollected: 0,
  bottlesCollected: 0,
  tribesEliminated: 0,
  skillsOpened: 0,
  trades: 0,
};

interface ScoreBreakdownItem {
  label: string;
  count: number;
  score: number;
}

/** Board-derived tallies for a player (counts and the points they earn). */
export interface GameOverRow {
  label: string;
  count: number;
  score: number;
}

interface PlayerBoardCounts {
  villages: number;
  buildings: number;
  buildingScore: number;
  bridges: number;
  bridgeScore: number;
  waterTemples: number;
  waterTempleScore: number;
  forestTemples: number;
  forestTempleScore: number;
  units: number;
  unitScore: number;
}

function boardCounts(map: GameMap, player: Player): PlayerBoardCounts {
  let villages = 0;
  let units = 0;
  let unitScore = 0;
  let buildings = 0;
  let buildingScore = 0;
  let bridges = 0;
  let bridgeScore = 0;
  let waterTemples = 0;
  let waterTempleScore = 0;
  let forestTemples = 0;
  let forestTempleScore = 0;
  for (const t of map.tiles) {
    if (ownsBridge(t, player.index)) {
      bridges += 1;
      bridgeScore += BRIDGE_SCORE;
    }
    if (t.unit?.owner === player.index) {
      units += 1;
      unitScore += UNIT_SCORE[t.unit.type] ?? 0;
    }
    if (t.ownedBy !== player.index) continue;
    if (t.settlement) villages += 1;
    if (!t.building) continue;
    if (t.building.kind === BuildingKind.TEMPLE) {
      waterTemples += 1;
      waterTempleScore += TEMPLE_SCORES[t.building.level] ?? 0;
    } else if (t.building.kind === BuildingKind.FOREST_TEMPLE) {
      forestTemples += 1;
      forestTempleScore += TEMPLE_SCORES[t.building.level] ?? 0;
    } else {
      buildings += 1;
      buildingScore += BUILDING_SCORE;
    }
  }
  return {
    villages, buildings, buildingScore, bridges, bridgeScore,
    waterTemples, waterTempleScore, forestTemples, forestTempleScore, units, unitScore,
  };
}

export function scoreBreakdown(map: GameMap, player: Player, fastBonus: number): ScoreBreakdownItem[] {
  const stats = player.stats ?? EMPTY_STATS;
  const pirateKills = stats.pirateKills;
  const kills = Math.max(0, player.kills - pirateKills);
  const skillsOpened = player.skills.length;
  const explored = map.tiles.filter((t) => isExploredFor(t, player.index)).length;
  const b = boardCounts(map, player);
  return [
    { label: t('ui.killedunits'), count: stats.killedUnits, score: 0 },
    { label: t('ui.kills'), count: kills, score: kills * KILL_SCORE },
    { label: t('ui.piratekills'), count: pirateKills, score: pirateKills * PIRATE_KILL_SCORE },
    { label: t('ui.buildings'), count: b.buildings, score: b.buildingScore },
    { label: t('ui.bridges'), count: b.bridges, score: b.bridgeScore },
    { label: t('ui.watertemples'), count: b.waterTemples, score: b.waterTempleScore },
    { label: t('ui.foresttemples'), count: b.forestTemples, score: b.forestTempleScore },
    { label: t('ui.capturedvillages'), count: stats.villagesCaptured, score: stats.villagesCaptured * CAPTURE_SCORE },
    { label: t('ui.villageupgrades'), count: stats.villageUpgrades, score: stats.villageUpgrades * UPGRADE_SCORE },
    { label: t('ui.skillsopened'), count: skillsOpened, score: skillsOpened * SKILL_SCORE },
    { label: t('ui.exploredtiles'), count: explored, score: explored * EXPLORED_SCORE },
    { label: t('ui.villages'), count: b.villages, score: b.villages * VILLAGE_SCORE },
    { label: t('ui.units'), count: b.units, score: b.unitScore },
    { label: t('ui.quickcapture'), count: 0, score: fastBonus },
  ];
}

/** Rows shown on the game-over screen. Every score source is covered so the
 *  listed scores add up to `totalScore` (achievements are a separate block);
 *  `score` is 0 for rows that earn no points. Rows with count 0 and score 0 are
 *  hidden by the caller. */
export function gameOverRows(map: GameMap, player: Player, fastBonus: number): GameOverRow[] {
  const stats = player.stats ?? EMPTY_STATS;
  const pirateKills = stats.pirateKills;
  const kills = Math.max(0, player.kills - pirateKills);
  const skillsOpened = stats.skillsOpened ?? 0;
  const explored = map.tiles.filter((t) => isExploredFor(t, player.index)).length;
  const trades = stats.trades ?? 0;
  const b = boardCounts(map, player);
  return [
    { label: t('stats.detailTribes'), count: stats.tribesEliminated ?? 0, score: 0 },
    { label: t('ui.kills'), count: kills, score: kills * KILL_SCORE },
    { label: t('ui.piratekills'), count: pirateKills, score: pirateKills * PIRATE_KILL_SCORE },
    { label: t('ui.knightcombos'), count: stats.knightCombos ?? 0, score: (stats.knightCombos ?? 0) * COMBO_SCORE },
    { label: t('ui.capturedvillages'), count: stats.villagesCaptured ?? 0, score: (stats.villagesCaptured ?? 0) * CAPTURE_SCORE },
    { label: t('ui.villageupgrades'), count: stats.villageUpgrades ?? 0, score: (stats.villageUpgrades ?? 0) * UPGRADE_SCORE },
    { label: t('ui.buildings'), count: b.buildings, score: b.buildingScore },
    { label: t('ui.bridges'), count: b.bridges, score: b.bridgeScore },
    { label: t('ui.watertemples'), count: b.waterTemples, score: b.waterTempleScore },
    { label: t('ui.foresttemples'), count: b.forestTemples, score: b.forestTempleScore },
    { label: t('ui.skillsopened'), count: skillsOpened, score: skillsOpened * SKILL_SCORE },
    { label: t('ui.trades'), count: trades, score: Math.min(trades, MAX_SCORED_TRADES) * TRADE_SCORE },
    { label: t('ui.exploredtiles'), count: explored, score: explored * EXPLORED_SCORE },
    { label: t('ui.villages'), count: b.villages, score: b.villages * VILLAGE_SCORE },
    { label: t('ui.units'), count: b.units, score: b.unitScore },
    { label: t('ui.quickcapture'), count: 0, score: fastBonus },
  ];
}
