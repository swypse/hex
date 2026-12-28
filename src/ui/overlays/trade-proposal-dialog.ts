import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { gameController } from '../../controller/game-controller';
import { useGameStore } from '../../store/game-store';
import { type UIHost } from '../host';
import { Button } from '../kit/button';
import { Popup } from '../kit/popup';
import { Stack } from '../kit/stack';
import { PopupDialog } from './popup-dialog';
import { makeProposalRow } from './trade-parts';
import { OverlayKind } from '@enums';

const WIDTH = 460;
const ROW_GAP = 12;

/** Every proposal waiting for the player's orders, each with its own Accept and Decline. */
export class TradeProposalDialog extends PopupDialog {
  private unsub: (() => void) | null = null;

  mount(host: UIHost, root: Container): void {
    const close = (): void => useGameStore.getState().setOverlay(null);
    const popup = new Popup({
      app: host.app,
      title: t('trade.proposalTitle'),
      width: WIDTH,
      buttons: [new Button({ label: t('trade.later'), onClick: close })],
      onClose: close,
      closeOnBackdrop: false,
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

  private render(): void {
    const popup = this.popup;
    const sim = gameController.getSim();
    const s = useGameStore.getState();
    if (!popup || !sim || s.overlay?.kind !== OverlayKind.TRADE_PROPOSAL) return;
    const rows = sim.trading.ordersOf(s.localPlayerIndex).flatMap((order) => order.proposals.map((proposal) => ({ order, proposal })));
    if (rows.length === 0) {
      s.setOverlay(null);
      return;
    }
    popup.content.removeChildren().forEach((c) => c.destroy({ children: true }));
    const list = new Stack(ROW_GAP);
    rows.forEach(({ order, proposal }, i) => {
      if (i > 0) list.separator(popup.contentWidth);
      list.add(makeProposalRow(order, proposal, sim.players[proposal.seller], true, popup.contentWidth));
    });
    popup.content.addChild(list.el);
    popup.reflow();
  }
}
