import { CommandType, GameEventType, GameMode, UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import { hexNeighbors } from '../src/game/map/hex';
import { buildMultiplayerPlayers, buildPlayers } from '../src/game/players';
import { seasonForTurn } from '../src/game/season';
import { Simulator } from '../src/game/simulator';
import { TileType } from '../src/game/map/tile-types';
import { Tribe } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';
import { makeTestMap, makeUnit, tileAt } from './helpers/test-map';

function villageFor(map: ReturnType<typeof makeTestMap>, q: number, r: number, owner: number): void {
  tileAt(map, q, r)!.settlement = { owner, level: 1, captureReady: false };
  tileAt(map, q, r)!.ownedBy = owner;
}

describe('Simulator turn engine', () => {
  it('single player: endTurn runs AI players, applies income, returns to human with turn+1', () => {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    villageFor(map, 0, 2, 1);
    villageFor(map, 1, 0, 2);
    const players = buildPlayers(Tribe.Villagers, 2, new SeededRandom(1));
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5 });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    const events = sim.drainEvents();
    expect(sim.currentPlayerIndex).toBe(0);
    expect(sim.turn).toBe(2);
    const last = events[events.length - 1];
    expect(last).toMatchObject({ type: GameEventType.TURN_STARTED, playerIndex: 0, turn: 2 });
    expect(players[0]!.resources.money).toBe(24 + 10);
  });

  it('two humans: endTurn stops at the other human before income', () => {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    villageFor(map, 0, 2, 1);
    const players = buildMultiplayerPlayers(
      [{ name: 'A', tribe: Tribe.Cats }, { name: 'B', tribe: Tribe.Warriors }],
      0,
      new SeededRandom(1),
    );
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5 });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(sim.currentPlayerIndex).toBe(1);
    expect(sim.turn).toBe(1);
    expect(players[0]!.resources.money).toBe(20);
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(sim.currentPlayerIndex).toBe(0);
    expect(sim.turn).toBe(2);
    expect(players[0]!.resources.money).toBe(30);
  });

  it('capture win triggers gameOver at round end', () => {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    const sim = new Simulator(map, players, GameMode.CAPTURE, { rng: () => 0.5 });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    const events = sim.drainEvents();
    expect(sim.gameOver).toBe(true);
    expect(sim.winnerIndex).toBe(0);
    expect(events.some((e) => e.type === GameEventType.GAME_OVER)).toBe(true);
  });

  function turns30At(turn: number): Simulator {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    villageFor(map, 0, 2, 1);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5 });
    sim.turn = turn;
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    return sim;
  }

  it('turns30 keeps the season of turn 30 when the game ends', () => {
    const sim = turns30At(30);
    expect(sim.gameOver).toBe(true);
    expect(sim.map.season).toBe(seasonForTurn(30));
    expect(sim.drainEvents().some((e) => e.type === GameEventType.SEASON_CHANGED)).toBe(false);
  });

  it('turns30 lets turn 30 be played', () => {
    const sim = turns30At(29);
    expect(sim.gameOver).toBe(false);
    expect(sim.turn).toBe(30);
  });

  it('turns30 ends after turn 30 and keeps the counter at 30', () => {
    const sim = turns30At(30);
    expect(sim.gameOver).toBe(true);
    expect(sim.turn).toBe(30);
  });

  it('auto-heals an idle damaged unit of the human player at turn end', () => {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    const u = makeUnit('me', 0, UnitType.WARRIOR, 0, 0);
    u.hp = 40;
    tileAt(map, 0, 0)!.unit = u;
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5, aiRng: () => new SeededRandom(2) });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(u.hp).toBe(50);
    const events = sim.drainEvents();
    expect(events.some((e) => e.type === GameEventType.HEALED && e.unitId === 'me')).toBe(true);
  });

  it('does not auto-heal a damaged unit that already acted', () => {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    const u = makeUnit('me', 0, UnitType.WARRIOR, 0, 0);
    u.hp = 3;
    u.hasAttacked = true;
    tileAt(map, 0, 0)!.unit = u;
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5, aiRng: () => new SeededRandom(2) });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(u.hp).toBe(3);
  });

  it('does not auto-heal a freshly spawned unit', () => {
    const map = makeTestMap();
    villageFor(map, 0, 0, 0);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    const u = makeUnit('spawned', 0, UnitType.WARRIOR, 0, 0);
    u.hp = 3;
    u.hasMoved = true;
    u.hasAttacked = true;
    u.hasHealed = true;
    tileAt(map, 0, 0)!.unit = u;
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5, aiRng: () => new SeededRandom(2) });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(u.hp).toBe(3);
  });

  it('auto-heals an idle damaged AI unit when its turn ends', () => {
    const map = makeTestMap(4);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    // Broke, so it cannot open Climbing and stays boxed in by mountains.
    players[1]!.resources.money = 0;
    const aiUnit = makeUnit('ai', 1, UnitType.WARRIOR, 0, 2);
    aiUnit.hp = 2;
    tileAt(map, 0, 2)!.unit = aiUnit;
    for (const n of hexNeighbors({ q: 0, r: 2 })) {
      const t = tileAt(map, n.q, n.r);
      if (t) t.terrain = TileType.GrasslandMountain;
    }
    const archer = makeUnit('arc', 0, UnitType.ARCHER, 2, 2);
    tileAt(map, 2, 2)!.unit = archer;
    const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5, aiRng: () => new SeededRandom(2) });
    sim.startGame();
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(aiUnit.hp).toBe(17);
    const events = sim.drainEvents();
    expect(events.some((e) => e.type === GameEventType.HEALED && e.unitId === 'ai')).toBe(true);
  });
});

describe('spectate turn advance', () => {
  it('endTurn advances exactly one round when no active human remains', () => {
    const map = makeTestMap(3);
    villageFor(map, 0, 0, 0);
    villageFor(map, 0, 2, 1);
    villageFor(map, 1, 0, 2);
    const players = buildPlayers(Tribe.Villagers, 2, new SeededRandom(1));
    players[0]!.isActive = false; // human eliminated
    const sim = new Simulator(map, players, GameMode.CAPTURE, { rng: () => 0.5, aiRng: () => new SeededRandom(2) });
    sim.startGame();
    sim.drainEvents();
    const startTurn = sim.turn;
    sim.applyCommand({ type: CommandType.END_TURN });
    expect(sim.turn).toBe(startTurn + 1);
    expect(sim.currentPlayerIndex).not.toBe(0);
  });

  it('endNow ends the game with a computed winner', () => {
    const map = makeTestMap(3);
    villageFor(map, 0, 0, 0);
    villageFor(map, 0, 2, 1);
    const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
    players[1]!.score = 50;
    const sim = new Simulator(map, players, GameMode.CAPTURE, { rng: () => 0.5 });
    sim.startGame();
    sim.drainEvents();
    sim.endNow();
    expect(sim.gameOver).toBe(true);
    expect(sim.winnerIndex).toBe(1);
  });
});

describe('capture readiness', () => {
  it('grants capture on the turn after entering and resets when the unit leaves', () => {
    const map = makeTestMap(6);
    const players = buildMultiplayerPlayers(
      [{ name: 'A', tribe: Tribe.Cats }, { name: 'B', tribe: Tribe.Warriors }],
      0,
      new SeededRandom(1),
    );
    // A's home village and B's village that A wants to capture.
    const home = tileAt(map, 0, 0)!;
    home.settlement = { owner: 0, level: 1, captureReady: false };
    home.ownedBy = 0;
    const enemyVillage = tileAt(map, 1, 0)!;
    enemyVillage.settlement = { owner: 1, level: 1, captureReady: false };
    enemyVillage.ownedBy = 1;
    const a1 = makeUnit('a1', 0, UnitType.WARRIOR, 0, 0);
    home.unit = a1;
    const a2 = makeUnit('a2', 0, UnitType.WARRIOR, 2, 0);
    tileAt(map, 2, 0)!.unit = a2;

    const sim = new Simulator(map, players, GameMode.CAPTURE, { rng: () => 0.5, aiRng: () => new SeededRandom(2) });
    sim.startGame();
    sim.drainEvents();

    // A enters B's village (first turn, not capturable yet).
    sim.applyCommand({ type: CommandType.MOVE, unitId: 'a1', q: 1, r: 0 });
    sim.drainEvents();
    expect(enemyVillage.settlement!.captureReady).toBe(false);

    // Full round: A's turn ends, B's turn ends, back to A (second turn).
    sim.applyCommand({ type: CommandType.END_TURN });
    sim.drainEvents();
    sim.applyCommand({ type: CommandType.END_TURN });
    sim.drainEvents();
    expect(sim.currentPlayerIndex).toBe(0);
    expect(enemyVillage.settlement!.captureReady).toBe(true);

    // A steps out of the village: readiness is lost...
    sim.applyCommand({ type: CommandType.MOVE, unitId: 'a1', q: 0, r: 0 });
    sim.drainEvents();
    expect(enemyVillage.settlement!.captureReady).toBe(false);

    // ...and another unit stepping in the same turn does not restore it.
    sim.applyCommand({ type: CommandType.MOVE, unitId: 'a2', q: 1, r: 0 });
    sim.drainEvents();
    expect(enemyVillage.settlement!.captureReady).toBe(false);
  });
});
