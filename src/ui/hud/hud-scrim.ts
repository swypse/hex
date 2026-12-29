import { destroyingDrawn } from '../../gfx/suppress-pixi-warnings';
import { THEME } from '../../gfx/theme';
import { Color, Container, FillGradient, Graphics } from 'pixi.js';
import { type UIHost, type Widget } from '../host';
import { ScrimSide } from '@enums';

/** Height of the full-width top scrim band. */
const TOP_BAND_H = 70;
/** Height of the full-width bottom scrim band. */
const BOTTOM_BAND_H = 90;

export interface HudScrimOptions {
  /** 'top' fades opaque→transparent downward; 'bottom' is the mirror. */
  side?: ScrimSide;
}

/** Full-width edge scrim: the screen background color, strongest at the very edge of the screen fading to
 *  transparent away from it (the bottom scrim is mirrored: transparent at its
 *  top, strongest at the screen edge). Mounted FIRST in the game HUD so it
 *  renders above the map and every tile but below all HUD widgets (resource
 *  panel, player icons, scores, turn bar). Non-interactive. */
export class HudScrim implements Widget {
  private readonly side: ScrimSide;
  private el: Graphics | null = null;
  private host: UIHost | null = null;
  private onResize: (() => void) | null = null;
  private gradient: FillGradient | null = null;

  constructor(opts: HudScrimOptions = {}) {
    this.side = opts.side ?? ScrimSide.TOP;
  }

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const band = new Graphics();
    band.eventMode = 'none';
    root.addChild(band);
    this.el = band;
    this.layout();
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  private layout = (): void => {
    if (!this.el || !this.host) return;
    const screenW = this.host.app.screen.width;
    const screenH = this.host.app.screen.height;
    const bandH = this.side === ScrimSide.TOP ? TOP_BAND_H : BOTTOM_BAND_H;
    this.el.clear();
    destroyingDrawn(() => this.gradient?.destroy());
    // Fade from 0.8 alpha at the screen edge to fully transparent away from it.
    // One gradient fill (rather than stacked alpha-stepped rects) so the fade
    // is smooth with no visible banding lines.
    const edge = this.side === ScrimSide.TOP ? 0.8 : 0;
    const away = this.side === ScrimSide.TOP ? 0 : 0.8;
    const [r, g, b] = new Color(THEME.bg).toRgbArray();
    const gradient = new FillGradient({
      type: 'linear',
      start: { x: 0, y: 0 },
      end: { x: 0, y: bandH },
      colorStops: [
        { offset: 0, color: [r!, g!, b!, edge] },
        { offset: 1, color: [r!, g!, b!, away] },
      ],
      textureSpace: 'global',
    });
    this.el.rect(0, 0, screenW, bandH).fill(gradient);
    this.gradient = gradient;
    this.el.position.set(0, this.side === ScrimSide.TOP ? 0 : screenH - bandH);
  };

  destroy(): void {
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.onResize = null;
    destroyingDrawn(() => this.gradient?.destroy());
    this.gradient = null;
    this.el?.destroy({ children: true });
    this.el = null;
    this.host = null;
  }
}