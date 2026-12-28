import { Circle, Container, Graphics } from 'pixi.js';
import { DealSide, FontSize, ResourceKind } from '@enums';
import { t } from '../../i18n';
import { RESOURCE_ICONS } from '../../gfx/resource-icons';
import { THEME } from '../../gfx/theme';
import type { GameMap, MapTile } from '../../game/map/map-gen';
import type { Player } from '../../game/players';
import { MAX_ORDER_QUANTITY, orderFee, priceRange } from '../../game/trade';
import { makeDealLabel, makeDealLine } from '../kit/deal-line';
import { makeFlow } from '../kit/flow';
import { makeIcon } from '../kit/icon';
import { makeResourceStepper } from '../kit/resource-stepper';
import { makeRichLabel } from '../kit/rich-label';
import { Stack } from '../kit/stack';
import { makeVillagePicker, moneyToken } from './trade-parts';
import { heldAt, ownVillages, pickVillage, type VillageAt } from './trade-village';

const RADIUS = 20;
const GAP = 8;
const BLOCK_GAP = 16;
const RING = 3;
const STEPPER_WIDTH = 120;

export interface OrderDraft {
  resource: ResourceKind;
  quantity: number;
  deliverTo: VillageAt | null;
}

/** A round resource button; the chosen one has a bright ring. */
function resourceCircle(kind: ResourceKind, chosen: boolean, onClick: () => void): Container {
  const item = new Container();
  item.eventMode = 'static';
  item.cursor = 'pointer';
  item.hitArea = new Circle(RADIUS, RADIUS, RADIUS);
  const disc = new Graphics().circle(RADIUS, RADIUS, RADIUS).fill({ color: THEME.white, alpha: 0.09 });
  if (chosen) disc.circle(RADIUS, RADIUS, RADIUS - RING / 2).stroke({ width: RING, color: THEME.highlight });
  const icon = makeIcon(RESOURCE_ICONS[kind], RADIUS * 1.2);
  icon.anchor.set(0.5);
  icon.position.set(RADIUS, RADIUS);
  item.addChild(disc, icon);
  item.on('pointertap', onClick);
  return item;
}

/** The village the order is delivered to. */
export function orderVillage(map: GameMap, player: Player, draft: OrderDraft): MapTile | undefined {
  return pickVillage(ownVillages(map, player.index), draft.deliverTo);
}

/** New order: what you get, where to, what it costs. `change` applies an edit and redraws. */
export function makeOrderForm(map: GameMap, player: Player, draft: OrderDraft, width: number, change: (edit: Partial<OrderDraft>) => void): Container {
  const form = new Stack(BLOCK_GAP);
  const get = new Stack(GAP);
  get.add(makeDealLabel(DealSide.GET));
  const circles = makeFlow(Object.values(ResourceKind).map((k) => resourceCircle(k, k === draft.resource, () => change({ resource: k }))), width, GAP);
  const stepper = makeResourceStepper({
    value: draft.quantity,
    width: STEPPER_WIDTH,
    canRemove: draft.quantity > 1,
    canAdd: draft.quantity < MAX_ORDER_QUANTITY,
    onChange: (delta) => change({ quantity: draft.quantity + delta }),
  });
  get.add(makeFlow([circles, stepper], width, BLOCK_GAP, GAP));
  form.add(get.el);

  const picker = makeVillagePicker(
    t('trade.deliverTo'),
    ownVillages(map, player.index).map((village) => ({ village, disabled: false })),
    (v) => (draft.resource === ResourceKind.MONEY ? '' : `[${draft.resource}:${heldAt(map, player, v, draft.resource)}]`),
    orderVillage(map, player, draft),
    width,
    (v) => change({ deliverTo: { q: v.q, r: v.r } }),
  );
  if (picker) form.add(picker);

  const { min, max } = priceRange(draft.resource, draft.quantity);
  const pay = new Stack(2);
  pay.add(makeDealLine([{ side: DealSide.PAY, amount: t('trade.feeNow', { fee: moneyToken(orderFee(player)) }) }], width));
  pay.add(makeRichLabel(t('trade.payLater', { min, max: moneyToken(max) }), { fontSize: FontSize.VERY_SMALL, fill: THEME.textMuted, width }));
  form.add(pay.el);
  return form.el;
}
