import { describe, expect, it } from 'vitest';
import { UNKNOWN_TRIBE_COLOR } from '../src/game/discovery';
import { contrastTextColor } from '../src/gfx/theme';
import { villageLabelTextColor } from '../src/render/village-label-color';

describe('villageLabelTextColor', () => {
  it('is white for every known tribe', () => {
    expect(villageLabelTextColor(true)).toBe(0xffffff);
  });

  it('uses plain contrast on the neutral plate of a tribe not met yet', () => {
    expect(villageLabelTextColor(false)).toBe(contrastTextColor(UNKNOWN_TRIBE_COLOR));
  });
});
