import { type GameMap, type MapTile } from '../map/map-gen';
import { hexNeighbors } from '../map/hex';
import { tileAt } from '../map/tile-index';
import { isTower, TOWER_AURA_DEFENSE } from '../economy/buildings';
import { isCavalry } from './cavalry';
import { isShip } from './ship';
import { isForestType, isMountainType, type TileType } from '../map/tile-types';
import { type Unit } from './units';
import { t } from '../../i18n';
import { BuffId, BuildingKind, DefenseSource } from '@enums';



const TEMPLE_BUFF_THRESHOLD = 3;

/** Defense a unit gets while standing in its own village. */
export const VILLAGE_DEFENSE = 4;
/** Extra defense in an own village with a wall. */
export const WALL_DEFENSE = 11;
/** Defense on a forest or mountain hex (riders and knights get none). */
export const FOREST_DEFENSE = 2;
export const MOUNTAIN_DEFENSE = 4;
/** The most defense village, wall, tower and terrain give together (×2.5). */
export const MAX_FORTIFICATION = VILLAGE_DEFENSE + WALL_DEFENSE;
/** Defense from water or forest protection. */
const TEMPLE_DEFENSE = 10;

export const BUFF_INFO: Record<BuffId, { name: string; icon: string; tooltip: string; description: string }> = {
  waterProtection: {
    name: t('buff.waterProtection.name'),
    icon: 'water-protection.png',
    tooltip: t('buff.waterProtection.tooltip'),
    description: t('buff.waterProtection.desc'),
  },
  forestProtection: {
    name: t('buff.forestProtection.name'),
    icon: 'forest-protection.png',
    tooltip: t('buff.forestProtection.tooltip'),
    description: t('buff.forestProtection.desc'),
  },
};

export function activeBuffs(map: GameMap, playerIndex: number): BuffId[] {
  let water = 0;
  let forest = 0;
  for (const t of map.tiles) {
    if (t.ownedBy !== playerIndex || !t.building) continue;
    if (t.building.kind === BuildingKind.TEMPLE) water++;
    else if (t.building.kind === BuildingKind.FOREST_TEMPLE) forest++;
  }
  const buffs: BuffId[] = [];
  if (water >= TEMPLE_BUFF_THRESHOLD) buffs.push(BuffId.WATER_PROTECTION);
  if (forest >= TEMPLE_BUFF_THRESHOLD) buffs.push(BuffId.FOREST_PROTECTION);
  return buffs;
}

/** Whether the tile or a neighbour holds a tower of `owner` (its radius-1 defense aura). */
export function nearOwnTower(map: GameMap, tile: MapTile, owner: number): boolean {
  const isOwnTower = (t: MapTile | undefined): boolean => t !== undefined && isTower(t.building) && t.ownedBy === owner;
  return isOwnTower(tile) || hexNeighbors(tile).some((n) => isOwnTower(tileAt(map, n.q, n.r)));
}

/** Defense the ground gives to a unit on foot. */
export function terrainDefense(terrain: TileType): number {
  if (isForestType(terrain)) return FOREST_DEFENSE;
  return isMountainType(terrain) ? MOUNTAIN_DEFENSE : 0;
}

interface DefenseBuff {
  source: DefenseSource;
  amount: number;
}

/** Every defense bonus `unit` has on `tile`. Village, wall, tower and terrain together give at most
 *  `MAX_FORTIFICATION`: a source that no longer adds anything is left out. */
export function defenseBuffs(map: GameMap, unit: Unit, tile: MapTile): DefenseBuff[] {
  if (unit.owner < 0) return [];
  const out: DefenseBuff[] = [];
  const buffs = activeBuffs(map, unit.owner);
  if (buffs.includes(BuffId.WATER_PROTECTION) && isShip(unit)) out.push({ source: DefenseSource.WATER_PROTECTION, amount: TEMPLE_DEFENSE });
  if (buffs.includes(BuffId.FOREST_PROTECTION) && isForestType(tile.terrain)) out.push({ source: DefenseSource.FOREST_PROTECTION, amount: TEMPLE_DEFENSE });
  let room = MAX_FORTIFICATION;
  const fortify = (source: DefenseSource, defense: number): void => {
    const amount = Math.min(defense, room);
    room -= amount;
    if (amount > 0) out.push({ source, amount });
  };
  const inOwnVillage = tile.settlement?.owner === unit.owner;
  if (inOwnVillage) fortify(DefenseSource.VILLAGE, VILLAGE_DEFENSE);
  if (inOwnVillage && tile.settlement?.wall) fortify(DefenseSource.WALL, WALL_DEFENSE);
  if (nearOwnTower(map, tile, unit.owner)) fortify(DefenseSource.TOWER, TOWER_AURA_DEFENSE);
  if (!isCavalry(unit.type)) fortify(isForestType(tile.terrain) ? DefenseSource.FOREST : DefenseSource.MOUNTAIN, terrainDefense(tile.terrain));
  return out;
}

/** What an own tower really adds to `unit` on `tile` (nothing behind a wall, see `defenseBuffs`). */
export function towerDefense(map: GameMap, unit: Unit, tile: MapTile): number {
  return defenseBuffs(map, unit, tile).find((b) => b.source === DefenseSource.TOWER)?.amount ?? 0;
}

export function damageReduction(map: GameMap, unit: Unit, tile: MapTile): number {
  return defenseBuffs(map, unit, tile).reduce((sum, b) => sum + b.amount, 0);
}
