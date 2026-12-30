import { AiActionType, DefenseSource, UnitType } from '@enums';
import { describe, expect, it } from 'vitest';
import type { AiFlags } from '../src/game/ai/config/flags';
import type { Candidate } from '../src/game/ai/planner/candidates/candidate';
import type { CandidateContext } from '../src/game/ai/planner/candidates/candidate-context';
import { moveCandidate } from '../src/game/ai/planner/candidates/move-candidate';
import type { AiAction } from '../src/game/ai/types/action';
import type { GameMap, MapTile } from '../src/game/map/map-gen';
import { TileType } from '../src/game/map/tile-types';
import { defenseBuffs, FOREST_DEFENSE, MAX_FORTIFICATION, MOUNTAIN_DEFENSE } from '../src/game/units/buffs';
import { resolveCombat } from '../src/game/units/combat';
import type { Player } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { unitTypeFeatureLines } from '../src/game/units/unit-descriptions';
import { makeUnit } from '../src/game/units/units';
import en from '../src/i18n/locales/en';
import ru from '../src/i18n/locales/ru';
import { selectedInfoSections } from '../src/ui/hud/selected-info';
import { makeTestMap, tileAt } from './helpers/test-map';

const tile = (q: number, terrain: TileType, over: Partial<MapTile> = {}): MapTile => ({
  q, r: 0, terrain, settlement: null, unit: null, ownedBy: null, claimedByVillage: null, building: null, exploredBy: [0, 1], ...over,
});
const mapOf = (...tiles: MapTile[]): GameMap => ({ radius: 3, tiles, spawns: [] });

const aiPlayer = (aiFlags: Partial<AiFlags> = {}): Player => ({
  index: 0, tribe: Tribe.Cats, isHuman: false, name: 'ai', isActive: true, score: 0, kills: 0, skills: [], aiFlags,
  resources: { wood: 0, stone: 0, money: 0, ore: 0, food: 0 },
});

describe('terrain defense', () => {
  it.each([
    [TileType.TaigaForest, DefenseSource.FOREST, 2],
    [TileType.DesertMountain, DefenseSource.MOUNTAIN, 4],
  ])('terrain %s gives %s +%i', (terrain, source, amount) => {
    const t = tile(0, terrain);
    expect(defenseBuffs(mapOf(t), makeUnit(0, UnitType.WARRIOR, 0, 0), t)).toEqual([{ source, amount }]);
  });

  it('gives nothing on open land, to riders and knights, or to pirates', () => {
    const land = tile(0, TileType.GrasslandLand);
    const mountain = tile(0, TileType.GrasslandMountain);
    expect(defenseBuffs(mapOf(land), makeUnit(0, UnitType.WARRIOR, 0, 0), land)).toEqual([]);
    for (const type of [UnitType.RIDER, UnitType.KNIGHT]) expect(defenseBuffs(mapOf(mountain), makeUnit(0, type, 0, 0), mountain)).toEqual([]);
    expect(defenseBuffs(mapOf(mountain), makeUnit(-1, UnitType.PIRATE, 0, 0), mountain)).toEqual([]);
  });

  it('counts toward the shared limit of village, wall and tower', () => {
    const t = tile(0, TileType.GrasslandForest, { ownedBy: 0, settlement: { owner: 0, level: 1, captureReady: false, wall: true } });
    const total = defenseBuffs(mapOf(t), makeUnit(0, UnitType.WARRIOR, 0, 0), t).reduce((sum, b) => sum + b.amount, 0);
    expect(total).toBe(MAX_FORTIFICATION);
  });

  it('lowers the damage of an attack', () => {
    const damageOn = (terrain: TileType): number => {
      const target = tile(1, terrain, { unit: makeUnit(1, UnitType.WARRIOR, 1, 0) });
      const attacker = makeUnit(0, UnitType.WARRIOR, 0, 0);
      return resolveCombat(mapOf(tile(0, TileType.GrasslandLand, { unit: attacker }), target), attacker, target).attackerDamage;
    };
    expect([TileType.GrasslandLand, TileType.GrasslandForest, TileType.GrasslandMountain].map(damageOn)).toEqual([20, 19, 18]);
  });
});

describe('terrain defense texts', () => {
  it.each([['en', en], ['ru', ru]] as const)('%s: Climbing names the mountain bonus', (_, dict) => {
    expect((dict as Record<string, string>)['skill.climbing.desc']).toContain(`+${MOUNTAIN_DEFENSE} `);
  });

  it('riders and knights are told they get no bonus', () => {
    for (const type of [UnitType.RIDER, UnitType.KNIGHT]) expect(unitTypeFeatureLines(type).some((line) => /forests? (and|or) mountains?/i.test(line)), type).toBe(true);
    expect(FOREST_DEFENSE).toBe(2);
  });
});

describe('selected empty hex', () => {
  it.each([[TileType.GrasslandForest, '+2'], [TileType.GrasslandMountain, '+4'], [TileType.GrasslandLand, null]])('terrain %s shows defense %s', (terrain, text) => {
    const t = tile(0, terrain);
    const human = aiPlayer();
    const [ground] = selectedInfoSections({ map: mapOf(t), tile: t, players: [human], human, turn: 1 });
    expect(ground!.rows.flatMap((row) => row.items).find((item) => item.icon === 'def-32')?.text ?? null).toBe(text);
  });
});

describe('ai cover', () => {
  /** Where a warrior at (0,0) strikes the enemy at (1,1) from, when `forest` is one of the two cells between them. */
  function strikesFrom(forest: [number, number], cover: boolean): string {
    const map = makeTestMap(3);
    for (const t of map.tiles) t.exploredBy = [0, 1];
    const at = (q: number, r: number): MapTile => tileAt(map, q, r)!;
    at(0, 0).unit = makeUnit(0, UnitType.WARRIOR, 0, 0);
    at(1, 1).unit = makeUnit(1, UnitType.WARRIOR, 1, 1);
    at(...forest).terrain = TileType.GrasslandForest;
    const state = { moved: new Set(), acted: new Set(), upgraded: new Set(), spawned: new Set(), built: new Set(), opened: new Set(), occupied: new Set() };
    const candidates: Candidate[] = [];
    moveCandidate({ map, player: aiPlayer({ cover }), state, jitter: () => 0 } as unknown as CandidateContext, at(0, 0), at(0, 0).unit!, candidates);
    const [move, attack] = candidates[0]!.action as AiAction[];
    expect(attack!.type).toBe(AiActionType.ATTACK);
    return move!.type === AiActionType.MOVE ? `${move.q},${move.r}` : 'none';
  }

  it('strikes from the forest when it is as near as open land', () => {
    expect(strikesFrom([1, 0], true)).toBe('1,0');
    expect(strikesFrom([0, 1], true)).toBe('0,1');
  });

  it('ignores cover with the flag off', () => {
    expect(strikesFrom([1, 0], false)).toBe(strikesFrom([0, 1], false));
  });
});
