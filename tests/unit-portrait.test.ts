import { describe, expect, it } from 'vitest';
import { opaqueBounds } from '../src/render/unit-portrait';

describe('opaqueBounds', () => {
  it('finds the box around the visible pixels', () => {
    const rgba = new Uint8ClampedArray(6 * 5 * 4);
    for (const [x, y] of [[2, 1], [4, 3]]) rgba[(y! * 6 + x!) * 4 + 3] = 255;
    rgba[3] = 5; // a faint pixel does not count
    expect(opaqueBounds(rgba, 6, 5)).toEqual({ x: 2, y: 1, w: 3, h: 3 });
  });

  it('is null for an empty image', () => {
    expect(opaqueBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});
