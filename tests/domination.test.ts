import { describe, expect, it } from 'vitest';
import { CommandType, GameEventType, GameMode, Tribe } from '@enums';
import { DOMINATION_ROUNDS, dominatingPlayerIndex, nextDomination } from '@/game/domination';
import { quickCaptureTurnsCount } from '@/game/game-mode';
import type { GameMap, MapTile } from '@/game/map/map-gen';
import { TileType } from '@/game/map/tile-types';
import { buildPlayers } from '@/game/players';
import { Simulator } from '@/game/simulator';
import { SeededRandom } from '@/util/random';

/** A row of villages with the given owners. */
function mapOf(...owners: (number | null)[]): GameMap {
  const tiles = owners.map((owner, i): MapTile => ({
    q: i * 3, r: 0, terrain: TileType.GrasslandLand, settlement: { owner, level: 1, captureReady: false },
    unit: null, ownedBy: owner, claimedByVillage: null, building: null,
  }));
  return { radius: 4, tiles, spawns: [] };
}

function simOf(map: GameMap, mode = GameMode.CAPTURE): Simulator {
  const players = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
  players.forEach((p) => { p.isHuman = true; });
  const sim = new Simulator(map, players, mode, { rng: () => 0.5, disablePirates: true });
  sim.startGame();
  return sim;
}

function playRounds(sim: Simulator, rounds: number): void {
  for (let i = 0; i < rounds * 2; i++) sim.applyCommand({ type: CommandType.END_TURN });
}

describe('domination', () => {
  it('needs more than half of the owned villages and a lead of 2; free villages do not count', () => {
    expect(dominatingPlayerIndex(mapOf(0, 0, 0, 1, null, null, null))).toBe(0);
    expect(dominatingPlayerIndex(mapOf(0, 0, 1))).toBeNull();
    expect(dominatingPlayerIndex(mapOf(0, 0, 0, 1, 2, 3))).toBeNull();
    expect(dominatingPlayerIndex(mapOf(null))).toBeNull();
  });

  it('counts rounds in a row and restarts when the majority is lost or changes hands', () => {
    const first = nextDomination(mapOf(0, 0, 0, 1), null);
    const second = nextDomination(mapOf(0, 0, 0, 1), first);
    expect(second).toEqual({ playerIndex: 0, rounds: 2 });
    expect(nextDomination(mapOf(0, 0, 1, 1), second)).toBeNull();
    expect(nextDomination(mapOf(0, 1, 1, 1), second)).toEqual({ playerIndex: 1, rounds: 1 });
  });

  it('wins a capture game after enough rounds, counting down with events', () => {
    const sim = simOf(mapOf(1, 1, 1, 0));
    playRounds(sim, DOMINATION_ROUNDS - 1);
    expect(sim.gameOver).toBe(false);
    const left = sim.drainEvents().flatMap((e) => (e.type === GameEventType.DOMINATION ? [e.roundsLeft] : []));
    expect(left).toEqual([4, 3, 2, 1]);
    playRounds(sim, 1);
    expect(sim.gameOver).toBe(true);
    expect(sim.winnerIndex).toBe(1);
  });

  it('counts the last round played: a win in the last quick capture round gets the bonus, one later does not', () => {
    const endsInRound = (round: number): Simulator => {
      const sim = simOf(mapOf(1, 1, 1, 0));
      sim.turn = round - DOMINATION_ROUNDS + 1;
      playRounds(sim, DOMINATION_ROUNDS);
      expect(sim.gameOver).toBe(true);
      expect(sim.turn).toBe(round);
      return sim;
    };
    const limit = quickCaptureTurnsCount(2);
    expect(endsInRound(limit).bonusAwarded).toBe(true);
    expect(endsInRound(limit + 1).bonusAwarded).toBe(false);
  });

  it('survives a save and load, and accepts saves without the field', () => {
    const sim = simOf(mapOf(1, 1, 1, 0));
    playRounds(sim, 2);
    const snap = sim.snapshot();
    expect(Simulator.fromSnapshot(snap).domination).toEqual({ playerIndex: 1, rounds: 2 });
    delete snap.domination;
    expect(Simulator.fromSnapshot(snap).domination).toBeNull();
  });

  it('does not apply to 30 Turns', () => {
    const sim = simOf(mapOf(1, 1, 1, 0), GameMode.TURNS30);
    playRounds(sim, DOMINATION_ROUNDS + 1);
    expect(sim.gameOver).toBe(false);
    expect(sim.domination).toBeNull();
  });
});
