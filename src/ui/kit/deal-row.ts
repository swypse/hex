import { Container } from 'pixi.js';
import { FontSize } from '@enums';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import type { Button } from './button';
import { makeDealLine, type DealPart } from './deal-line';
import { makeFlow } from './flow';
import { makeIcon } from './icon';
import { Stack } from './stack';

/** Between the text and the buttons. */
const BUTTONS_GAP = 10;
const ICON = 24;
const GAP = 6;
const LINE_GAP = 4;

interface DealRowOpts {
  width: number;
  /** Tribe icon of the other side. */
  iconKey?: string;
  title?: string;
  parts: DealPart[];
  /** Grey line below the deal. */
  note?: string;
  buttons: Button[];
}

/** One deal: who it is with, what the player gets and pays, and the buttons (to the right, or below on a narrow screen). */
export function makeDealRow(o: DealRowOpts): Container {
  const buttons = o.buttons.length > 0 ? makeFlow(o.buttons, o.width, GAP) : null;
  const build = (width: number): Container => {
    const text = new Stack(LINE_GAP);
    if (o.title) {
      const title = makeLabel(o.title, { fontSize: FontSize.SMALL, fill: THEME.white });
      const items: Container[] = [title];
      if (o.iconKey) {
        const icon = makeIcon(o.iconKey, ICON);
        icon.anchor.set(0);
        items.unshift(icon);
      }
      text.add(makeFlow(items, width, GAP));
    }
    text.add(makeDealLine(o.parts, width));
    if (o.note) text.add(makeLabel(o.note, { fontSize: FontSize.VERY_SMALL, fill: THEME.textMuted, wordWrap: true, wordWrapWidth: width }));
    return text.el;
  };

  const beside = buttons ? o.width - buttons.width - BUTTONS_GAP : o.width;
  let body = build(o.width);
  const below = !!buttons && body.width > beside;
  if (buttons && !below) {
    body.destroy({ children: true });
    body = build(beside);
  }
  const bodyH = body.getLocalBounds().maxY;
  const buttonsH = buttons?.height ?? 0;
  const h = Math.max(bodyH, buttonsH);
  const row = new Container();
  row.addChild(body);
  body.y = below ? 0 : (h - bodyH) / 2;
  if (buttons) {
    buttons.position.set(o.width - buttons.width, below ? bodyH + BUTTONS_GAP : (h - buttonsH) / 2);
    row.addChild(buttons);
  }
  return row;
}
