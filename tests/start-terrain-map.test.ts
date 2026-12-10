import { describe, expect, it } from 'vitest';
import { isForestType, isMountainType, isWaterType } from '../src/game/map/tile-types';
import { startTerrainMap } from '../src/ui/screens/start-terrain-map';

describe('start screen terrain', () => {
  const { tiles } = startTerrainMap();

  it('is six equal rows with water in the two back ones', () => {
    for (let row = 0; row < 6; row++) {
      const line = tiles.filter((t) => t.row === row);
      expect(line).toHaveLength(64);
      if (row < 2) expect(line.every((t) => isWaterType(t.terrain))).toBe(true);
    }
    expect(tiles.every((t) => t.terrain !== undefined)).toBe(true);
  });

  it('shows all biomes, forests and mountains around the middle', () => {
    const middle = tiles.filter((t) => t.col >= 22 && t.col < 42 && !isWaterType(t.terrain));
    expect(new Set(middle.map((t) => t.biome)).size).toBe(5);
    expect(middle.some((t) => isForestType(t.terrain))).toBe(true);
    expect(middle.some((t) => isMountainType(t.terrain))).toBe(true);
  });
});
