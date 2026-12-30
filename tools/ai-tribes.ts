/**
 * Tribe and seat balance: AI games with random tribes on random seats, all with the same difficulty and personality.
 * Reports the win share of every tribe and seat against the fair share 1/N, and where the winners' points come from.
 * Games are seeded and split over JOBS processes, so two runs with the same settings play the same games.
 *
 *   [N=4] [MODE=turns30|capture] [DIFF=hard] [PERSONALITY=balanced] [SEED_BASE=100] [JOBS=10] npx vite-node tools/ai-tribes.ts -- [games=120] [maxTurns=100]
 *
 * The default is a one-minute check: 120 games give about +-5 points per tribe (1 se) at N=4 and show only large gaps.
 * Use 600+ games (+-2.5 points) before a balance decision.
 * Capture games that reach maxTurns go to the player with the most villages, then the highest score.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { createInterface } from 'node:readline';
import { AiDifficulty, AiEngine, AiPersonalityId, GameMode, Tribe } from '@enums';
import { exploreVillageSights } from '../src/game/economy/village';
import { initialExplorationFor } from '../src/game/map/explore';
import { generateMap } from '../src/game/map/map-gen';
import { buildMultiplayerPlayers } from '../src/game/players';
import { gameOverRows, totalScore } from '../src/game/score';
import { Simulator } from '../src/game/simulator';
import { TRIBES } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';

interface GameResult {
  tribes: Tribe[];
  winner: number;
  /** False when the game was cut at maxTurns. */
  finished: boolean;
  turns: number;
  villages: number[];
  scores: number[];
  winnerPoints: { label: string; score: number }[];
}

/** An enum setting from the environment; stops on a value the enum does not have. */
function envEnum<T extends string>(name: string, values: Record<string, T>, fallback: T): T {
  const raw = process.env[name] ?? fallback;
  const value = Object.values(values).find((v) => v === raw);
  if (value === undefined) throw new Error(`${name}=${raw}: use one of ${Object.values(values).join(', ')}`);
  return value;
}

/** A whole number setting within [min, max]; stops on anything else. */
function wholeNumber(name: string, raw: string | undefined, fallback: number, min: number, max = Infinity): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${name}=${raw}: use a whole number from ${min}${max < Infinity ? ` to ${max}` : ''}`);
  return value;
}

const args = process.argv.slice(2).filter((a) => a !== '--');
const GAMES = wholeNumber('games', args[0], 120, 1);
const MAX_TURNS = wholeNumber('maxTurns', args[1], 100, 1);
const N = wholeNumber('N', process.env.N, 4, 2, TRIBES.length);
const SEED_BASE = wholeNumber('SEED_BASE', process.env.SEED_BASE, 100, 0);
const JOBS = Math.min(GAMES, wholeNumber('JOBS', process.env.JOBS, Math.max(1, Math.min(10, availableParallelism() - 2)), 1));
const MODE = envEnum('MODE', GameMode, GameMode.TURNS30);
const DIFF = envEnum('DIFF', AiDifficulty, AiDifficulty.HARD);
const PERSONALITY = envEnum('PERSONALITY', AiPersonalityId, AiPersonalityId.BALANCED);
/** Set on the child processes: which share of the games to play. */
const SHARD = process.env.TRIBES_SHARD;

function play(seed: number): GameResult {
  const tribes = new SeededRandom(seed * 31 + 5).shuffle(TRIBES.map((t) => t.id)).slice(0, N);
  const players = buildMultiplayerPlayers(tribes.map((tribe, i) => ({ name: `P${seed}_${i}`, tribe })), 0, new SeededRandom(seed));
  for (const p of players) {
    p.isHuman = false;
    p.difficulty = DIFF;
    p.personality = PERSONALITY;
    p.aiEngine = AiEngine.LIVE;
  }
  const map = generateMap(N, seed, tribes);
  for (const p of players) {
    initialExplorationFor(map, p.index);
    exploreVillageSights(map, p.index);
  }
  const rng = new SeededRandom(seed + 1);
  const sim: Simulator = new Simulator(map, players, MODE, { rng: rng.next.bind(rng), aiRng: () => new SeededRandom(seed * 7 + sim.turn) });
  sim.startGame();
  const run = sim as unknown as { runAiTurn(i: number): void };
  let guard = 0;
  while (!sim.gameOver && sim.turn < MAX_TURNS && guard++ < MAX_TURNS * 2) {
    sim.currentPlayerIndex = 0;
    if (players[0]!.isActive) run.runAiTurn(0);
    sim.applyCommand({ type: 'endTurn' });
    sim.drainEvents();
  }
  const villages = players.map((_, i) => map.tiles.filter((t) => t.settlement?.owner === i).length);
  const scores = players.map((p) => totalScore(map, p));
  const leader = players.map((p) => p.index).sort((a, b) => villages[b]! - villages[a]! || scores[b]! - scores[a]!)[0]!;
  const finished = sim.gameOver && sim.winnerIndex !== null;
  const winner = finished ? sim.winnerIndex! : leader;
  const winnerPoints = gameOverRows(map, players[winner]!, 0).map(({ label, score }) => ({ label, score }));
  return { tribes, winner, finished, turns: sim.turn, villages, scores, winnerPoints };
}

/** Child process: plays every JOBS-th game and prints one JSON line per game. */
function playShard(shard: number): void {
  const print = console.log.bind(console);
  console.log = () => {};
  for (let g = shard; g < GAMES; g += JOBS) print(JSON.stringify(play(SEED_BASE + g)));
}

function runShard(shard: number): Promise<GameResult[]> {
  return new Promise((resolve, reject) => {
    const results: GameResult[] = [];
    // The same node, loader and arguments as this process.
    const child = spawn(process.execPath, [...process.execArgv, ...VITE_NODE_ARGS], {
      env: { ...process.env, JOBS: String(JOBS), TRIBES_SHARD: String(shard) },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    createInterface({ input: child.stdout }).on('line', (line) => results.push(JSON.parse(line) as GameResult));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(results) : reject(new Error(`Shard ${shard} stopped with code ${code}`))));
  });
}

/** `34% of 120 (+9, z +2.2)`: wins, sample, points above the fair share and how many standard errors that is. */
function winShare(wins: number, games: number): string {
  if (games === 0) return 'no games';
  const fair = 1 / N;
  const share = wins / games;
  const z = (share - fair) / Math.sqrt((fair * (1 - fair)) / games);
  const signed = (v: number, digits: number): string => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;
  return `${(share * 100).toFixed(0).padStart(3)}% of ${games} (${signed((share - fair) * 100, 0)}, z ${signed(z, 1)})`;
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
}

function report(results: GameResult[], seconds: number): void {
  const finished = results.filter((r) => r.finished).length;
  console.log(`${MODE} N=${N} ${DIFF} ${PERSONALITY} games=${results.length} seeds=${SEED_BASE}-${SEED_BASE + GAMES - 1} | finished ${finished} | avg turns ${mean(results.map((r) => r.turns)).toFixed(0)} | ${seconds}s`);

  console.log(`\nWin share by tribe (fair ${(100 / N).toFixed(0)}%)`);
  const rows = TRIBES.map((tribe) => {
    const seats = results.flatMap((r) => r.tribes.map((id, i) => ({ r, id, i }))).filter((s) => s.id === tribe.id);
    const wins = seats.filter((s) => s.r.winner === s.i).length;
    return { tribe, seats, wins, share: wins / Math.max(1, seats.length) };
  }).sort((a, b) => b.share - a.share);
  for (const { tribe, seats, wins } of rows) {
    const villages = mean(seats.map((s) => s.r.villages[s.i]!)).toFixed(2);
    const score = mean(seats.map((s) => s.r.scores[s.i]!)).toFixed(0);
    console.log(`  ${tribe.code.padEnd(11)} ${winShare(wins, seats.length).padEnd(30)} villages ${villages}  score ${score}`);
  }

  console.log('\nWin share by seat');
  for (let i = 0; i < N; i++) console.log(`  seat ${i + 1}      ${winShare(results.filter((r) => r.winner === i).length, results.length)}`);

  console.log('\nWinner points by source (without achievements)');
  const points = new Map<string, number>();
  for (const r of results) for (const p of r.winnerPoints) points.set(p.label, (points.get(p.label) ?? 0) + p.score);
  const total = [...points.values()].reduce((a, b) => a + b, 0);
  for (const [label, sum] of [...points].sort((a, b) => b[1] - a[1])) {
    if (sum > 0) console.log(`  ${label.padEnd(20)} ${(sum / results.length).toFixed(0).padStart(5)}  ${((100 * sum) / total).toFixed(0).padStart(3)}%`);
  }
}

/** vite-node's own entry file, then this script and its arguments. */
const VITE_NODE_ARGS = ['node_modules/vite-node/vite-node.mjs', 'tools/ai-tribes.ts', '--', ...args];

if (SHARD !== undefined) {
  playShard(Number(SHARD));
} else {
  const start = performance.now();
  const shards = await Promise.all(Array.from({ length: JOBS }, (_, i) => runShard(i)));
  report(shards.flat(), Math.round((performance.now() - start) / 1000));
}
