import { Container, Graphics } from 'pixi.js';
import { THEME } from '../../gfx/theme';

const SEPARATOR_ALPHA = 0.12;

/** Lays elements out top to bottom, `gap` apart. */
export class Stack {
  readonly el = new Container();
  private y = 0;

  constructor(private readonly gap: number) {}

  add(child: Container, x = 0): void {
    child.position.set(x, this.y);
    this.el.addChild(child);
    this.y += child.getLocalBounds().maxY + this.gap;
  }

  /** A thin line across `width`. */
  separator(width: number): void {
    this.add(new Graphics().rect(0, 0, width, 1).fill({ color: THEME.white, alpha: SEPARATOR_ALPHA }));
  }

  space(px: number): void {
    this.y += px;
  }
}
