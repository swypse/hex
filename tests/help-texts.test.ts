import { describe, it, expect } from 'vitest';
import { makeTestMap, tileAt } from './helpers/test-map';
import {
  bridgeHelpLines,
  bridgeHelpTitle,
  buildingHelpLines,
  buildingHelpTitle,
  buildingLimitHelpLines,
  buildingLimitHelpTitle,
  settlementHelpLines,
  settlementHelpTitle,
} from '../src/game/help-texts';
import { BridgeDir, BuildingKind } from '@enums';

describe('help texts', () => {
  it('describes a settlement with level, capacity, income and upgrades', () => {
    const map = makeTestMap(2);
    const tile = tileAt(map, 0, 0)!;
    tile.settlement = { owner: 0, level: 2, captureReady: false, name: 'Alpha' };
    expect(settlementHelpTitle(tile)).toBe('Alpha');
    const text = settlementHelpLines(map, tile).join(' ');
    expect(text).toMatch(/level 2/);
    expect(text).toMatch(/money income/);
    expect(text).toMatch(/Upgrade to level 3/);
    expect(text).toMatch(/Supports as many buildings as its level/);
  });

  it('describes a free village as capturable', () => {
    const map = makeTestMap(2);
    const tile = tileAt(map, 0, 0)!;
    tile.settlement = { owner: null, level: 1, captureReady: false };
    expect(settlementHelpLines(map, tile).join(' ')).toMatch(/captur/i);
  });

  it('provides a description for every building kind', () => {
    const map = makeTestMap(2);
    const kinds: BuildingKind[] = [BuildingKind.SAWMILL, BuildingKind.MINE, BuildingKind.PORT, BuildingKind.TEMPLE, BuildingKind.FOREST_TEMPLE];
    for (const kind of kinds) {
      const tile = tileAt(map, 0, 0)!;
      tile.settlement = null;
      tile.building = { kind, level: 1 };
      expect(buildingHelpTitle(tile), kind).toContain('level 1');
      expect(buildingHelpLines(map, tile).length, kind).toBeGreaterThan(0);
    }
  });

  it('describes village building limits', () => {
    const map = makeTestMap(2);
    const tile = tileAt(map, 0, 0)!;
    tile.settlement = { owner: 0, level: 1, captureReady: false, name: 'Alpha' };
    const text = buildingLimitHelpLines(map, tile).join(' ');
    expect(buildingLimitHelpTitle(tile)).toBe('Alpha: building limits');
    expect(text).toMatch(/as many buildings as its level/);
    expect(text).toMatch(/level 1/);
    expect(text).toMatch(/upgrade/i);
  });

  it('describes a bridge with cost, movement and score info', () => {
    const tile = makeTestMap().tiles[0]!;
    tile.bridge = { owner: 0, dir: BridgeDir.WE };
    expect(bridgeHelpTitle(tile)).toBe('Bridge');
    const lines = bridgeHelpLines(tile);
    expect(lines.length).toBeGreaterThan(0);
    const text = lines.join(' ');
    expect(text).toMatch(/water tile/);
    expect(text).toMatch(/ships/);
    expect(text).toMatch(/10 wood/);
    expect(text).toMatch(/5 stone/);
    expect(text).toMatch(/15 money/);
    expect(text).toMatch(/5 game-end score/);
  });
});
