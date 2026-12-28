import { Circle, Container, Graphics, Rectangle } from 'pixi.js';
import { tribeById } from '../../game/tribes';
import { useGameStore } from '../../store/game-store';
import { type UIHost, type Widget } from '../host';
import { makeIcon } from '../kit/icon';
import { makeLabel } from '../../gfx/label';
import { SKILLS_BUTTON_SIZE, scoreButtonsPosition } from './layout';
import { FontSize, NetMode, Screen } from '@enums';
import { THEME } from '../../gfx/theme';

export const PLAYER_ONLINE_COLOR = THEME.status.good;
export const PLAYER_OFFLINE_COLOR = THEME.status.error;

const GAP = 6;
const SIZE = SKILLS_BUTTON_SIZE;
const DOT_RADIUS = 6;
const READOUT_PAD_X = 8;
const READOUT_PAD_Y = 6;
const READOUT_RADIUS = 6;
const READOUT_BG = { color: THEME.black, alpha: 0.8 };
const READOUT_FONT_SIZE = FontSize.NORMAL;

/** Compact online-players column: one 40px tribe circle per human player,
 *  stacked below the help button (top-right column). The player name and
 *  tribe show only while the circle is hovered / focused / pressed, as white
 *  16px text inside a black container to the left. */
export class HudPlayers implements Widget {
  private el: Container | null = null;
  private host: UIHost | null = null;
  private unsub: (() => void) | null = null;
  private onResize: (() => void) | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const el = new Container();
    root.addChild(el);
    this.el = el;
    this.layout();
    this.update();
    this.unsub = useGameStore.subscribe(() => this.update());
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  private layout = (): void => {
    if (!this.el || !this.host) return;
    const pos = scoreButtonsPosition(this.host.app.screen.width, this.host.app.screen.height).players;
    this.el.position.set(pos.x, pos.y);
  };

  private update(): void {
    if (!this.el || !this.host) return;
    const s = useGameStore.getState();
    this.el.visible = s.screen === Screen.GAME && s.netMode !== NetMode.SINGLE;
    this.el.removeChildren();
    if (!this.el.visible) return;
    let y = 0;
    for (const p of s.players) {
      if (!p.isHuman) continue;
      const online = s.playersOnline[p.index] ?? true;
      const chip = this.makeChip(p.name, p.tribe, online);
      chip.position.set(0, y);
      this.el.addChild(chip);
      y += SIZE + GAP;
    }
  }

  private makeChip(name: string, tribeId: number, online: boolean): Container {
    const tribe = tribeById(tribeId)!;
    const chip = new Container();
    const r = SIZE / 2;

    const circle = new Graphics();
    circle.circle(0, 0, r).fill(THEME.white);
    circle.position.set(r, r);

    const clip = new Graphics();
    clip.circle(0, 0, r).fill(THEME.white);
    clip.position.set(r, r);

    const icon = makeIcon(`${tribe.code}-icon.png`, SIZE);
    icon.mask = clip;
    icon.position.set(r, r);

    const dot = new Graphics();
    dot.circle(0, 0, DOT_RADIUS).fill(online ? PLAYER_ONLINE_COLOR : PLAYER_OFFLINE_COLOR).stroke({ width: 2, color: THEME.white });
    dot.position.set(r + r - DOT_RADIUS - 2, r - r + DOT_RADIUS + 2);

    const readout = this.makeReadout(`${name} — ${tribe.name}`);
    const show = (): void => {
      readout.visible = true;
    };
    const hide = (): void => {
      readout.visible = false;
    };

    chip.addChild(circle, clip, icon, dot, readout);
    chip.eventMode = 'static';
    chip.cursor = 'pointer';
    chip.hitArea = new Circle(r, r, r + 2);
    chip.on('pointerover', show);
    chip.on('pointerout', hide);
    chip.on('pointerdown', show);
    chip.on('pointerupoutside', hide);
    chip.on('focusin', show);
    chip.on('focusout', hide);
    readout.on('pointerover', show);
    readout.on('pointerout', hide);
    return chip;
  }

  private makeReadout(text: string): Container {
    const label = makeLabel(text, { fontSize: READOUT_FONT_SIZE, fill: THEME.white });
    const boxW = label.width + READOUT_PAD_X * 2;
    const boxH = label.height + READOUT_PAD_Y * 2;
    const readout = new Container();
    const bg = new Graphics();
    bg.roundRect(0, 0, boxW, boxH, READOUT_RADIUS).fill(READOUT_BG);
    label.position.set(READOUT_PAD_X, READOUT_PAD_Y);
    readout.addChild(bg, label);
    readout.position.set(-(boxW + GAP), 0);
    readout.eventMode = 'static';
    readout.hitArea = new Rectangle(0, 0, boxW, boxH);
    readout.visible = false;
    return readout;
  }

  destroy(): void {
    if (this.unsub) this.unsub();
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.unsub = null;
    this.onResize = null;
    this.el?.destroy({ children: true });
    this.el = null;
    this.host = null;
  }
}