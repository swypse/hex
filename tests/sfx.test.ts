import { describe, expect, it } from 'vitest';
import { sfx, soundUrl } from '../src/sound/sfx';

describe('sfx', () => {
  it('maps known names to the public sounds directory', () => {
    expect(soundUrl('click')).toMatch(/sounds\/click\.m4a$/);
    expect(soundUrl('arcShot')).toMatch(/sounds\/bow-shot\.m4a$/);
    expect(soundUrl('swordHit')).toMatch(/sounds\/sword-hit\.m4a$/);
    expect(soundUrl('waterSplash')).toMatch(/sounds\/water-splash\.m4a$/);
    expect(soundUrl('waterSquish')).toMatch(/sounds\/water-squish\.m4a$/);
    expect(soundUrl('spawn')).toMatch(/sounds\/spawn\.m4a$/);
  });

  it('returns null for an unknown name', () => {
    expect(soundUrl('missing')).toBeNull();
  });

  it('no-ops play when Audio is unavailable', () => {
    expect(() => sfx.play('click')).not.toThrow();
    expect(() => sfx.play('missing')).not.toThrow();
  });
});
