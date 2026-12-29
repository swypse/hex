import { Container, BitmapText, Rectangle } from 'pixi.js';
import { t } from '../../i18n';
import { seasonForTurn, seasonTurn, SEASON_LENGTH } from '../../game/season';
import { useGameStore } from '../../store/game-store';
import { type UIHost, type Widget } from '../host';
import { BODY_LINE_HEIGHT, makeLabel } from '../../gfx/label';
import { Popup, POPUP_BODY_SIZE } from '../kit/popup';
import { SCORE_PAD, SCORE_TEXT_Y } from './layout';
import { seasonIconLayers } from './season-icon-layers';
import { makeWeatherIcon } from '../../gfx/weather-icons';
import { FontSize, GameFont } from '@enums';
import { THEME } from '../../gfx/theme';

const SEASON_FONT_SIZE = FontSize.NORMAL;
const ICON_SIZE = 28;
const ICON_LABEL_GAP = 6;

/** Season icon (with the active weather drawn over it) and label in the top-left corner, level with the score text.
 *  Tapping it opens a card explaining seasons and winter ice. */
export class HudSeason implements Widget {
  private el: Container | null = null;
  private icon: Container | null = null;
  private text: BitmapText | null = null;
  private host: UIHost | null = null;
  private popup: Popup | null = null;
  private unsub: (() => void) | null = null;
  private lastLabel = '';
  private lastLayers = '';

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const text = makeLabel('', { font: GameFont.SEMIBOLD, fontSize: SEASON_FONT_SIZE, fill: THEME.white });
    text.anchor.set(0, 0.5);
    text.x = ICON_SIZE + ICON_LABEL_GAP;
    const icon = new Container();
    icon.x = ICON_SIZE / 2;
    const el = new Container();
    el.position.set(SCORE_PAD, SCORE_TEXT_Y);
    el.eventMode = 'static';
    el.cursor = 'pointer';
    el.on('pointertap', () => this.openPopup());
    el.addChild(icon, text);
    root.addChild(el);
    this.el = el;
    this.icon = icon;
    this.text = text;
    this.update();
    this.unsub = useGameStore.subscribe(() => this.update());
  }

  private update(): void {
    if (!this.el || !this.icon || !this.text) return;
    const { turn, weather } = useGameStore.getState();
    const layers = seasonIconLayers(seasonForTurn(turn), weather);
    if (layers.join() !== this.lastLayers) {
      this.lastLayers = layers.join();
      for (const old of this.icon.removeChildren()) old.destroy();
      this.icon.addChild(...layers.map((layer) => makeWeatherIcon(layer, ICON_SIZE)));
    }
    const label = `${t(`season.${seasonForTurn(turn)}` as never)} ${seasonTurn(turn)}/${SEASON_LENGTH}`;
    if (label === this.lastLabel) return;
    this.lastLabel = label;
    this.text.text = label;
    this.el.hitArea = new Rectangle(0, -ICON_SIZE / 2, this.text.x + this.text.width, ICON_SIZE);
  }

  private openPopup(): void {
    if (!this.host) return;
    this.closePopup();
    const onDone = (): void => this.closePopup();
    const popup = new Popup({
      app: this.host.app,
      title: t('season.popup.title'),
      modal: false,
      width: 320,
      onClose: onDone,
      closeOnEscape: true,
      onTap: onDone,
    });
    const body = makeLabel(
      [
        t('season.popup.length', { turns: SEASON_LENGTH }),
        t('season.popup.winter'),
        t('season.popup.spring'),
      ].join('\n\n'),
      { fontSize: POPUP_BODY_SIZE, fill: THEME.text, lineHeight: BODY_LINE_HEIGHT, wordWrap: true, wordWrapWidth: popup.contentWidth },
    );
    body.position.set(0, 0);
    popup.content.addChild(body);
    this.host.overlayLayer.addChild(popup.el);
    popup.finish();
    this.popup = popup;
  }

  private closePopup(): void {
    this.popup?.destroy();
    this.popup = null;
  }

  destroy(): void {
    this.unsub?.();
    this.unsub = null;
    this.closePopup();
    this.el?.destroy({ children: true });
    this.el = null;
    this.icon = null;
    this.text = null;
    this.host = null;
  }
}
