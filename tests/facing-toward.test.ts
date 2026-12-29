import { UnitFacing } from '@enums';
import { describe, expect, it } from 'vitest';
import { facingToward } from '../src/render/facing-toward';

describe('facingToward', () => {
  it('turns to the side of the target and keeps the current side straight up or down', () => {
    expect(facingToward(10, 0, UnitFacing.RIGHT)).toBe(UnitFacing.LEFT);
    expect(facingToward(0, 10, UnitFacing.LEFT)).toBe(UnitFacing.RIGHT);
    expect(facingToward(10, 10, UnitFacing.LEFT)).toBe(UnitFacing.LEFT);
  });
});
