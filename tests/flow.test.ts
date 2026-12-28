import { Container, Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { makeFlow } from '../src/ui/kit/flow';

/** A box drawn `top` px below its own origin. */
function box(w: number, h: number, top = 0): Container {
  const el = new Container();
  el.addChild(new Graphics().rect(0, top, w, h).fill(0xffffff));
  return el;
}

describe('makeFlow', () => {
  it('centres what is drawn, wherever the element starts', () => {
    const plain = box(20, 14);
    const shifted = box(20, 14, 5);
    makeFlow([plain, shifted], 100, 6);
    expect(shifted.y + 5).toBe(plain.y);
  });

  it('starts a new line when the width is used up', () => {
    const items = [box(40, 10), box(40, 10), box(40, 10)];
    makeFlow(items, 90, 6, 4);
    expect(items.map((i) => [i.x, i.y])).toEqual([[0, 0], [46, 0], [0, 14]]);
  });
});
