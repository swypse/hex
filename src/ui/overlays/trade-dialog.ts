import { Container } from 'pixi.js';
import { ButtonStyle, DealSide, FontSize, ResourceKind } from '@enums';
import { t } from '../../i18n';
import { gameController } from '../../controller/game-controller';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { resourceTokens } from '../../game/economy/resources';
import { tileAt } from '../../game/map/tile-index';
import type { Player } from '../../game/players';
import type { Simulator } from '../../game/simulator';
import { MAX_OPEN_ORDERS, type Order, orderFee, priceInRange } from '../../game/trade';
import { useGameStore } from '../../store/game-store';
import { type UIHost } from '../host';
import { Button } from '../kit/button';
import { makeDealRow } from '../kit/deal-row';
import { Popup } from '../kit/popup';
import { Stack } from '../kit/stack';
import { PopupDialog } from './popup-dialog';
import { makeOfferForm, newOffer, type OfferDraft, offerVillage } from './trade-offer-form';
import { makeOrderForm, type OrderDraft, orderVillage } from './trade-order-form';
import { rowButton, goodsText, makeProposalRow, traderOf } from './trade-parts';
import { heldAt, ownVillages, villageName } from './trade-village';

const WIDTH = 460;
const GAP = 12;
/** Offers on an own order stand under it, shifted right. */
const OFFER_INDENT = 14;
const SECTION_GAP = 8;
const MAX_HEIGHT_SHARE = 0.85;

/** The market: own orders with the offers on them, other players' orders, and the two forms (new order, offer). */
export class TradeDialog extends PopupDialog {
  private unsub: (() => void) | null = null;
  private footer: Button[] = [];
  private readonly order: OrderDraft = { resource: ResourceKind.STONE, quantity: 5, deliverTo: null };
  private orderFormOpen = false;
  /** The offer being filled in, if any. */
  private offer: OfferDraft | null = null;
  /** The page on screen: another one starts from its top. */
  private page = '';

  mount(host: UIHost, root: Container): void {
    const popup = new Popup({
      app: host.app,
      title: t('trade.title'),
      width: WIDTH,
      maxHeightShare: MAX_HEIGHT_SHARE,
      scrollbar: true,
      // No backdrop and no blocking: the map can still be panned and zoomed behind the market.
      modal: false,
      closeOnBackdrop: false,
      onClose: this.close,
    });
    this.present(root, popup);
    this.render();
    this.unsub = useGameStore.subscribe(() => this.render());
  }

  destroy(): void {
    this.unsub?.();
    this.unsub = null;
    super.destroy();
  }

  private readonly close = (): void => useGameStore.getState().setOverlay(null);

  private render(): void {
    const popup = this.popup;
    const sim = gameController.getSim();
    const s = useGameStore.getState();
    const local = s.players[s.localPlayerIndex];
    if (!popup || !sim || !local) return;
    const myTurn = s.currentPlayerIndex === local.index && !s.aiActive && !s.gameOver;
    const order = this.offer ? sim.trading.state.orders.find((o) => o.id === this.offer!.orderId) : undefined;
    // The order was filled or cancelled meanwhile.
    if (!order) this.offer = null;

    popup.content.removeChildren().forEach((c) => c.destroy({ children: true }));
    if (this.offer && order) this.renderOffer(popup, sim, local, order, this.offer, myTurn);
    else if (this.orderFormOpen) this.renderOrder(popup, sim, local, myTurn);
    else this.renderMarket(popup, sim, local, myTurn);
  }

  private show(popup: Popup, content: Container, buttons: Button[]): void {
    const page = this.offer ? `offer:${this.offer.orderId}` : String(this.orderFormOpen);
    if (page !== this.page) popup.scrollBy(null);
    this.page = page;
    popup.content.addChild(content);
    const old = this.footer;
    this.footer = buttons;
    popup.setButtons(buttons);
    old.forEach((b) => b.destroy({ children: true }));
  }

  private renderMarket(popup: Popup, sim: Simulator, local: Player, myTurn: boolean): void {
    const width = popup.contentWidth;
    const list = new Stack(GAP);
    const text = (value: string, fill: number): void => list.add(makeLabel(value, { fontSize: FontSize.SMALL, fill, wordWrap: true, wordWrapWidth: width }));
    const mine = sim.trading.ordersOf(local.index);
    const severalVillages = ownVillages(sim.map, local.index).length > 1;

    if (mine.length > 0) {
      text(t('trade.myOrder'), THEME.highlight);
      mine.forEach((o, i) => {
        if (i > 0) list.separator(width);
        const target = tileAt(sim.map, o.deliverTo.q, o.deliverTo.r);
        const notes = [
          ...(severalVillages && target ? [t('trade.deliverLine', { village: villageName(target) })] : []),
          ...(o.proposals.length === 0 ? [t('trade.noProposals')] : []),
        ];
        list.add(makeDealRow({
          width,
          parts: [{ side: DealSide.GET, amount: goodsText(o) }],
          note: notes.join(' · ') || undefined,
          buttons: myTurn ? [rowButton(t('trade.cancelOrder'), () => gameController.trade.cancelOrder(o.id), ButtonStyle.POPUP_OUTLINE)] : [],
        }));
        for (const p of o.proposals) list.add(makeProposalRow(o, p, sim.players[p.seller], myTurn, width - OFFER_INDENT), OFFER_INDENT);
      });
      list.space(SECTION_GAP);
    }

    text(t('trade.market'), THEME.highlight);
    const orders = sim.trading.visibleOrders(local);
    if (orders.length === 0) text(t('trade.marketEmpty'), THEME.textMuted);
    orders.forEach((o, i) => {
      if (i > 0) list.separator(width);
      list.add(this.marketRow(sim, local, o, myTurn, width));
    });

    const fee = orderFee(local);
    this.show(popup, list.el, [
      new Button({
        label: t('trade.newOrder'),
        disabled: !myTurn || local.resources.money < fee || mine.length >= MAX_OPEN_ORDERS,
        onClick: () => { this.orderFormOpen = true; this.render(); },
      }),
      new Button({ label: t('common.close'), onClick: this.close }),
    ]);
  }

  /** Someone's order: what the player would give, and their own offer on it, if any. */
  private marketRow(sim: Simulator, local: Player, o: Order, myTurn: boolean, width: number): Container {
    const own = o.proposals.find((p) => p.seller === local.index);
    const trader = traderOf(sim.players[o.buyer]);
    if (own) {
      return makeDealRow({
        width,
        ...trader,
        parts: [{ side: DealSide.GIVE, amount: goodsText(o) }, { side: DealSide.GET, amount: resourceTokens(own.payment) }],
        note: t('trade.waiting'),
        buttons: myTurn ? [rowButton(t('trade.withdraw'), () => gameController.trade.withdraw(o.id), ButtonStyle.POPUP_OUTLINE)] : [],
      });
    }
    const able = !!offerVillage(sim.map, local, o, null);
    const most = Math.max(0, ...ownVillages(sim.map, local.index).map((v) => heldAt(sim.map, local, v, o.resource)));
    return makeDealRow({
      width,
      ...trader,
      parts: [{ side: DealSide.GIVE, amount: goodsText(o), missing: !able }, { side: DealSide.GET, amount: t('trade.ownPrice') }],
      note: able ? undefined : t('trade.youHave', { have: most }),
      buttons: [rowButton(t('trade.propose'), () => { this.offer = newOffer(o); this.render(); }, ButtonStyle.POPUP, !myTurn || !able)],
    });
  }

  private renderOrder(popup: Popup, sim: Simulator, local: Player, myTurn: boolean): void {
    const fee = orderFee(local);
    const form = makeOrderForm(sim.map, local, this.order, popup.contentWidth, (edit) => {
      if (popup.wasDragged) return;
      Object.assign(this.order, edit);
      this.render();
    });
    const back = (): void => { this.orderFormOpen = false; this.render(); };
    this.show(popup, form, [
      new Button({
        label: t('trade.placeOrder'),
        suffix: { icon: 'gold-32', text: String(fee) },
        disabled: !myTurn || local.resources.money < fee,
        onClick: () => {
          const target = orderVillage(sim.map, local, this.order);
          this.orderFormOpen = false;
          gameController.trade.placeOrder(this.order.resource, this.order.quantity, target ? { q: target.q, r: target.r } : undefined);
          this.render();
        },
      }),
      new Button({ label: t('common.cancel'), onClick: back }),
    ]);
  }

  private renderOffer(popup: Popup, sim: Simulator, local: Player, order: Order, draft: OfferDraft, myTurn: boolean): void {
    const home = offerVillage(sim.map, local, order, draft.village);
    const { title } = traderOf(sim.players[order.buyer]);
    const page = new Stack(GAP);
    page.add(makeLabel(t('trade.offerTo', { name: title }), { fontSize: FontSize.SMALL, fill: THEME.highlight }));
    page.add(makeOfferForm(sim.map, local, order, draft, popup.contentWidth, (edit) => {
      if (popup.wasDragged) return;
      Object.assign(draft, edit);
      this.render();
    }));
    const back = (): void => { this.offer = null; this.render(); };
    this.show(popup, page.el, [
      new Button({
        label: t('trade.send'),
        disabled: !myTurn || !home || !priceInRange(order.resource, order.quantity, draft.payment),
        onClick: () => {
          this.offer = null;
          gameController.trade.propose(order.id, draft.payment, home ? { q: home.q, r: home.r } : undefined);
          this.render();
        },
      }),
      new Button({ label: t('common.cancel'), onClick: back }),
    ]);
  }
}
