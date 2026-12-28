import { Container } from 'pixi.js';
import { FontSize, type ResourceKind } from '@enums';
import { makeLabel } from '../../gfx/label';
import { RESOURCE_ICONS } from '../../gfx/resource-icons';
import { THEME } from '../../gfx/theme';
import { clamp } from '../../util/math';
import { Button } from './button';
import { makeIcon } from './icon';

const ICON = 24;
const AMOUNT_WIDTH = 28;
const GAP = 4;
const MIN_BUTTON = 28;
const MAX_BUTTON = 40;

interface StepperOpts {
  icon?: ResourceKind;
  value: number;
  /** Space it may take; the - and + buttons grow to fill it. */
  width: number;
  canAdd: boolean;
  canRemove: boolean;
  onChange: (delta: 1 | -1) => void;
}

/** `[icon] [-] amount [+]`; the icon is optional. */
export function makeResourceStepper(o: StepperOpts): Container {
  const el = new Container();
  const lead = o.icon ? ICON + GAP : 0;
  const width = clamp(Math.floor((o.width - lead - AMOUNT_WIDTH - GAP * 2) / 2), MIN_BUTTON, MAX_BUTTON);
  const step = (label: string, delta: 1 | -1, enabled: boolean): Button =>
    new Button({ label, width, shadow: false, disabled: !enabled, fontSize: FontSize.SMALL, onClick: () => o.onChange(delta) });
  const minus = step('-', -1, o.canRemove);
  const plus = step('+', 1, o.canAdd);
  const mid = minus.boxHeight / 2;
  if (o.icon) {
    const icon = makeIcon(RESOURCE_ICONS[o.icon], ICON);
    icon.position.set(ICON / 2, mid);
    el.addChild(icon);
  }
  minus.x = lead;
  const amount = makeLabel(String(o.value), { fontSize: FontSize.NORMAL, fill: o.value > 0 ? THEME.white : THEME.textDim });
  amount.anchor.set(0.5);
  amount.position.set(lead + width + GAP + AMOUNT_WIDTH / 2, mid);
  plus.x = lead + width + AMOUNT_WIDTH + GAP * 2;
  el.addChild(minus, amount, plus);
  return el;
}
