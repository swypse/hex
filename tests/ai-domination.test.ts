import { describe, expect, it } from 'vitest';
import { DominationStake, Tribe } from '@enums';
import { chooseArmyTarget } from '@/game/ai/strategy/choose-army-target';
import { dominationStake } from '@/game/ai/strategy/domination-stake';
import type { GameMap } from '@/game/map/map-gen';
import { buildPlayers } from '@/game/players';
import { SeededRandom } from '@/util/random';
import { makeTestMap, tileAt } from './helpers/test-map';

function mapOf(villages: [q: number, r: number, owner: number][]): GameMap {
  const map = makeTestMap(4);
  for (const [q, r, owner] of villages) tileAt(map, q, r)!.settlement = { owner, level: 1, captureReady: false };
  return map;
}

describe('AI and the domination victory', () => {
  it('tells leading, threatened, one capture short and nothing apart', () => {
    const lead = mapOf([[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 1]]);
    expect(dominationStake(lead, 0)).toBe(DominationStake.LEADING);
    expect(dominationStake(lead, 1)).toBe(DominationStake.THREATENED);
    const close = mapOf([[0, 0, 0], [1, 0, 0], [-1, 0, 0], [2, 0, 1], [3, 0, 1]]);
    expect(dominationStake(close, 0)).toBe(DominationStake.CLOSE);
    expect(dominationStake(close, 1)).toBe(DominationStake.NONE);
    // One village each at the start is not a push for domination.
    expect(dominationStake(mapOf([[0, 0, 0], [2, 0, 1]]), 0)).toBe(DominationStake.NONE);
  });

  it('marches past a nearer village to one of the dominating player', () => {
    // Player 2 dominates; player 1's village is two hexes nearer.
    const map = mapOf([[-4, 0, 0], [-1, 0, 1], [1, 0, 2], [2, 0, 2], [3, 0, 2], [4, 0, 2]]);
    const me = buildPlayers(Tribe.Villagers, 2, new SeededRandom(1))[0]!;
    expect(chooseArmyTarget(map, me)).toEqual({ q: -1, r: 0 });
    expect(chooseArmyTarget(map, me, DominationStake.THREATENED)).toEqual({ q: 1, r: 0 });
  });
});
