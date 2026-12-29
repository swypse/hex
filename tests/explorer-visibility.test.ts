import { describe, it, expect, vi } from 'vitest';
import { Container } from 'pixi.js';
import { EventPresenter, type EventHost } from '../src/controller/event-presenter';
import { useGameStore } from '../src/store/game-store';
import { TileType } from '../src/game/map/tile-types';
import type { MapTile } from '../src/game/map/map-gen';
import { axialKey } from '../src/game/map/hex';
import { revealExplorerPath } from '../src/game/map/bonus';
import { explorerReveals } from '../src/game/map/explorer-reveals';
import { makeTestMap } from './helpers/test-map';
import { GameEventType } from '@enums';

describe('explorer visibility', () => {
  function tile(q: number, r: number): MapTile {
    return {
      q, r, terrain: TileType.GrasslandLand, settlement: null, building: null,
      roadOwner: null, unit: null, ownedBy: null, claimedByVillage: null, exploredBy: [0],
    };
  }

  function makeHost(tiles: MapTile[] = []) {
    const mapView = vi.fn(() => null);
    const textures = vi.fn(() => null);
    const host = {
      app: vi.fn(() => ({})),
      mapRoot: vi.fn(() => new Container()),
      mapView,
      textures,
      sim: vi.fn(() => ({ map: { tiles } })),
      hiddenUnitIds: vi.fn(() => new Set<string>()),
      camera: vi.fn(() => null),
      render: vi.fn(),
      syncKnownTribes: vi.fn(),
      enqueue: vi.fn(),
      bringCellIntoView: vi.fn(),
      exploredKeysFor: vi.fn(() => new Set<string>()),
      saveGame: vi.fn(),
    } as unknown as Record<string, unknown>;
    return { host: host as unknown as EventHost, mapView, textures };
  }

  it("does not present another player's explorer scout", async () => {
    useGameStore.setState({ localPlayerIndex: 0 });
    const { host, mapView, textures } = makeHost([tile(0, 0), tile(1, 0)]);
    const presenter = new EventPresenter(host);
    await presenter.present(
      [{ type: GameEventType.EXPLORER, q: 0, r: 0, path: [{ q: 1, r: 0 }], playerIndex: 1 }],
      new Set(),
    );
    expect(mapView).not.toHaveBeenCalled();
    expect(textures).not.toHaveBeenCalled();
  });

  it('deferred explorer fog is restored for the owning player after presenting', async () => {
    useGameStore.setState({ localPlayerIndex: 0 });
    const tiles = [tile(0, 0), tile(1, 0)];
    const { host } = makeHost(tiles);
    const presenter = new EventPresenter(host);
    await presenter.present(
      [{ type: GameEventType.EXPLORER, q: 0, r: 0, path: [{ q: 1, r: 0 }], playerIndex: 0 }],
      new Set(),
    );
    expect(tiles[0]!.exploredBy).toEqual([0]);
    expect(tiles[1]!.exploredBy).toEqual([0]);
  });
});

describe('explorerReveals', () => {
  const at = (cells: MapTile[][]) => cells.map((stop) => stop.map(axialKey).sort());
  const map = makeTestMap(4);
  const stops = [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 2, r: 0 }];
  const all = new Set(map.tiles.map(axialKey));

  it('uncovers a walked cell only when the scout steps on it', () => {
    const reveals = at(explorerReveals(map, stops, 0, all));
    expect(reveals.map((r) => stops.map((s) => r.includes(axialKey(s))))).toEqual([[true, false, false], [false, true, false], [false, false, true]]);
  });

  it('uncovers side cells once, when the scout first stands next to them', () => {
    const reveals = at(explorerReveals(map, stops, 0, all));
    expect(reveals[0]).toContain('-1,0');
    expect(reveals[1]).toContain('2,-1');
    expect(reveals[2]).toContain('3,0');
    expect(new Set(reveals.flat()).size).toBe(reveals.flat().length);
  });

  it('uncovers exactly what the bonus explores, and nothing already explored', () => {
    const fresh = makeTestMap(4);
    for (const t of fresh.tiles) t.exploredBy = [];
    revealExplorerPath(fresh, fresh.tiles.find((t) => t.q === 0 && t.r === 0)!, stops.slice(1), 0);
    const explored = fresh.tiles.filter((t) => t.exploredBy!.includes(0)).map(axialKey).sort();
    expect(at(explorerReveals(fresh, stops, 0, all)).flat().sort()).toEqual(explored);
    expect(explorerReveals(fresh, stops, 0, new Set(['1,0']))).toEqual([[], [expect.objectContaining({ q: 1, r: 0 })], []]);
  });
});
