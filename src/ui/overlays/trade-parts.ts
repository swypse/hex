import type { Container } from 'pixi.js';
import { ButtonStyle, DealSide, FontSize, ResourceKind } from '@enums';
import { t } from '../../i18n';
import { gameController } from '../../controller/game-controller';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { resourceTokens } from '../../game/economy/resources';
import type { MapTile } from '../../game/map/map-gen';
import type { Player } from '../../game/players';
import { goodsCost, type Order, type Proposal } from '../../game/trade';
import { tribeById } from '../../game/tribes';
import { Button } from '../kit/button';
import { makeDealRow } from '../kit/deal-row';
import { makeVillageChips, type VillageChoice } from '../kit/village-chips';
import { Stack } from '../kit/stack';
import { villageName } from './trade-village';

const PICKER_GAP = 8;

export const moneyToken = (n: number): string => `[${ResourceKind.MONEY}:${n}]`;

export const goodsText = (order: Pick<Order, 'resource' | 'quantity'>): string => resourceTokens(goodsCost(order.resource, order.quantity));

/** Name and icon of the player's tribe. */
export function traderOf(player: Player | undefined): { title: string; iconKey?: string } {
  const tribe = player ? tribeById(player.tribe) : undefined;
  return { title: tribe?.name ?? t('ui.unknownTribe'), iconKey: tribe ? `${tribe.code}-icon.png` : undefined };
}

export function rowButton(label: string, onClick: () => void, style: ButtonStyle, disabled = false): Button {
  return new Button({ label, onClick, style, disabled, fontSize: FontSize.VERY_SMALL, paddingX: 12 });
}

/** An offer on the player's own order: what they get and pay, Accept and Decline. */
export function makeProposalRow(order: Order, proposal: Proposal, seller: Player | undefined, canAct: boolean, width: number): Container {
  const affordable = gameController.trade.canAccept(order, proposal);
  return makeDealRow({
    width,
    ...traderOf(seller),
    parts: [
      { side: DealSide.GET, amount: goodsText(order) },
      { side: DealSide.PAY, amount: resourceTokens(proposal.payment), missing: !affordable },
    ],
    buttons: canAct
      ? [
          rowButton(t('trade.accept'), () => gameController.trade.accept(order.id, proposal.seller), ButtonStyle.SUCCESS, !affordable),
          rowButton(t('trade.decline'), () => gameController.trade.decline(order.id, proposal.seller), ButtonStyle.POPUP_OUTLINE),
        ]
      : [],
  });
}

/** Caption and village chips; null with a single village: there is nothing to choose. */
export function makeVillagePicker(caption: string, choices: Omit<VillageChoice, 'label'>[], stock: (v: MapTile) => string, chosen: MapTile | undefined, width: number, onSelect: (v: MapTile) => void): Container | null {
  if (choices.length < 2) return null;
  const stack = new Stack(PICKER_GAP);
  stack.add(makeLabel(caption, { fontSize: FontSize.SMALL, fill: THEME.textMuted }));
  stack.add(makeVillageChips(choices.map((c) => ({ ...c, label: `${villageName(c.village)} ${stock(c.village)}` })), chosen, width, onSelect));
  return stack.el;
}
