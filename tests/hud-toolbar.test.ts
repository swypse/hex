import { giveResources } from './helpers/test-map';
import { beforeEach, describe, expect, it, afterEach } from 'vitest';
import { Container, Graphics, type Rectangle, Sprite, Text } from 'pixi.js';
import { Simulator } from '../src/game/simulator';
import { generateMap, type MapTile } from '../src/game/map/map-gen';
import { buildPlayers } from '../src/game/players';
import { SeededRandom } from '../src/util/random';
import { gameController } from '../src/controller/game-controller';
import { useGameStore } from '../src/store/game-store';
import { HudToolbar } from '../src/ui/hud/hud-toolbar';
import { IconButton } from '../src/ui/kit/icon-button';
import { TileType } from '../src/game/map/tile-types';
import { hexNeighbors } from '../src/game/map/hex';
import { type UIHost } from '../src/ui/host';
import { BonusKind, GameMode, SelectionKind, SkillId, TutorialStepId, UnitType } from '@enums';

function fakeCanvasContext() {
  return {
    measureText: (s: string) => ({
      width: s.length * 8,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: s.length * 8,
      actualBoundingBoxAscent: 12,
      actualBoundingBoxDescent: 3,
    }),
  };
}

/** Ticker callbacks the fake host collected; tests run them by hand. */
let tickerFns: Array<() => void> = [];
const runTicker = (): void => {
  for (const fn of [...tickerFns]) fn();
};

function makeHost(): UIHost {
  tickerFns = [];
  return {
    app: {
      screen: { width: 1280, height: 800 },
      // deltaMS exceeds the slide time, so one tick finishes a slide.
      ticker: { deltaMS: 1000, add: (fn: () => void) => tickerFns.push(fn), remove: (fn: () => void) => { tickerFns = tickerFns.filter((f) => f !== fn); } },
    },
    screenLayer: new Container(),
    overlayLayer: new Container(),
  } as unknown as UIHost;
}

const isIconButton = (c: Container): boolean => c.children.some((ch) => ch instanceof Sprite);

describe('HudToolbar build actions', () => {
  let map: ReturnType<typeof generateMap>;
  let row: Container;
  let toolbar: HudToolbar;

  beforeEach(() => {
    Object.defineProperty(Text.prototype, 'width', { configurable: true, get: () => 60 });
    Object.defineProperty(Text.prototype, 'height', { configurable: true, get: () => 14 });
    (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {};
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ getContext: () => fakeCanvasContext(), width: 0, height: 0 }),
    };
    map = generateMap(2, 42);
    const players = buildPlayers(0, 1, new SeededRandom(1));
    players[0]!.skills.push(SkillId.FORESTRY, SkillId.SMITHERY, SkillId.WATER);
    giveResources(map, players[0]!, { wood: 100, stone: 100, money: 500, ore: 100, food: 20 });
    const sim = new Simulator(map, players, GameMode.CAPTURE);
    sim.startGame();
    sim.drainEvents();
    (gameController as unknown as { sim: unknown }).sim = sim;
    const store = useGameStore.getState();
    store.setLocalPlayerIndex(0);
    store.setPlayers(players);
    store.setSelection(null);
    store.setTutorial(false);
    store.setTutorialStep(null);
    store.setTutorialHighlightEndTurn(false);
    const root = new Container();
    toolbar = new HudToolbar();
    toolbar.mount(makeHost(), root);
    row = (toolbar as unknown as { row: Container }).row;
  });

  afterEach(() => {
    toolbar.destroy();
  });

  function select(tile: MapTile): void {
    useGameStore.getState().setSelection({ kind: SelectionKind.UNIT, q: tile.q, r: tile.r });
  }

  function selectCell(tile: MapTile): void {
    useGameStore.getState().setSelection({ kind: SelectionKind.TILE, q: tile.q, r: tile.r });
  }

  function ownedTile(terrain: TileType): MapTile {
    const tile = map.tiles.find((t) => t.settlement === null && t.unit === null)!;
    tile.terrain = terrain;
    tile.ownedBy = 0;
    tile.building = null;
    return tile;
  }

  it('renders the build sawmill action as an icon button', () => {
    const tile = ownedTile(TileType.GrasslandLand);
    const neighbor = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    neighbor.terrain = TileType.GrasslandForest;
    selectCell(tile);
    expect(row.children.length).toBe(3);
    expect(isIconButton(row.children[0] as Container)).toBe(true);
  });

  it('renders the build mine action as an icon button', () => {
    const tile = ownedTile(TileType.GrasslandMountain);
    selectCell(tile);
    expect(row.children.length).toBe(3);
    expect(isIconButton(row.children[0] as Container)).toBe(true);
  });

  it('renders the build port action as an icon button', () => {
    const tile = ownedTile(TileType.Water);
    // A port is only buildable on an owned water tile with an owned land shore.
    const shore = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    shore.terrain = TileType.GrasslandLand;
    shore.ownedBy = 0;
    selectCell(tile);
    expect(row.children.length).toBe(3);
    expect(isIconButton(row.children[0] as Container)).toBe(true);
  });

  it('always puts the skills button first in the toolbar', () => {
    const tile = ownedTile(TileType.GrasslandLand);
    selectCell(tile);
    expect(isIconButton(row.children[0] as Container)).toBe(true);

    useGameStore.getState().setSelection(null); // no actions at all
    expect(row.children.length).toBe(2); // skills + end turn
    expect(isIconButton(row.children[0] as Container)).toBe(true);
  });

  it('shows a Get the bonus icon button when a claimable bonus cell is selected', () => {
    const t = map.tiles.find((x) => x.settlement === null && x.unit === null)!;
    t.bonus = { kind: BonusKind.MONEY, claimer: 0, arrivalTurn: 1 };
    t.unit = {
      id: 'b1', owner: 0, type: UnitType.WARRIOR, q: t.q, r: t.r,
      hasMoved: false, hasAttacked: false, hasHealed: false,
      hp: 50, attack: 2, attackDistance: 1, spawnVillage: null,
    };
    useGameStore.getState().setTurn(2);
    // The cell shows all applicable actions: the standing unit's disband plus
    // the claimable bonus and the pinned skills/end-turn buttons.
    selectCell(t);
    expect(row.children.length).toBe(4);
    expect(row.children.every((c) => isIconButton(c as Container))).toBe(true);
  });

  it('hides an action the player cannot afford', () => {
    useGameStore.getState().players[0]!.resources.money = 0;
    const tile = ownedTile(TileType.GrasslandLand);
    const neighbor = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    neighbor.terrain = TileType.GrasslandForest;
    selectCell(tile);
    const iconButtons = row.children.filter((c) => c instanceof IconButton);
    expect(iconButtons.length).toBe(2); // skills + end turn
  });

  it('shows no action buttons while the AI is acting but keeps end turn visible', () => {
    const tile = ownedTile(TileType.GrasslandLand);
    const neighbor = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    neighbor.terrain = TileType.GrasslandForest;
    useGameStore.getState().setAiActive(true);
    selectCell(tile);
    expect(row.children.length).toBe(2); // skills + end turn
    useGameStore.getState().setAiActive(false);
  });

  it('slides the whole toolbar down while another player is moving and back up on our turn', () => {
    const el = (toolbar as unknown as { el: Container }).el!;
    const shownY = el.y;
    expect(el.visible).toBe(true);
    useGameStore.getState().setAiActive(true);
    runTicker();
    expect(el.visible).toBe(false);
    expect(el.y).toBeGreaterThan(shownY);
    useGameStore.getState().setAiActive(false);
    expect(el.visible).toBe(false);
    runTicker();
    expect(el.visible).toBe(true);
    expect(el.y).toBe(shownY);
  });

  it('pulses the end turn button when no action is available anywhere', () => {
    const store = useGameStore.getState();
    giveResources(map, store.players[0]!, { wood: 0, stone: 0, money: 0, ore: 0, food: 20 });
    store.players[0]!.skills = [];
    for (const t of map.tiles) {
      if (t.unit && t.unit.owner === 0) {
        t.unit.hasMoved = true;
        t.unit.hasAttacked = true;
        t.unit.hasHealed = true;
      }
    }
    store.setSelection(null);
    store.setTutorial(false);
    store.setTutorialStep(null);
    store.setTutorialHighlightEndTurn(false);
    expect(row.children.some((c) => c instanceof Graphics)).toBe(true);
  });

  it('does not pulse the end turn button while an action remains', () => {
    const store = useGameStore.getState();
    giveResources(map, store.players[0]!, { wood: 0, stone: 0, money: 100, ore: 0, food: 20 });
    store.players[0]!.skills = [];
    store.setSelection(null);
    store.setTutorial(false);
    store.setTutorialStep(null);
    store.setTutorialHighlightEndTurn(false);
    expect(row.children.some((c) => c instanceof Graphics)).toBe(false);
  });

  it('takes the pointer only over its buttons, so the map can be dragged beside them', () => {
    const area = row.parent!.hitArea as Rectangle;
    expect(area.x).toBeCloseTo(row.x, 5);
    expect(area.width).toBeCloseTo(row.width, 5);
    expect(area.contains(10, area.y + 5)).toBe(false);
  });
});

describe('HudToolbar tutorial build highlights', () => {
  let map: ReturnType<typeof generateMap>;
  let row: Container;
  let toolbar: HudToolbar;

  beforeEach(() => {
    Object.defineProperty(Text.prototype, 'width', { configurable: true, get: () => 60 });
    Object.defineProperty(Text.prototype, 'height', { configurable: true, get: () => 14 });
    (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {};
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ getContext: () => fakeCanvasContext(), width: 0, height: 0 }),
    };
    map = generateMap(2, 42);
    const players = buildPlayers(0, 1, new SeededRandom(1));
    players[0]!.skills.push(SkillId.FORESTRY, SkillId.SMITHERY);
    giveResources(map, players[0]!, { wood: 100, stone: 100, money: 500, ore: 100, food: 20 });
    const sim = new Simulator(map, players, GameMode.CAPTURE);
    sim.startGame();
    sim.drainEvents();
    (gameController as unknown as { sim: unknown }).sim = sim;
    const store = useGameStore.getState();
    store.setLocalPlayerIndex(0);
    store.setPlayers(players);
    store.setSelection(null);
    store.setTutorial(false);
    store.setTutorialStep(null);
    const root = new Container();
    toolbar = new HudToolbar();
    toolbar.mount(makeHost(), root);
    row = (toolbar as unknown as { row: Container }).row;
  });

  afterEach(() => {
    toolbar.destroy();
  });

  function select(tile: MapTile): void {
    useGameStore.getState().setSelection({ kind: SelectionKind.UNIT, q: tile.q, r: tile.r });
  }

  function selectCell(tile: MapTile): void {
    useGameStore.getState().setSelection({ kind: SelectionKind.TILE, q: tile.q, r: tile.r });
  }

  function ownedTile(terrain: TileType): MapTile {
    const tile = map.tiles.find((t) => t.settlement === null && t.unit === null)!;
    tile.terrain = terrain;
    tile.ownedBy = 0;
    tile.building = null;
    return tile;
  }

  it('pulses the build sawmill button during the buildSawmill step', () => {
    const tile = ownedTile(TileType.GrasslandLand);
    const neighbor = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    neighbor.terrain = TileType.GrasslandForest;
    const store = useGameStore.getState();
    store.setTutorial(true);
    store.setTutorialStep(TutorialStepId.BUILD_SAWMILL);
    selectCell(tile);
    expect(row.children.length).toBe(4);
    expect(row.children[2]).toBeInstanceOf(Graphics);
  });

  it('pulses the build mine button during the buildMine step', () => {
    const tile = ownedTile(TileType.GrasslandMountain);
    const store = useGameStore.getState();
    store.setTutorial(true);
    store.setTutorialStep(TutorialStepId.BUILD_MINE);
    selectCell(tile);
    expect(row.children.length).toBe(4);
    expect(row.children[2]).toBeInstanceOf(Graphics);
  });

  it('pulses the upgrade village button during the upgradeVillage step', () => {
    const capital = map.tiles.find((t) => t.settlement?.owner === 0)!;
    const store = useGameStore.getState();
    store.setTutorial(true);
    store.setTutorialStep(TutorialStepId.UPGRADE_VILLAGE);
    useGameStore.getState().setSelection({ kind: SelectionKind.TILE, q: capital.q, r: capital.r });
    // The garrison's disband action and Spawn (a unit appears beside the garrison) show alongside the upgrade.
    expect(row.children.length).toBe(6);
    expect(row.children[3]).toBeInstanceOf(Graphics);
  });

  it('does not add a ring when no build step is active', () => {
    const tile = ownedTile(TileType.GrasslandLand);
    const neighbor = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    neighbor.terrain = TileType.GrasslandForest;
    const store = useGameStore.getState();
    store.setTutorial(true);
    store.setTutorialStep(TutorialStepId.SPAWN_ARCHER);
    selectCell(tile);
    expect(row.children.length).toBe(3);
  });

  it('creates no action tooltips while the tutorial is active', () => {
    const tile = ownedTile(TileType.GrasslandLand);
    const neighbor = map.tiles.find((t) =>
      hexNeighbors(tile).some((n) => n.q === t.q && n.r === t.r))!;
    neighbor.terrain = TileType.GrasslandForest;
    const store = useGameStore.getState();
    store.setTutorial(true);
    store.setTutorialStep(TutorialStepId.BUILD_SAWMILL);
    select(tile);
    expect((toolbar as unknown as { tooltips: unknown[] }).tooltips.length).toBe(0);
    store.setTutorial(false);
    store.setTutorialStep(null);
    select(tile);
    expect((toolbar as unknown as { tooltips: unknown[] }).tooltips.length).toBeGreaterThan(0);
  });
});
