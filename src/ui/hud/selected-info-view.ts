import { Circle, Container, Graphics, Rectangle } from 'pixi.js';
import { makeLabel } from '../../gfx/label';
import { makeActionButtonIcon } from '../../gfx/action-button-icons';
import { THEME } from '../../gfx/theme';
import { makeIcon } from '../kit/icon';
import { type OverlayState, useGameStore } from '../../store/game-store';
import type { InfoItem, InfoSection, InfoSlots } from './selected-info';
import { type BuildingKind, FontSize, GameFont, InfoTone } from '@enums';

/** A stacked piece of the panel. Its width is known only once every block is measured, so
 *  whatever depends on the panel's width is placed by `fit`. */
export interface InfoBlock {
  el: Container;
  width: number;
  height: number;
  /** Sits right under the block above, without the usual gap. */
  tight?: boolean;
  fit(width: number): void;
}

export interface ActionRow {
  icon: Container;
  label: string;
  /** Money price, shown beside a coin. */
  price?: number;
  disabled: boolean;
  highlighted?: boolean;
  onTap: () => void;
}

export const PAD_X = 10;
const LINE_H = 20;
const ICON = 16;
const ICON_GAP = 3;
const ITEM_GAP = 8;
/** Gap before an item without an icon, which belongs to the one before it. */
const TEXT_GAP = 4;
const BAR_W = 3;
const HELP_SIZE = 16;
/** Tap radius around a help mark. */
const HELP_HIT = 15;
const HELP_ROOM = HELP_SIZE + 10;
const HP_SQUARE = 6;
const HP_SQUARE_GAP = 3;
const HP_SQUARE_COLOR = THEME.status.good;
const SLOT_SIZE = 30;
const SLOT_GAP = 4;
const ACTION_ROW_H = 36;
const HIGHLIGHT = THEME.highlight;

const TONE_FILL: Record<InfoTone, number> = {
  [InfoTone.NORMAL]: THEME.white,
  [InfoTone.DIM]: THEME.textMuted,
  [InfoTone.GOOD]: THEME.status.goodText,
  [InfoTone.WARNING]: THEME.status.warningText,
  [InfoTone.BAD]: THEME.status.errorText,
};

/** Places pieces left to right and wraps them inside `maxW`. */
class Flow {
  width = 0;
  private x = 0;
  private line = 0;

  constructor(private readonly el: Container, private readonly top: number, private readonly maxW: number, private readonly lineH = LINE_H) {}

  get height(): number {
    return (this.line + 1) * this.lineH;
  }

  place(piece: Container, w: number, gap = ITEM_GAP): void {
    let x = this.x === 0 ? 0 : this.x + gap;
    if (x > 0 && x + w > this.maxW) {
      this.line++;
      x = 0;
    }
    piece.position.set(PAD_X + x, this.top + this.line * this.lineH);
    this.el.addChild(piece);
    this.x = x + w;
    this.width = Math.max(this.width, this.x);
  }

  item(item: InfoItem): void {
    const { piece, width } = makeItem(item, this.maxW, this.lineH);
    this.place(piece, width, item.icon ? ITEM_GAP : TEXT_GAP);
  }
}

function makeItem(item: InfoItem, maxW: number, lineH: number): { piece: Container; width: number } {
  const piece = new Container();
  const tone = item.tone ?? InfoTone.NORMAL;
  let x = 0;
  if (item.icon) {
    const icon = makeIcon(item.icon, ICON);
    icon.position.set(ICON / 2, lineH / 2);
    piece.addChild(icon);
    x = ICON + ICON_GAP;
  }
  const label = makeLabel(item.text, {
    fontSize: tone === InfoTone.DIM ? FontSize.VERY_SMALL : FontSize.SMALL,
    fill: TONE_FILL[tone],
    wordWrap: true,
    wordWrapWidth: maxW - x,
  });
  label.position.set(x, Math.round((lineH - label.height) / 2));
  piece.addChild(label);
  return { piece, width: x + label.width };
}

/** The "?" at the right edge of a line. */
function makeHelp(overlay: OverlayState): Container {
  const btn = new Container();
  const mark = makeIcon('help-32', HELP_SIZE);
  btn.addChild(mark);
  btn.eventMode = 'static';
  btn.cursor = 'pointer';
  btn.hitArea = new Circle(0, 0, HELP_HIT);
  btn.on('pointertap', () => useGameStore.getState().setOverlay(overlay));
  return btn;
}

/** Remaining building hp: one green square per point. */
function makeHpSquares(points: number): { piece: Graphics; width: number } {
  const piece = new Graphics();
  for (let n = 0; n < points; n++) piece.rect(n * (HP_SQUARE + HP_SQUARE_GAP), (LINE_H - HP_SQUARE) / 2, HP_SQUARE, HP_SQUARE).fill(HP_SQUARE_COLOR);
  return { piece, width: points * (HP_SQUARE + HP_SQUARE_GAP) - HP_SQUARE_GAP };
}

/** A circle per built kind (with its count when above 1) and one for all free slots (+N). */
function placeSlots(flow: Flow, slots: InfoSlots): void {
  const place = (kind: BuildingKind | null, count: number): void => {
    const slot = new Container();
    const c = SLOT_SIZE / 2;
    slot.addChild(new Graphics().circle(c, c, c - 1).fill({ color: THEME.black, alpha: kind ? 0.45 : 0.2 }).stroke({ width: 2, color: THEME.textDim, alpha: kind ? 1 : 0.6 }));
    if (kind) {
      const icon = makeActionButtonIcon(kind, SLOT_SIZE - 7);
      icon.position.set(c, c);
      slot.addChild(icon);
    }
    const hasBadge = kind !== null && count > 1;
    const text = kind ? (hasBadge ? String(count) : '') : `+${count}`;
    if (text) {
      const label = makeLabel(text, { fontSize: FontSize.VERY_SMALL, fill: THEME.white, anchor: [0.5, 0.5] });
      label.position.set(c, c);
      if (hasBadge) {
        // Pinned to the circle's top-right edge, like the skill medallion price.
        label.position.set(c + Math.round(c * 0.78), c - Math.round(c * 0.78) + 2);
        slot.addChild(new Graphics().circle(label.x, label.y, Math.max(7, Math.ceil(Math.max(label.width, label.height) / 2) + 2)).fill(THEME.skillTree.closedSkillStroke));
      }
      slot.addChild(label);
    }
    flow.place(slot, SLOT_SIZE + (hasBadge ? 5 : 0), SLOT_GAP);
  };
  for (const { kind, count } of slots.built) place(kind, count);
  if (slots.free > 0) place(null, slots.free);
}

export function makeSectionBlock(section: InfoSection, maxW: number): InfoBlock {
  const el = new Container();
  const helps: { btn: Container; y: number }[] = [];
  let width = 0;
  let y = 0;
  const addHelp = (overlay: OverlayState, lineH: number): void => {
    const btn = makeHelp(overlay);
    helps.push({ btn, y: y + lineH / 2 });
    el.addChild(btn);
  };
  const close = (flow: Flow, help: boolean): void => {
    width = Math.max(width, flow.width + (help ? HELP_ROOM : 0));
    y += flow.height;
  };

  const head = new Flow(el, y, maxW - (section.help ? HELP_ROOM : 0));
  const title = makeLabel(section.title, { font: GameFont.SEMIBOLD, fontSize: FontSize.SMALL, fill: THEME.white });
  const titleBox = new Container();
  title.position.y = Math.round((LINE_H - title.height) / 2);
  titleBox.addChild(title);
  head.place(titleBox, title.width);
  if (section.hpSquares) {
    const { piece, width: w } = makeHpSquares(section.hpSquares);
    head.place(piece, w);
  }
  for (const tag of section.tags) {
    const { piece, width: w } = makeItem(tag, maxW, LINE_H);
    head.place(piece, w);
  }
  if (section.help) addHelp(section.help, LINE_H);
  close(head, section.help !== undefined);

  for (const row of section.rows) {
    const lineH = row.slots ? SLOT_SIZE + 4 : LINE_H;
    const flow = new Flow(el, y, maxW - (row.help ? HELP_ROOM : 0), lineH);
    if (row.slots) placeSlots(flow, row.slots);
    for (const item of row.items) flow.item(item);
    if (row.help) addHelp(row.help, lineH);
    close(flow, row.help !== undefined);
  }

  for (const note of section.notes) {
    const label = makeLabel(note.text, { fontSize: FontSize.VERY_SMALL, fill: TONE_FILL[note.tone ?? InfoTone.NORMAL], wordWrap: true, wordWrapWidth: maxW });
    label.position.set(PAD_X, y + 2);
    el.addChild(label);
    width = Math.max(width, label.width);
    y += label.height + 5;
  }

  if (section.color !== undefined) el.addChildAt(new Graphics().rect(0, 1, BAR_W, y - 2).fill(section.color), 0);
  return {
    el,
    width,
    height: y,
    fit: (w) => {
      for (const { btn, y: cy } of helps) btn.position.set(PAD_X + w - HELP_SIZE / 2, cy);
    },
  };
}

/** A tappable line: icon, label and price on a button-like plate as wide as the panel. */
export function makeActionBlock(action: ActionRow): InfoBlock {
  const el = new Container();
  const fill = action.highlighted ? HIGHLIGHT : THEME.white;
  const cy = ACTION_ROW_H / 2;
  action.icon.position.set(PAD_X + 20, cy);
  const label = makeLabel(action.label, { fontSize: FontSize.SMALL, fill });
  label.position.set(PAD_X + 40, Math.round(cy - label.height / 2));
  el.addChild(action.icon, label);
  let right = label.x + label.width;
  if (action.price !== undefined) {
    const coin = makeIcon('gold-32', ICON);
    coin.position.set(right + ITEM_GAP + ICON / 2, cy);
    const price = makeLabel(String(action.price), { fontSize: FontSize.SMALL, fill });
    price.position.set(coin.x + ICON / 2 + ICON_GAP, Math.round(cy - price.height / 2));
    el.addChild(coin, price);
    right = price.x + price.width;
  }
  el.alpha = action.disabled ? 0.5 : 1;
  el.eventMode = 'static';
  el.cursor = 'pointer';
  el.on('pointertap', () => {
    if (!action.disabled) action.onTap();
  });
  return {
    el,
    width: right - PAD_X + 8,
    height: ACTION_ROW_H,
    tight: true,
    fit: (w) => {
      const plate = new Graphics().roundRect(PAD_X, 2, w, ACTION_ROW_H - 4, THEME.radius).fill({ color: THEME.white, alpha: 0.08 });
      if (action.highlighted) plate.stroke({ width: 3, color: HIGHLIGHT, alpha: 0.95 });
      el.addChildAt(plate, 0);
      // The whole line is tappable, so a tap beside the text never hits the map below.
      el.hitArea = new Rectangle(0, 0, w + 2 * PAD_X, ACTION_ROW_H);
    },
  };
}
