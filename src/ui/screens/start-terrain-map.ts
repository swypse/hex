import { Biome, BIOME_FOREST, BIOME_LAND, BIOME_MOUNTAIN } from '../../game/map/biomes';
import type { GameMap, MapTile } from '../../game/map/map-gen';
import { TileType } from '../../game/map/tile-types';
import { START_TERRAIN_ROWS } from './start-terrain-config';

const BIOMES: Record<string, Biome> = {
  G: Biome.Grassland, R: Biome.Rainforest, T: Biome.Taiga, U: Biome.Tundra, D: Biome.Desert,
};
const KINDS: Record<string, Record<Biome, TileType>> = { l: BIOME_LAND, f: BIOME_FOREST, m: BIOME_MOUNTAIN };
/** `tile.height` of one elevation step (see `tileElevation`). */
const HEIGHT_STEP = 0.2;

/** A map tile of the strip with its place in the config: `col` in `row`. */
export interface StartTerrainTile extends MapTile {
  row: number;
  col: number;
}

/** The config as a map, so the game's own terrain textures can be baked for it. */
export function startTerrainMap(): Omit<GameMap, 'tiles'> & { tiles: StartTerrainTile[] } {
  const tiles = START_TERRAIN_ROWS.flatMap((line, row) => line.split(' ').map((cell, col): StartTerrainTile => {
    const biome = BIOMES[cell[0]!];
    return {
      row,
      col,
      q: col - Math.floor(row / 2),
      r: row,
      terrain: biome === undefined ? TileType.Water : KINDS[cell[1]!]![biome],
      biome,
      height: Number(cell[2]) * HEIGHT_STEP,
      settlement: null,
      building: null,
      roadOwner: null,
      unit: null,
      ownedBy: null,
      claimedByVillage: null,
      exploredBy: [],
      bonus: null,
    };
  }));
  return { radius: 0, tiles, spawns: [] };
}
