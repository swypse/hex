import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameMode, RoadKind, SelectionKind, SkillId } from '@enums';
import { gameController } from '../src/controller/game-controller';
import { addStock } from '../src/game/economy/stock';
import { hexNeighbors } from '../src/game/map/hex';
import { generateMap } from '../src/game/map/map-gen';
import { tileAt } from '../src/game/map/tile-index';
import { TileType } from '../src/game/map/tile-types';
import { buildPlayers } from '../src/game/players';
import { Simulator } from '../src/game/simulator';
import { useGameStore } from '../src/store/game-store';
import { HudContextMenu } from '../src/ui/hud/hud-context-menu';
import { SeededRandom } from '../src/util/random';

vi.mock('../src/gfx/action-button-icons', async (original) => {
  const { Container } = await import('pixi.js');
  return { ...(await original<object>()), makeActionButtonIcon: () => new Container() };
});
vi.mock('../src/gfx/skill-icons', async (original) => {
  const { Container } = await import('pixi.js');
  return { ...(await original<object>()), makeSkillIcon: () => new Container() };
});

interface MenuRows {
  rows: (q: number, r: number) => { rows: { items: { id?: string; onClick: () => void }[] }[] };
}

describe('HudContextMenu', () => {
  afterEach(() => useGameStore.setState({ players: [], selection: null }));

  it('offers the stone road next to the regular one, and paves a regular road', async () => {
    const map = generateMap(2, 42);
    const players = buildPlayers(0, 1, new SeededRandom(1));
    const sim = new Simulator(map, players, GameMode.CAPTURE);
    sim.startGame();
    (gameController as unknown as { sim: unknown }).sim = sim;
    const village = map.tiles.find((t) => t.settlement?.owner === 0)!;
    const tile = hexNeighbors(village).map((n) => tileAt(map, n.q, n.r)).find((t) => t && !t.unit)!;
    Object.assign(tile, { terrain: TileType.GrasslandLand, building: null, roadOwner: null, ownedBy: 0 });
    players[0]!.skills.push(SkillId.ROADS, SkillId.STONE_ROADS);
    players[0]!.resources.money = 100;
    addStock(village, { wood: 20, stone: 20 });
    const store = useGameStore.getState();
    store.setLocalPlayerIndex(0);
    store.setPlayers(players);
    store.setSelection({ kind: SelectionKind.TILE, q: tile.q, r: tile.r });
    const items = () => (new HudContextMenu() as unknown as MenuRows).rows(tile.q, tile.r).rows.flatMap((r) => r.items);
    const ids = () => items().map((i) => i.id);
    expect(ids()).toEqual(expect.arrayContaining(['road', 'stoneRoad']));

    tile.roadOwner = 0;
    expect(ids()).not.toContain('road');
    items().find((i) => i.id === 'stoneRoad')!.onClick();
    await vi.waitFor(() => expect(tile.roadKind).toBe(RoadKind.STONE));
    expect(ids()).not.toContain('stoneRoad');
  });
});
