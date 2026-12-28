import { Container, Graphics } from 'pixi.js';
import { makeLabel } from '../../gfx/label';
import { FontSize } from '@enums';
import { THEME } from '../../gfx/theme';

const KEY_PAD_X = 6;
const KEY_PAD_Y = 3;
const KEY_RADIUS = 4;
const KEY_TO_LABEL_GAP = 6;
const ITEM_GAP = 18;
const BACK_PAD = 6;

export interface KeyHint {
  /** Key cap text, e.g. '↑↓' or 'Enter'. */
  key: string;
  /** What the key does. */
  label: string;
}

/** A horizontal row of key-cap chips with captions: `[↑↓] Select  [Enter] Confirm`. */
export class KeyHints extends Container {
  constructor(hints: readonly KeyHint[]) {
    super();
    let x = 0;
    for (const hint of hints) {
      const key = makeLabel(hint.key, { fontSize: FontSize.VERY_SMALL, fill: THEME.white });
      const capW = key.width + KEY_PAD_X * 2;
      const capH = key.height + KEY_PAD_Y * 2;
      const cap = new Graphics()
        .roundRect(0, 0, capW, capH, KEY_RADIUS)
        .fill({ color: THEME.white, alpha: 0.12 })
        .stroke({ color: THEME.white, alpha: 0.45, width: 1 });
      cap.position.set(x, 0);
      key.position.set(x + KEY_PAD_X, KEY_PAD_Y);
      const label = makeLabel(hint.label, { fontSize: FontSize.VERY_SMALL, fill: THEME.textMuted });
      label.position.set(x + capW + KEY_TO_LABEL_GAP, (capH - label.height) / 2);
      this.addChild(cap, key, label);
      x += capW + KEY_TO_LABEL_GAP + label.width + ITEM_GAP;
    }
    // A dark backing keeps the row readable over the start screen's terrain.
    const bounds = this.getLocalBounds();
    this.addChildAt(new Graphics()
      .roundRect(-BACK_PAD, -BACK_PAD, bounds.width + BACK_PAD * 2, bounds.height + BACK_PAD * 2, KEY_RADIUS)
      .fill({ color: THEME.black, alpha: 0.55 }), 0);
  }
}

/** Screen margins for `placeKeyHints`. */
const HINTS_LEFT = 16;
const HINTS_BOTTOM = 14;

/** Puts the hints row in the shared spot of the menu screens: the bottom-left corner. */
export function placeKeyHints(hints: KeyHints, screenH: number): void {
  hints.position.set(HINTS_LEFT, screenH - hints.height - HINTS_BOTTOM);
}
