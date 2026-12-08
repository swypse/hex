import { Container } from 'pixi.js';
import { makeLabel } from '../../gfx/label';
import { APP_VERSION_LABEL } from '../../util/app-version';
import { type UIHost, type Widget } from '../host';
import { isWideScreen, TOOLBAR_HEIGHT, TURN_BAR_GAP, TURN_BAR_HEIGHT } from './layout';
import { FontSize } from '@enums';

const MARGIN = 4;
const ALPHA = 0.4;

/** Faint build version in the bottom-left corner, so screenshots tell which build they come from. */
export class HudVersion implements Widget {
  private el: Container | null = null;
  private host: UIHost | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const el = makeLabel(APP_VERSION_LABEL, { fontSize: FontSize.VERY_SMALL, fill: 0xffffff });
    el.alpha = ALPHA;
    el.eventMode = 'none';
    root.addChild(el);
    this.el = el;
    this.layout();
    window.addEventListener('resize', this.layout);
  }

  private layout = (): void => {
    if (!this.el || !this.host) return;
    const { width, height } = this.host.app.screen;
    // A narrow screen's toolbar spans the whole bottom: sit above it.
    const bottom = isWideScreen(width) ? 0 : TOOLBAR_HEIGHT + TURN_BAR_HEIGHT + TURN_BAR_GAP;
    this.el.position.set(MARGIN, height - bottom - this.el.height - MARGIN);
  };

  destroy(): void {
    window.removeEventListener('resize', this.layout);
    this.el?.destroy({ children: true });
    this.el = null;
    this.host = null;
  }
}
