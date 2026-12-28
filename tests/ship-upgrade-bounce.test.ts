import { describe, it, expect, vi } from 'vitest';
import { Container } from 'pixi.js';
import { EventPresenter, type EventHost } from '../src/controller/event-presenter';
import { useGameStore } from '../src/store/game-store';
import { TileType } from '../src/game/map/tile-types';
import type { MapTile } from '../src/game/map/map-gen';
import { makeUnit } from '../src/game/units/units';
import { GameEventType, UnitType } from '@enums';

async function upgradeShip(exploredBy: number[]): Promise<string[]> {
  const unit = makeUnit(1, UnitType.WARRIOR, 2, 3, { id: 'ship' });
  unit.shipLevel = 2;
  const tile: MapTile = {
    q: 2, r: 3, terrain: TileType.GrasslandLand, settlement: null, building: null, roadOwner: null,
    unit, ownedBy: 1, claimedByVillage: null, exploredBy,
  };
  const calls: string[] = [];
  const host = {
    app: () => ({}),
    mapRoot: () => new Container(),
    mapView: () => ({ bounceUnit: (q: number, r: number) => calls.push(`bounce ${q},${r}`) }),
    textures: () => null,
    sim: () => ({ map: { tiles: [tile] }, players: [] }),
    hiddenUnitIds: () => new Set<string>(),
    camera: () => null,
    render: () => calls.push('render'),
    syncKnownTribes: vi.fn(),
    enqueue: vi.fn(),
    bringCellIntoView: vi.fn(),
    exploredKeysFor: () => new Set<string>(),
    saveGame: vi.fn(),
  } as unknown as EventHost;
  useGameStore.setState({ localPlayerIndex: 0, players: [] });
  await new EventPresenter(host).present(
    [{ type: GameEventType.SHIP_UPGRADED, unitId: 'ship', level: 2, playerIndex: 1 }],
    new Set(),
  );
  return calls;
}

describe('ship upgrade', () => {
  it('draws the new ship, then bounces it', async () => {
    const calls = await upgradeShip([0]);
    const bounce = calls.indexOf('bounce 2,3');
    expect(bounce).toBeGreaterThan(0);
    expect(calls[bounce - 1]).toBe('render');
  });

  it('does not bounce a ship on an unexplored cell', async () => {
    expect(await upgradeShip([1])).not.toContain('bounce 2,3');
  });
});
