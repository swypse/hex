import { Biome } from '../map/biomes';
import { TileType } from '../map/tile-types';

/** Tutorial terrain other than plain grass and sea: tundra and taiga in the north, desert in the
 *  west, rainforest in the south. Keep the tiles around the capital walkable, and forests there
 *  apart from each other so the lightning fire does not spread. */
export const TUTORIAL_SCENERY: { terrain: TileType; biome: Biome; cells: [number, number][] }[] = [
  { terrain: TileType.GrasslandForest, biome: Biome.Grassland, cells: [[3, -3], [1, -2], [-2, -1], [-1, 1], [1, 2]] },
  { terrain: TileType.GrasslandMountain, biome: Biome.Grassland, cells: [[2, -2]] },
  { terrain: TileType.DesertLand, biome: Biome.Desert, cells: [[-4, 0], [-5, 1], [-4, 2], [-3, 2], [-5, 3], [-5, 5]] },
  { terrain: TileType.DesertForest, biome: Biome.Desert, cells: [[-4, 1], [-4, 3], [-5, 4]] },
  { terrain: TileType.DesertMountain, biome: Biome.Desert, cells: [[-5, 0], [-3, 0], [-5, 2], [-4, 4]] },
  { terrain: TileType.TundraLand, biome: Biome.Tundra, cells: [[5, -5], [3, -4], [4, -4], [5, -3], [-2, -2], [-3, -1]] },
  { terrain: TileType.TundraForest, biome: Biome.Tundra, cells: [[4, -5], [-2, -3], [-4, -1]] },
  { terrain: TileType.TundraMountain, biome: Biome.Tundra, cells: [[3, -5], [5, -4], [-3, -2]] },
  { terrain: TileType.TaigaLand, biome: Biome.Taiga, cells: [[0, -4], [-1, -3], [0, -3], [1, -3]] },
  { terrain: TileType.TaigaForest, biome: Biome.Taiga, cells: [[0, -5], [-1, -4], [1, -4]] },
  { terrain: TileType.TaigaMountain, biome: Biome.Taiga, cells: [[1, -5], [2, -5], [2, -4]] },
  { terrain: TileType.RainforestLand, biome: Biome.Rainforest, cells: [[-2, 3], [0, 3], [1, 3], [2, 3], [-2, 4], [1, 4]] },
  { terrain: TileType.RainforestForest, biome: Biome.Rainforest, cells: [[-1, 3], [-3, 4], [0, 4], [-3, 5], [-1, 5], [0, 5]] },
  { terrain: TileType.RainforestMountain, biome: Biome.Rainforest, cells: [[-1, 4], [-4, 5], [-2, 5]] },
];
