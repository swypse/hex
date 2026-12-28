import { Container } from 'pixi.js';
import { DealSide, FontSize } from '@enums';
import { t } from '../../i18n';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { makeFlow } from './flow';
import { makeRichLabel } from './rich-label';

const LABEL_GAP = 6;
const SIDE_GAP = 18;
const LINE_GAP = 2;

const COLORS: Record<DealSide, number> = {
  [DealSide.GET]: THEME.status.goodText,
  [DealSide.PAY]: THEME.status.warningText,
  [DealSide.GIVE]: THEME.status.warningText,
};

export interface DealPart {
  side: DealSide;
  /** Rich text: resource tokens become icons. */
  amount: string;
  /** The player has too little of it. */
  missing?: boolean;
}

/** "You get" in green, "You pay" and "You give" in orange: the same everywhere in the market. */
export function makeDealLabel(side: DealSide): Container {
  return makeLabel(t(`trade.side.${side}`), { fontSize: FontSize.SMALL, fill: COLORS[side] });
}

/** `You get 5 <stone>   You pay 12 <coin>`, on two lines when it does not fit in one. */
export function makeDealLine(parts: DealPart[], width: number): Container {
  const sides = parts.map((p) => {
    const label = makeDealLabel(p.side);
    const amount = makeRichLabel(p.amount, { fontSize: FontSize.SMALL, fill: p.missing ? THEME.status.errorText : THEME.white, width: Math.max(80, width - label.width - LABEL_GAP) });
    return makeFlow([label, amount], width, LABEL_GAP);
  });
  return makeFlow(sides, width, SIDE_GAP, LINE_GAP);
}
