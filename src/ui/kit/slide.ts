import { markDirty } from '../../gfx/render-gate';
import { easeInOutCubic } from '../../util/easing';

/** Moves a value from `from` to `to`, frame by frame. Returns a cancel function, or null when it
 *  finished at once (no animation frames to draw with). */
export function slide(from: number, to: number, ms: number, apply: (value: number) => void, done: () => void): (() => void) | null {
  if (typeof requestAnimationFrame !== 'function') {
    apply(to);
    done();
    return null;
  }
  let raf = 0;
  let start: number | null = null;
  const step = (now: number): void => {
    start ??= now;
    const p = Math.min(1, (now - start) / ms);
    apply(from + (to - from) * easeInOutCubic(p));
    markDirty();
    if (p < 1) raf = requestAnimationFrame(step);
    else done();
  };
  apply(from);
  markDirty();
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
