import { Container, Graphics } from 'pixi.js';
import { THEME } from '../gfx/theme';
import { markDirty } from '../gfx/render-gate';
import { makeLoadingLabel, placeLoadingLabel } from './kit/loading-label';
import type { UIHost } from './host';

let pending = false;

/** Paints a full-screen "Loading..." before running `action`, so a tap that starts heavy
 *  synchronous work does not look like a frozen button. Further taps are ignored meanwhile. */
export function showLoadingThen(host: UIHost, action: () => void): void {
  if (pending) return;
  pending = true;
  const { width, height } = host.app.screen;
  const cover = new Container();
  cover.eventMode = 'static';
  const label = makeLoadingLabel();
  placeLoadingLabel(label, width, height);
  cover.addChild(new Graphics().rect(0, 0, width, height).fill(THEME.bg), label);
  host.overlayLayer.addChild(cover);
  markDirty();
  // The second frame callback runs after the first has been painted.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try {
      action();
    } finally {
      cover.destroy({ children: true });
      pending = false;
      markDirty();
    }
  }));
}
