import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import { EventPresenter, type EventHost } from '../src/controller/event-presenter';
import type { EventEffects } from '../src/controller/event-effects';
import { useGameStore } from '../src/store/game-store';
import { BuildingKind, GameEventType, UnitType, WeatherType } from '@enums';
import type { WeatherEvent } from '../src/game/weather/weather';

function weather(type: WeatherType, q: number, r: number, over: Partial<WeatherEvent> = {}): WeatherEvent {
  return { id: `${type}@9`, type, q, r, radius: 2, startTurn: 9, age: 1, lifetime: 6, ...over };
}

function makeHost(active: WeatherEvent[], extra: Record<string, unknown> = {}, tiles: unknown[] = []): EventHost {
  return {
    app: vi.fn(() => ({})),
    mapRoot: vi.fn(() => new Container()),
    mapView: vi.fn(() => null),
    textures: vi.fn(() => null),
    sim: vi.fn(() => ({ map: { tiles, weather: active }, players: [] })),
    hiddenUnitIds: vi.fn(() => new Set<string>()),
    camera: vi.fn(() => null),
    render: vi.fn(),
    syncKnownTribes: vi.fn(),
    enqueue: vi.fn(),
    bringCellIntoView: vi.fn(),
    exploredKeysFor: vi.fn(() => new Set<string>()),
    saveGame: vi.fn(),
    ...extra,
  } as unknown as EventHost;
}

describe('weather notifications', () => {
  beforeEach(() => {
    useGameStore.setState({ centerMessage: null, centerMessageQueue: [], bannerQueue: [], weather: [], localPlayerIndex: 0, players: [] });
  });

  it('announces a new storm with its direction from the middle of the map', async () => {
    const storm = weather(WeatherType.STORM, 0, 8);
    const presenter = new EventPresenter(makeHost([storm]));
    await presenter.present([{ type: GameEventType.WEATHER_STARTED, weather: storm }], new Set());
    expect(useGameStore.getState().bannerQueue).toEqual(['Storm in the southeast']);
    expect(useGameStore.getState().weather).toEqual([storm]);
  });

  it('says "in the center" for an event near the middle', async () => {
    const drought = weather(WeatherType.DROUGHT, 1, 0, { lifetime: 5 });
    const presenter = new EventPresenter(makeHost([drought]));
    await presenter.present([{ type: GameEventType.WEATHER_STARTED, weather: drought }], new Set());
    expect(useGameStore.getState().bannerQueue).toEqual(['Drought in the center']);
  });

  it('ends a storm quietly and removes it from the HUD list', async () => {
    useGameStore.setState({ weather: [weather(WeatherType.STORM, 0, 8)] });
    const presenter = new EventPresenter(makeHost([]));
    await presenter.present([{ type: GameEventType.WEATHER_ENDED, weather: weather(WeatherType.STORM, 0, 8, { age: 7 }) }], new Set());
    expect(useGameStore.getState().centerMessage).toBeNull();
    expect(useGameStore.getState().weather).toEqual([]);
  });

  it('shows no end message for the one-turn earthquake', async () => {
    const quake = weather(WeatherType.EARTHQUAKE, 0, 8, { lifetime: 1, age: 2 });
    const presenter = new EventPresenter(makeHost([]));
    await presenter.present([{ type: GameEventType.WEATHER_ENDED, weather: quake }], new Set());
    expect(useGameStore.getState().centerMessage).toBeNull();
  });

  it('freezes the next event until the center message is closed', async () => {
    const ended = weather(WeatherType.LIGHTNING, 0, 8, { age: 7 });
    const started = weather(WeatherType.DROUGHT, -8, 0, { id: 'drought@12', startTurn: 12, lifetime: 5 });
    const presenter = new EventPresenter(makeHost([started]));
    const done = presenter.present(
      [
        { type: GameEventType.WEATHER_ENDED, weather: ended },
        { type: GameEventType.WEATHER_STARTED, weather: started },
      ],
      new Set(),
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(useGameStore.getState().centerMessage).toBe('Lightning is over');
    expect(useGameStore.getState().centerMessageQueue).toEqual([]);
    useGameStore.getState().setCenterMessage(null);
    await done;
    expect(useGameStore.getState().bannerQueue).toEqual(['Drought in the west']);
  });

  it('centers the map on an earthquake first, then shakes the visible tiles in its scope', async () => {
    const quake = weather(WeatherType.EARTHQUAKE, 2, -3, { radius: 1, lifetime: 1 });
    const order: string[] = [];
    const centerOnCell = vi.fn(async () => {
      order.push('center');
    });
    const shakeTiles = vi.fn((tiles: { q: number; r: number }[]) => {
      order.push(`shake:${tiles.length}`);
      return 0;
    });
    const tile = (q: number, r: number, explored: boolean) => ({ q, r, exploredBy: explored ? [0] : [] });
    // the center and one neighbour are explored; the other neighbour is not
    const tiles = [tile(2, -3, true), tile(3, -3, true), tile(1, -3, false)];
    const host = makeHost([quake], { centerOnCell, mapView: vi.fn(() => ({ shakeTiles })) }, tiles);
    await new EventPresenter(host).present([{ type: GameEventType.WEATHER_STARTED, weather: quake }], new Set());
    expect(centerOnCell).toHaveBeenCalledWith(2, -3);
    expect(order).toEqual(['center', 'shake:2']);
    expect(useGameStore.getState().bannerQueue[0]).toContain('Earthquake');
  });

  it('holds unit and tower hp until the earthquake shake has played', async () => {
    const quake = weather(WeatherType.EARTHQUAKE, 0, 0, { radius: 1, lifetime: 1 });
    const hp = new Map<string, number>();
    let staged = new Map<string, { hp?: number }>();
    let buildings = new Map<string, { hp?: number }>();
    let roads = new Map<string, number>();
    const shown = () => [hp.get('u1'), staged.get('1,0')?.hp, buildings.get('0,0')?.hp, roads.get('1,0')];
    const renders: unknown[] = [];
    let shaken = false;
    const mapView = {
      setHpOverride: (id: string, v: number | null) => void (v === null ? hp.delete(id) : hp.set(id, v)),
      clearHpOverrides: () => hp.clear(),
      setUnitOverrides: (m: typeof staged | null) => void (staged = m ?? new Map()),
      setBuildingOverrides: (m: typeof buildings | null) => void (buildings = m ?? new Map()),
      setRoadOverrides: (m: typeof roads | null) => void (roads = m ?? new Map()),
      bounceHex: () => {},
      shakeTiles: () => {
        expect(shown()).toEqual([30, 10, 4, 7]);
        shaken = true;
        return 20;
      },
    };
    const tiles = [{ q: 0, r: 0, exploredBy: [0], unit: { id: 'u1', hp: 10 } }, { q: 1, r: 0, exploredBy: [0], unit: null }];
    const render = vi.fn(() => void renders.push([shaken, ...shown()]));
    const host = makeHost([quake], { centerOnCell: vi.fn(async () => {}), mapView: vi.fn(() => mapView), render }, tiles);
    const hit = { owner: 0, r: 0, damage: 20, type: UnitType.WARRIOR };
    const presenter = new EventPresenter(host);
    const { effects } = presenter as unknown as { effects: EventEffects };
    vi.spyOn(effects, 'spawnHpText').mockReturnValue(undefined);
    vi.spyOn(effects, 'spawnDeath').mockReturnValue(undefined);
    vi.spyOn(effects, 'spawnDebris').mockReturnValue(undefined);
    await presenter.present([
      { type: GameEventType.WEATHER_STARTED, weather: quake },
      {
        type: GameEventType.WEATHER_DAMAGE,
        weather: quake,
        units: [{ ...hit, unitId: 'u1', q: 0, died: false, hpBefore: 30 }, { ...hit, unitId: 'u2', q: 1, died: true, hpBefore: 10 }],
        buildings: [{ q: 0, r: 0, destroyed: false, before: { kind: BuildingKind.TOWER, level: 1, hp: 4 } }],
        roads: [{ q: 1, r: 0, owner: 7 }],
      },
    ], new Set());
    expect(renders[0]).toEqual([false, 30, 10, 4, 7]);
    expect(renders[renders.length - 1]).toEqual([true, undefined, undefined, undefined, undefined]);
  });

  it('does not move the camera for a storm or for an earthquake in unexplored land', async () => {
    const centerOnCell = vi.fn(async () => {});
    const storm = weather(WeatherType.STORM, 0, 8);
    await new EventPresenter(makeHost([storm], { centerOnCell })).present([{ type: GameEventType.WEATHER_STARTED, weather: storm }], new Set());
    useGameStore.getState().setCenterMessage(null);
    const quake = weather(WeatherType.EARTHQUAKE, 5, 5, { lifetime: 1 });
    const hidden = [{ q: 5, r: 5, exploredBy: [] }];
    await new EventPresenter(makeHost([quake], { centerOnCell, mapView: vi.fn(() => ({ shakeTiles: () => 0 })) }, hidden)).present(
      [{ type: GameEventType.WEATHER_STARTED, weather: quake }],
      new Set(),
    );
    expect(centerOnCell).not.toHaveBeenCalled();
  });
});
