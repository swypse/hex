import { GameMode, ResourceKind } from '@enums';
import { describe, expect, it } from 'vitest';
import { buildMultiplayerPlayers } from '../src/game/players';
import { Simulator } from '../src/game/simulator';
import { type Order, priceInRange, priceRange } from '../src/game/trade';
import { Tribe } from '../src/game/tribes';
import { newOffer, offerVillage } from '../src/ui/overlays/trade-offer-form';
import { makeVillagePicker } from '../src/ui/overlays/trade-parts';
import { orderVillage } from '../src/ui/overlays/trade-order-form';
import { heldAt, ownVillages } from '../src/ui/overlays/trade-village';
import { SeededRandom } from '../src/util/random';
import { makeTestMap, tileAt } from './helpers/test-map';

/** Player 0 owns the capital (0,0) with 2 stone and the village (3,0) with 8; they are not joined. */
function setup() {
  const map = makeTestMap(5);
  const [capital, second] = [2, 8].map((stone, i) => {
    const v = tileAt(map, i * 3, 0)!;
    v.settlement = { owner: 0, level: 1, captureReady: false, capital: i === 0, stock: { wood: 0, stone, ore: 0, food: 0 } };
    v.ownedBy = 0;
    return v;
  });
  const players = buildMultiplayerPlayers([{ name: 'A', tribe: Tribe.Cats }, { name: 'B', tribe: Tribe.Warriors }], 0, new SeededRandom(1));
  const sim = new Simulator(map, players, GameMode.TURNS30, { rng: () => 0.5 });
  return { map, player: sim.players[0]!, capital: capital!, second: second! };
}

const order = (resource: ResourceKind, quantity: number): Order => ({ id: 1, buyer: 1, resource, quantity, deliverTo: { q: 0, r: 0 }, turn: 1, proposals: [] });

describe('market forms', () => {
  it('delivers to the capital until another village is picked', () => {
    const { map, player, capital, second } = setup();
    const draft = { resource: ResourceKind.STONE, quantity: 5, deliverTo: null };
    expect(orderVillage(map, player, draft)).toBe(capital);
    expect(orderVillage(map, player, { ...draft, deliverTo: { q: 3, r: 0 } })).toBe(second);
  });

  it('sends goods from a village that has enough', () => {
    const { map, player, capital, second } = setup();
    expect(offerVillage(map, player, order(ResourceKind.STONE, 2), null)).toBe(capital);
    expect(offerVillage(map, player, order(ResourceKind.STONE, 5), null)).toBe(second);
    expect(offerVillage(map, player, order(ResourceKind.STONE, 5), { q: 0, r: 0 })).toBe(second);
    expect(offerVillage(map, player, order(ResourceKind.STONE, 9), null)).toBeUndefined();
  });

  it('shows the stock a village can really pay from', () => {
    const { map, player, capital, second } = setup();
    player.resources.money = 7;
    expect(heldAt(map, player, capital, ResourceKind.STONE)).toBe(2);
    expect(heldAt(map, player, second, ResourceKind.STONE)).toBe(8);
    expect(heldAt(map, player, second, ResourceKind.MONEY)).toBe(7);
  });

  it('starts an offer with a fair, allowed price', () => {
    for (const kind of Object.values(ResourceKind)) {
      for (const n of [1, 5, 10]) {
        const { payment } = newOffer(order(kind, n));
        expect(payment[kind]).toBe(0);
        expect(priceInRange(kind, n, payment)).toBe(true);
      }
    }
    expect(priceRange(ResourceKind.STONE, 5)).toEqual({ min: 11, max: 45 });
  });

  it('has no village picker with a single village', () => {
    const { map, player, second } = setup();
    second.settlement = null;
    const villages = ownVillages(map, player.index).map((village) => ({ village, disabled: false }));
    expect(villages).toHaveLength(1);
    expect(makeVillagePicker('Deliver to', villages, () => '', villages[0]!.village, 300, () => undefined)).toBeNull();
  });
});
