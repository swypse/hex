import { GameEventType, GameMode, NetMode } from '@enums';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Application, Container, ImageSource, Text, Texture } from 'pixi.js';
import { gameController } from '../src/controller/game-controller';
import { Simulator } from '../src/game/simulator';
import { type GameMap, type MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { type Player } from '../src/game/players';
import { START_RESOURCES } from '../src/game/economy/resources';
import { Tribe } from '../src/game/tribes';
import { axialKey } from '../src/game/map/hex';
import { type GameEvent } from '../src/game/events';
import { MapView } from '../src/render/map-renderer';
import { useGameStore } from '../src/store/game-store';
import { type TextureSet, type TileTexture } from '../src/render/texture-factory';
import { installCamera } from './helpers/test-map';

function tex(w: number, h: number): Texture {
  return new Texture({ source: new ImageSource({ width: w, height: h }) });
}
function tileTex(w: number, h: number): TileTexture {
  return { texture: tex(w, h), anchorY: 0.5 };
}
function buildTextures(map: GameMap): TextureSet {
  const unitTex = tileTex(100, 100);
  const tribes: Tribe[] = [Tribe.Cats, Tribe.Warriors, Tribe.Barbarians, Tribe.Villagers, Tribe.Forest, Tribe.Aqua];
  const unitTextures = Object.fromEntries(
    tribes.map((t) => [t, { warrior: unitTex, rider: unitTex, archer: unitTex, swordsman: unitTex, shield: unitTex }]),
  ) as TextureSet['unitTextures'];
  const shipTextures = Object.fromEntries(tribes.map((t) => [t, { 1: unitTex, 2: unitTex, 3: unitTex }])) as TextureSet['shipTextures'];
  return {
    tileTextures: new Map(map.tiles.map((t) => [axialKey(t), tileTex(50, 50)])),
    fogTextures: new Map(map.tiles.map((t) => [axialKey(t), tileTex(50, 50)])),
    fogTopTexture: tileTex(50, 50),
    freeVillageTexture: tileTex(40, 40),
    unitTextures,
    pirateTexture: unitTex,
    sawmillTexture: tileTex(50, 50),
    mineTexture: tileTex(50, 50),
    farmTexture: tileTex(50, 50),
    farmAgronomyTexture: tileTex(50, 50),
    farmIdleTexture: tileTex(50, 50),
    granaryTextures: Array.from({ length: 7 }, () => tileTex(50, 50)),
    portTextures: { e: unitTex, ne: unitTex, nw: unitTex, w: unitTex, sw: unitTex, se: unitTex },
    bridgeTextures: { nw: unitTex, ne: unitTex, we: unitTex },
    freePortTexture: tex(40, 40),
    templeTextures: { 1: unitTex, 2: unitTex, 3: unitTex, 4: unitTex },
    forestTempleTextures: { 1: unitTex, 2: unitTex, 3: unitTex, 4: unitTex },
    shipTextures,
    bonusTexture: tileTex(50, 50),
    bottleTexture: tileTex(50, 50),
    villageConnectedTexture: null,
    captureTexture: null,
    wallTexture: null,
    arrowTexture: tex(67, 13),
    glowFor: new Map(),
    cannonballTexture: tex(35, 15),
    attackIconTexture: null,
    cannonbalTexture: null,
  };
}

function tile(q: number, r: number): MapTile {
  return {
    q, r, terrain: TileType.GrasslandLand, height: 0.1, settlement: null, building: null,
    roadOwner: null, unit: null, ownedBy: null, claimedByVillage: null, exploredBy: [0, 1],
  };
}

describe('center message notifications', () => {
  let gc: Record<string, unknown>;
  let mapView: MapView;
  let realRaf: typeof requestAnimationFrame | undefined;

  beforeEach(() => {
    const tiles: MapTile[] = [];
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) tiles.push(tile(q, r));
    const map: GameMap = { radius: 2, tiles, spawns: [] };
    const players: Player[] = [
      { index: 0, tribe: Tribe.Warriors, isHuman: true, name: 'H', resources: { ...START_RESOURCES }, score: 0, kills: 0, skills: [], isActive: true },
      { index: 1, tribe: Tribe.Cats, isHuman: true, name: 'C', resources: { ...START_RESOURCES }, score: 0, kills: 0, skills: [], isActive: true },
    ];
    const sim = new Simulator(map, players, GameMode.CAPTURE, { rng: () => 0.5 });
    sim.startGame();
    sim.drainEvents();

    const app = { screen: { width: 800, height: 600 }, ticker: { add: (): void => {}, remove: (): void => {} } } as unknown as Application;
    const textures = buildTextures(map);
    mapView = new MapView(app, textures, 40, 0.5);

    Object.defineProperty(Text.prototype, 'width', { configurable: true, get: () => 40 });
    Object.defineProperty(Text.prototype, 'height', { configurable: true, get: () => 14 });
    useGameStore.setState({ localPlayerIndex: 1, netMode: NetMode.CLIENT, players, centerMessage: null, centerMessageQueue: [] });

    gc = gameController as unknown as Record<string, unknown>;
    (gc as { app: unknown }).app = app;
    (gc as { sim: unknown }).sim = sim;
    (gc as { mapView: unknown }).mapView = mapView;
    (gc as { mapRoot: unknown }).mapRoot = new Container();
    (gc as { textures: unknown }).textures = textures;
    (gc as { hiddenUnitIds: Set<string> }).hiddenUnitIds.clear();
    installCamera(gc, app, map.radius);

    realRaf = (globalThis as { requestAnimationFrame?: typeof requestAnimationFrame }).requestAnimationFrame!;
    (globalThis as { performance: Performance }).performance.now = () => 0;
    (globalThis as { requestAnimationFrame: typeof requestAnimationFrame }).requestAnimationFrame = ((cb: (t: number) => void) => setTimeout(() => cb(0), 0)) as unknown as typeof requestAnimationFrame;
  });

  afterEach(() => {
    if (realRaf) (globalThis as { requestAnimationFrame: typeof requestAnimationFrame }).requestAnimationFrame = realRaf;
    mapView.destroy();
  });

  const present = (gc: Record<string, unknown>, ev: GameEvent): Promise<void> =>
    (gc as { presentEvents: (e: GameEvent[], pre: Set<string>) => Promise<void> }).presentEvents([ev], new Set());

  it('tells the owner "Stalker in your village!"', async () => {
    const villageTile = (gc as { sim: { map: GameMap } }).sim.map.tiles.find((t) => t.q === 1 && t.r === 0)!;
    villageTile.settlement = { owner: 1, level: 1, captureReady: false, name: 'Willow Creek' };
    const centerOnTile = vi.fn(async () => {});
    (gc as { centerOnTile: unknown }).centerOnTile = centerOnTile;
    await present(gc, { type: GameEventType.STALKER_SPOTTED, unitId: 's1', villageQ: 1, villageR: 0 });
    expect(useGameStore.getState().centerMessage).toBe('Stalker in your village!');
    expect(centerOnTile).toHaveBeenCalledWith(1, 0);
  });

  it('shows nothing for a village of another player', async () => {
    const villageTile = (gc as { sim: { map: GameMap } }).sim.map.tiles.find((t) => t.q === 1 && t.r === 0)!;
    villageTile.settlement = { owner: 0, level: 1, captureReady: false, name: 'Willow Creek' };
    await present(gc, { type: GameEventType.STALKER_SPOTTED, unitId: 's1', villageQ: 1, villageR: 0 });
    expect(useGameStore.getState().centerMessage).toBeNull();
  });

  it('announces a new domination streak and its last round only', async () => {
    const centerMessage = (): string | null => useGameStore.getState().centerMessage;
    await present(gc, { type: GameEventType.DOMINATION, playerIndex: 1, roundsLeft: 4 });
    expect(centerMessage()).toBe('You dominate the map! Turns to victory: 4.');
    useGameStore.setState({ centerMessage: null });
    await present(gc, { type: GameEventType.DOMINATION, playerIndex: 1, roundsLeft: 3 });
    expect(centerMessage()).toBeNull();
    await present(gc, { type: GameEventType.DOMINATION, playerIndex: 0, roundsLeft: 1 });
    expect(centerMessage()).toBe('Unknown tribe: map domination! Turns to victory: 1. Take a village back.');
  });

  it('has the final scores and the finished domination streak when the game over screen opens', async () => {
    const sim = (gc as { sim: Simulator }).sim;
    sim.domination = { playerIndex: 1, rounds: 5 };
    sim.players[1]!.score = 280;
    sim.bonusAwarded = true;
    useGameStore.setState({
      players: sim.players.map((p) => ({ ...p, score: 0 })), domination: { playerIndex: 1, rounds: 4 }, bonusAwarded: false, winnerIndex: null, gameOver: false,
    });
    const seen: unknown[] = [];
    const unsub = useGameStore.subscribe((s, prev) => {
      if (s.gameOver && !prev.gameOver) seen.push([s.winnerIndex, s.players[1]!.score, s.domination?.rounds, s.bonusAwarded]);
    });
    await present(gc, { type: GameEventType.GAME_OVER, winnerIndex: 1, bonus: 0 });
    unsub();
    useGameStore.setState({ gameOver: false, winnerIndex: null, domination: null, bonusAwarded: false });
    expect(seen).toEqual([[1, 280, 5, true]]);
  });
});
