import type { Container } from 'pixi.js';
import { FontSize } from '@enums';
import { type UIHost } from '../host';
import { BODY_LINE_HEIGHT, makeLabel } from '../../gfx/label';
import { Popup } from '../kit/popup';
import { THEME } from '../../gfx/theme';

/** Wrapped grey hint text at the top of a popup body; returns its height. */
export function addPopupHint(popup: Popup, text: string): number {
  const label = makeLabel(text, {
    fontSize: FontSize.SMALL,
    fill: THEME.textMuted,
    lineHeight: BODY_LINE_HEIGHT,
    wordWrap: true,
    wordWrapWidth: popup.contentWidth,
  });
  label.position.set(0, 0);
  popup.content.addChild(label);
  return label.height;
}

/** Base of the overlays that are a single Popup: owns it, plays its hide
 *  animation and destroys it. */
export abstract class PopupDialog {
  protected popup: Popup | null = null;

  abstract mount(host: UIHost, root: Container): void;

  /** Puts the finished popup on screen and keeps it for hide/destroy. */
  protected present(root: Container, popup: Popup): void {
    root.addChild(popup.el);
    this.popup = popup;
    popup.finish();
  }

  hide(onDone: () => void): void {
    if (this.popup) this.popup.animateOut(onDone);
    else onDone();
  }

  destroy(): void {
    this.popup?.destroy();
    this.popup = null;
  }
}
