import { describe, expect, it } from 'vitest';
import { Tribe } from '@enums';
import { knownTribeName } from '@/game/known-tribe-name';
import { buildPlayers } from '@/game/players';
import { tribeById } from '@/game/tribes';
import { SeededRandom } from '@/util/random';

describe('knownTribeName', () => {
  it('names the own and met tribes and hides the others', () => {
    const players = buildPlayers(Tribe.Cats, 1, new SeededRandom(1));
    players[0]!.knownTribes = [Tribe.Cats];
    expect(knownTribeName(players, 0, 0)).toBe(tribeById(Tribe.Cats)!.name);
    expect(knownTribeName(players, 0, 1)).toBe('Unknown tribe');
    players[0]!.knownTribes = [Tribe.Cats, players[1]!.tribe];
    expect(knownTribeName(players, 0, 1)).toBe(tribeById(players[1]!.tribe)!.name);
  });
});
