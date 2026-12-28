import type { Container } from 'pixi.js';
import { DealSide, FontSize, ResourceKind } from '@enums';
import { t } from '../../i18n';
import { THEME } from '../../gfx/theme';
import type { Resources } from '../../game/economy/resources';
import type { GameMap, MapTile } from '../../game/map/map-gen';
import type { Player } from '../../game/players';
import { goodsValue, type Order, paymentValue, priceInRange, priceRange, TRADE_VALUE } from '../../game/trade';
import { makeDealLabel, makeDealLine } from '../kit/deal-line';
import { makeFlow } from '../kit/flow';
import { makeResourceStepper } from '../kit/resource-stepper';
import { makeRichLabel } from '../kit/rich-label';
import { Stack } from '../kit/stack';
import { goodsText, makeVillagePicker, moneyToken } from './trade-parts';
import { canSupply, heldAt, ownVillages, pickVillage, type VillageAt } from './trade-village';

const GAP = 8;
const BLOCK_GAP = 16;

export interface OfferDraft {
  orderId: number;
  payment: Resources;
  village: VillageAt | null;
}

/** A new offer asks for the fair price: money, or food for an order of money. */
export function newOffer(order: Order): OfferDraft {
  const asked = order.resource === ResourceKind.MONEY ? ResourceKind.FOOD : ResourceKind.MONEY;
  return { orderId: order.id, payment: { money: 0, wood: 0, stone: 0, ore: 0, food: 0, [asked]: goodsValue(order.resource, order.quantity) }, village: null };
}

/** The village the goods are sent from: the picked one, else the first (capital before others) that has enough. */
export function offerVillage(map: GameMap, player: Player, order: Order, at: VillageAt | null): MapTile | undefined {
  const able = ownVillages(map, player.index).filter((v) => canSupply(map, player, v, order.resource, order.quantity));
  return pickVillage(able, at);
}

/** An offer for someone's order: what you give, what you get, where from. `change` applies an edit and redraws. */
export function makeOfferForm(map: GameMap, player: Player, order: Order, draft: OfferDraft, width: number, change: (edit: Partial<OfferDraft>) => void): Container {
  const form = new Stack(BLOCK_GAP);
  form.add(makeDealLine([{ side: DealSide.GIVE, amount: goodsText(order) }], width));

  const { min, max } = priceRange(order.resource, order.quantity);
  const value = paymentValue(draft.payment);
  const get = new Stack(GAP);
  get.add(makeDealLabel(DealSide.GET));
  const colW = (width - BLOCK_GAP) / 2;
  const steppers = Object.values(ResourceKind).filter((k) => k !== order.resource).map((k) => makeResourceStepper({
    icon: k,
    value: draft.payment[k],
    width: colW,
    canRemove: draft.payment[k] > 0,
    canAdd: value + TRADE_VALUE[k] <= max,
    onChange: (delta) => change({ payment: { ...draft.payment, [k]: draft.payment[k] + delta } }),
  }));
  const rowGap = Math.min(BLOCK_GAP, Math.max(GAP, width - steppers[0]!.width * 2));
  get.add(makeFlow(steppers, steppers[0]!.width * 2 + rowGap, rowGap, GAP));
  get.add(makeRichLabel(t('trade.allowed', { value: moneyToken(value), min, max: moneyToken(max) }), {
    fontSize: FontSize.VERY_SMALL,
    fill: priceInRange(order.resource, order.quantity, draft.payment) ? THEME.textMuted : THEME.status.errorText,
    width,
  }));
  form.add(get.el);

  const picker = makeVillagePicker(
    t('trade.yourVillage'),
    ownVillages(map, player.index).map((village) => ({ village, disabled: !canSupply(map, player, village, order.resource, order.quantity) })),
    (v) => (order.resource === ResourceKind.MONEY ? '' : `[${order.resource}:${heldAt(map, player, v, order.resource)}]`),
    offerVillage(map, player, order, draft.village),
    width,
    (v) => change({ village: { q: v.q, r: v.r } }),
  );
  if (picker) form.add(picker);
  return form.el;
}
