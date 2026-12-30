import { t } from '../../i18n';
import { Container } from 'pixi.js';
import { gameController } from '../../controller/game-controller';
import { type UIHost } from '../host';
import { Button } from '../kit/button';
import { Popup } from '../kit/popup';
import { addPopupHint, PopupDialog } from './popup-dialog';

export class WatchPromptDialog extends PopupDialog {
  mount(host: UIHost, root: Container): void {
    const popup = new Popup({
      app: host.app,
      title: t('watch.title'),
      closeOnBackdrop: false,
      closeOnEscape: false,
    });

    const width = popup.buttonWidth(2, 180);
    popup.setButtons([
      new Button({ label: t('watch.watch'), width, onClick: () => gameController.watchGame() }),
      new Button({ label: t('watch.finish'), width, onClick: () => gameController.finishGameNow() }),
    ]);
    addPopupHint(popup, t('watch.body'));

    this.present(root, popup);
  }
}