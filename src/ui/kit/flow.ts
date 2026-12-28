import { Container } from 'pixi.js';

/** Lays elements out left to right, vertically centred, and starts a new line when `width` is used up. */
export function makeFlow(items: Container[], width: number, gap: number, lineGap = gap): Container {
  const root = new Container();
  let line: Container[] = [];
  let x = 0;
  let y = 0;
  const flush = (): void => {
    const h = Math.max(0, ...line.map((i) => i.height));
    // A rich label starts a little below its own origin: centre what is drawn.
    for (const i of line) i.y = y + (h - i.height) / 2 - i.getLocalBounds().minY;
    y += h + lineGap;
    line = [];
    x = 0;
  };
  for (const item of items) {
    if (x > 0 && x + item.width > width) flush();
    item.x = x;
    x += item.width + gap;
    line.push(item);
    root.addChild(item);
  }
  flush();
  return root;
}
