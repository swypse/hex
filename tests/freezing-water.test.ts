import { BuildingKind, IcePhase } from '@enums';
import { describe, expect, it } from 'vitest';
import { freezingWater } from '../src/game/map/freezing-water';
import { TileType } from '../src/game/map/tile-types';
import { makeTestMap, tileAt } from './helpers/test-map';

describe('freezingWater', () => {
  /** Water row r=0 from q=-1 to 1 between land rows. */
  function strait() {
    const map = makeTestMap(3);
    for (const q of [-1, 0, 1]) Object.assign(tileAt(map, q, 0)!, { terrain: TileType.Water, ownedBy: 0 });
    return map;
  }

  it('is the coast water, only on the last autumn turn', () => {
    expect([...freezingWater(strait(), IcePhase.FREEZING)].sort()).toEqual(['-1,0', '0,0', '1,0']);
    expect(freezingWater(strait(), IcePhase.NONE).size).toBe(0);
  });

  it('drops the water of a port route as soon as the route exists', () => {
    const map = strait();
    tileAt(map, -1, 0)!.building = { kind: BuildingKind.PORT, level: 1 };
    expect([...freezingWater(map, IcePhase.FREEZING)].sort()).toEqual(['0,0', '1,0']);
    tileAt(map, 1, 0)!.building = { kind: BuildingKind.PORT, level: 1 };
    expect(freezingWater(map, IcePhase.FREEZING).size).toBe(0);
  });
});
