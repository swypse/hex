import { Container, Graphics } from 'pixi.js';
import { UNIT_TYPE_NAMES, UNIT_TYPES } from '../../game/units/units';
import type { Tribe } from '../../game/tribes';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { makeUnitPortrait } from '../../render/unit-portrait';
import { FontSize, type UnitType } from '@enums';
import { makeIcon } from './icon';

export const UNIT_ROW_H = 48;
const RADIUS = 6;
const PORTRAIT = 42;
const PORTRAIT_X = 30;
const TEXT_X = 60;
const PAD_RIGHT = 10;
/** Centres of the name / price line and of the stats line. */
const LINE_1 = 15;
const LINE_2 = 34;
const COST_ICON = 16;
const COST_GAP = 6;
const STAT_ICON = 14;
const STAT_GAP = 10;
const LOCKED_TINT = 0x666666;

export interface UnitCostPart {
  /** 32px-atlas icon key, e.g. `gold-32`. */
  icon: string;
  amount: number;
  /** The player has too little of it. */
  missing: boolean;
}

interface UnitRowOpts {
  tribe: Tribe;
  type: Exclude<UnitType, 'pirate'>;
  width: number;
  cost: UnitCostPart[];
  /** Why the unit is locked; replaces its stats. */
  locked?: string;
  highlighted: boolean;
  onClick: () => void;
}

/** A tappable row: the unit as on the map, its name and price, its attack, defense and hp below. */
export function makeUnitRow(o: UnitRowOpts): Container {
  const available = !o.locked && !o.cost.some((c) => c.missing);
  const row = new Container();
  row.eventMode = 'static';
  row.cursor = 'pointer';
  row.on('pointertap', o.onClick);

  const bg = new Graphics().roundRect(0, 0, o.width, UNIT_ROW_H, RADIUS);
  bg.fill(available ? { color: THEME.white, alpha: 0.09 } : { color: THEME.black, alpha: 0.2 });
  if (o.highlighted) bg.roundRect(0, 0, o.width, UNIT_ROW_H, RADIUS).stroke({ width: 2, color: THEME.highlight, alignment: 1 });
  row.addChild(bg);

  const portrait = makeUnitPortrait(o.tribe, o.type, PORTRAIT);
  portrait.position.set(PORTRAIT_X, UNIT_ROW_H / 2);
  if (o.locked) portrait.tint = LOCKED_TINT;
  row.addChild(portrait);

  const name = makeLabel(UNIT_TYPE_NAMES[o.type], { fontSize: FontSize.SMALL, fill: available ? THEME.white : THEME.textDim });
  name.position.set(TEXT_X, LINE_1 - name.height / 2);
  row.addChild(name);

  let right = o.width - PAD_RIGHT;
  for (const part of [...o.cost].reverse()) {
    const icon = makeIcon(part.icon, COST_ICON);
    icon.position.set(right - COST_ICON / 2, LINE_1);
    const amount = makeLabel(String(part.amount), { fontSize: FontSize.SMALL, fill: part.missing ? THEME.status.errorText : THEME.white });
    amount.position.set(right - COST_ICON - 2 - amount.width, LINE_1 - amount.height / 2);
    row.addChild(amount, icon);
    right = amount.x - COST_GAP;
  }

  // A long name beside three prices on a narrow phone.
  if (name.x + name.width > right) {
    name.style.fontSize = FontSize.VERY_SMALL;
    name.position.y = LINE_1 - name.height / 2;
  }

  if (o.locked) {
    const reason = makeLabel(o.locked, { fontSize: FontSize.VERY_SMALL, fill: THEME.status.warningText });
    reason.position.set(TEXT_X, LINE_2 - reason.height / 2);
    row.addChild(reason);
    return row;
  }
  const info = UNIT_TYPES[o.type];
  let x = TEXT_X;
  for (const [icon, value] of [['attack-32', info.attack], ['def-32', info.defense], ['hp-32', info.maxHp]] as const) {
    const sprite = makeIcon(icon, STAT_ICON);
    sprite.position.set(x + STAT_ICON / 2, LINE_2);
    const label = makeLabel(String(value), { fontSize: FontSize.VERY_SMALL, fill: THEME.textMuted });
    label.position.set(x + STAT_ICON + 3, LINE_2 - label.height / 2);
    row.addChild(sprite, label);
    x = label.x + label.width + STAT_GAP;
  }
  return row;
}
