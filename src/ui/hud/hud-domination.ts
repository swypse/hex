import { BitmapText, Container, Graphics } from 'pixi.js';
import { dominationRoundsLeft } from '../../game/domination';
import { knownTribeName } from '../../game/known-tribe-name';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { t } from '../../i18n';
import { useGameStore } from '../../store/game-store';
import { type UIHost, type Widget } from '../host';
import { SCORE_TEXT_Y } from './layout';
import { FontSize, GameFont, Screen } from '@enums';

/** Distance from the points' centre to the top of the plate. */
const TOP_GAP = 18;
/** Room kept free on each side of the screen (weather list, buttons). */
const SIDE_MARGIN = 84;
const MAX_WIDTH = 480;
const PLATE_ALPHA = 0.6;
const PLATE_RADIUS = 6;
const PLATE_PAD_X = 12;
const PLATE_PAD_Y = 6;

/** Who dominates the map and the turns left to victory, on a dark plate below the points. */
export class HudDomination implements Widget {
  private el: Container | null = null;
  private plate: Graphics | null = null;
  private text: BitmapText | null = null;
  private host: UIHost | null = null;
  private unsub: (() => void) | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    this.el = new Container();
    this.el.eventMode = 'none';
    this.plate = new Graphics();
    this.text = makeLabel('', { font: GameFont.SEMIBOLD, fontSize: FontSize.NORMAL, align: 'center', wordWrap: true, wordWrapWidth: MAX_WIDTH });
    this.text.anchor.set(0.5, 0);
    this.text.y = PLATE_PAD_Y;
    this.el.addChild(this.plate, this.text);
    root.addChild(this.el);
    this.update();
    this.unsub = useGameStore.subscribe(this.update);
    window.addEventListener('resize', this.update);
  }

  private update = (): void => {
    if (!this.el || !this.plate || !this.text || !this.host) return;
    const s = useGameStore.getState();
    const { domination } = s;
    this.el.visible = domination !== null && s.screen === Screen.GAME && !s.gameOver;
    if (!domination || !this.el.visible) return;
    const own = domination.playerIndex === s.localPlayerIndex;
    const width = this.host.app.screen.width;
    this.el.position.set(width / 2, SCORE_TEXT_Y + TOP_GAP);
    const text = t(own ? 'hud.dominationYou' : 'hud.domination', {
      tribe: knownTribeName(s.players, s.localPlayerIndex, domination.playerIndex),
      turns: dominationRoundsLeft(domination),
    });
    const wrap = Math.min(MAX_WIDTH, width - SIDE_MARGIN * 2);
    if (text === this.text.text && wrap === this.text.style.wordWrapWidth) return;
    this.text.style.wordWrapWidth = wrap;
    this.text.style.fill = own ? THEME.status.goodText : THEME.status.warningText;
    this.text.text = text;
    const w = this.text.width + PLATE_PAD_X * 2;
    this.plate.clear().roundRect(-w / 2, 0, w, this.text.height + PLATE_PAD_Y * 2, PLATE_RADIUS).fill({ color: THEME.black, alpha: PLATE_ALPHA });
  };

  destroy(): void {
    this.unsub?.();
    this.unsub = null;
    window.removeEventListener('resize', this.update);
    this.el?.destroy({ children: true });
    this.el = null;
    this.plate = null;
    this.text = null;
    this.host = null;
  }
}
