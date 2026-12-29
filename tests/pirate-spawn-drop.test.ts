import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Sprite, Texture } from 'pixi.js';
import { EventPresenter, type EventHost } from '../src/controller/event-presenter';
import { TileType } from '../src/game/map/tile-types';
import type { MapTile } from '../src/game/map/map-gen';
import { makeUnit, PIRATE_OWNER } from '../src/game/units/units';
import { useGameStore } from '../src/store/game-store';
import type { GameEvent } from '../src/game/events';
import { GameEventType, UnitFacing, UnitType } from '@enums';

const water = (q: number, exploredBy: number[]): MapTile => ({
  q, r: 0, terrain: TileType.Water, settlement: null, building: null, roadOwner: null,
  unit: null, ownedBy: null, claimedByVillage: null, exploredBy,
});

/** Presents a pirate spawning on (0,0) and, with `moves`, sailing on to (1,0) in the same batch. */
async function spawnPirate(exploredBy: number[], moves = false) {
  const standsOn = moves ? 1 : 0;
  const tiles = [water(0, exploredBy), water(1, exploredBy)];
  tiles[standsOn]!.unit = makeUnit(PIRATE_OWNER, UnitType.PIRATE, standsOn, 0, { id: 'pirate-1' });
  const hidden = new Set<string>();
  const container = new Container();
  const log: string[] = [];
  const texture = { texture: Texture.EMPTY, anchorY: 0.5 };
  const lifts: number[] = [];
  const mapView = {
    container,
    unitFacing: () => UnitFacing.RIGHT,
    setUnitFacing: vi.fn(),
    deferNewMarkers: vi.fn(),
    bounceHex: (q: number, r: number) => log.push(`land ${q},${r}`),
  };
  const host = {
    app: () => ({ ticker: { add: vi.fn(), remove: vi.fn() } }),
    mapRoot: () => container,
    mapView: () => mapView,
    textures: () => ({ pirateTexture: texture }),
    sim: () => ({ map: { tiles }, players: [] }),
    hiddenUnitIds: () => hidden,
    camera: () => ({ spriteScale: 1 }),
    render: () => log.push(hidden.has('pirate-1') ? 'render hidden' : 'render shown'),
    syncKnownTribes: vi.fn(),
    enqueue: vi.fn(),
    bringCellIntoView: async () => void log.push(hidden.has('pirate-1') && container.children.length === 0 ? 'view, hidden' : 'view, shown'),
    exploredKeysFor: () => new Set<string>(),
    saveGame: vi.fn(),
  } as unknown as EventHost;
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(() => {
    const sprite = container.children[0] as Sprite | undefined;
    if (sprite) lifts.push(-sprite.position.y);
    fn();
  }, 16));
  const events: GameEvent[] = [{ type: GameEventType.PIRATE_SPAWNED, unitId: 'pirate-1', q: 0, r: 0 }];
  if (moves) events.push({ type: GameEventType.UNIT_MOVED, unitId: 'pirate-1', from: { q: 0, r: 0 }, to: { q: 1, r: 0 }, path: [{ q: 1, r: 0 }] } as GameEvent);
  await new EventPresenter(host).present(events, new Set());
  return { log, lifts, hidden, container };
}

describe('pirate ship appearing', () => {
  beforeEach(() => useGameStore.setState({ localPlayerIndex: 0, players: [], bannerQueue: [], centerMessage: null }));
  afterEach(() => void vi.unstubAllGlobals());

  it('falls while the ship is hidden, bounces the cell, then shows the ship itself', async () => {
    const { log, lifts, hidden, container } = await spawnPirate([0]);
    expect(log).toEqual(['view, hidden', 'render hidden', 'land 0,0', 'render shown']);
    expect(Math.max(...lifts)).toBeGreaterThan(200);
    expect(hidden.size).toBe(0);
    expect(container.children.filter((c) => c instanceof Sprite)).toHaveLength(0);
  });

  it('lands before it sails on in the same turn', async () => {
    const { log, hidden, container } = await spawnPirate([0], true);
    expect(log.slice(0, 4)).toEqual(['view, hidden', 'render hidden', 'land 0,0', 'render hidden']);
    expect(log[log.length - 1]).toBe('render shown');
    expect(hidden.size).toBe(0);
    expect(container.children.filter((c) => c instanceof Sprite)).toHaveLength(0);
  });

  it('shows no fall in the fog', async () => {
    const { log, lifts, hidden } = await spawnPirate([1]);
    expect(log).toEqual(['render shown']);
    expect(lifts).toEqual([]);
    expect(hidden.size).toBe(0);
  });
});
