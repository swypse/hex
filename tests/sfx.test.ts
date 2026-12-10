import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('sfx preload', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('creates the playback context only on a user gesture (autoplay policy)', async () => {
    let created = 0;
    const listeners = new Map<string, () => void>();
    class Context {
      state = 'running';
      constructor() {
        created++;
      }
    }
    class Decoder {
      decodeAudioData = async (): Promise<object> => ({});
    }
    vi.stubGlobal('window', {
      AudioContext: Context,
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
    });
    vi.stubGlobal('OfflineAudioContext', Decoder);
    vi.stubGlobal('fetch', async () => ({ arrayBuffer: async () => new ArrayBuffer(0) }));
    const fresh = await import('../src/sound/sfx');
    fresh.sfx.preload();
    expect(created).toBe(0);
    listeners.get('pointerdown')!();
    expect(created).toBe(1);
    expect(listeners.size).toBe(0);
  });
});
