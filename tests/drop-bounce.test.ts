import { describe, expect, it } from 'vitest';
import { DROP_LANDED, dropPose } from '../src/gfx/drop-bounce';

describe('dropPose', () => {
  it('falls from above, only getting lower until it lands', () => {
    const lifts = Array.from({ length: 11 }, (_, i) => dropPose((DROP_LANDED * i) / 10).lift);
    expect(lifts[0]).toBeGreaterThan(5);
    for (let i = 1; i < lifts.length; i++) expect(lifts[i]!).toBeLessThan(lifts[i - 1]!);
    expect(lifts[10]).toBe(0);
  });

  it('bounces twice after landing, the second time lower, and ends at rest', () => {
    const lifts = Array.from({ length: 201 }, (_, i) => dropPose(DROP_LANDED + ((1 - DROP_LANDED) * i) / 200).lift);
    const peaks = lifts.filter((l, i) => l > (lifts[i - 1] ?? 0) && l >= (lifts[i + 1] ?? 0));
    expect(peaks).toHaveLength(2);
    expect(peaks[1]!).toBeLessThan(peaks[0]!);
    expect(dropPose(1)).toEqual({ lift: 0, sx: 1, sy: 1 });
  });
});
