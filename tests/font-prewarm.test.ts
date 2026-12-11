import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BitmapFontManager } from 'pixi.js';
import { enableSizedFonts, prewarmSizedFonts, sizedFontFamily } from '../src/gfx/bitmap-fonts';
import { storageService } from '../src/storage/storage-service';
import { FontSize, GameFont } from '@enums';

describe('prewarmSizedFonts', () => {
  let install: { mock: { calls: unknown[][] } };

  beforeEach(() => {
    install = vi.spyOn(BitmapFontManager, 'install').mockImplementation((() => ({})) as never) as unknown as typeof install;
    vi.spyOn(storageService, 'getItem').mockReturnValue(JSON.stringify([[GameFont.OUTLINED, 36]]));
    vi.spyOn(storageService, 'setItem').mockImplementation(() => {});
    enableSizedFonts();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('bakes every seed size and every size learned from earlier sessions, a few glyphs per idle period', async () => {
    let idles = 0;
    await prewarmSizedFonts(async () => {
      idles++;
    });
    const names = install.mock.calls.map((c) => (c[0] as { name: string }).name);
    expect(names).toContain(`${GameFont.REGULAR}@14`);
    expect(names).toContain(`${GameFont.REGULAR}@42`);
    expect(names).toContain(`${GameFont.OUTLINED}@36`); // learned (on the scale, not a seed)
    expect(idles).toBe(12 * 4); // 12 fonts (4 sizes x 2 weights + 1 outlined + 2 skill-tree + 1 learned) x 4 chunks of ASCII
    expect(names).toHaveLength(12);
    expect(new Set(names).size).toBe(names.length);
  });

  it('adds the rest of ASCII to each font in small chunks', async () => {
    const added: string[] = [];
    install = vi.spyOn(BitmapFontManager, 'install').mockImplementation(((options: { chars: string }) => {
      added.push(options.chars);
      return { ensureCharacters: (chars: string) => added.push(chars) };
    }) as never) as unknown as typeof install;
    vi.spyOn(storageService, 'getItem').mockReturnValue(JSON.stringify([[GameFont.OUTLINED, 48]]));
    await prewarmSizedFonts(async () => {});
    // Sizes baked by the earlier tests are done already: only the new one is installed here.
    expect(added.every((chunk) => chunk.length <= 24)).toBe(true);
    expect(added.join('')).toHaveLength(95);
  });

  it('makes a later request for a prewarmed size free', async () => {
    await prewarmSizedFonts(async () => {});
    const before = install.mock.calls.length;
    expect(sizedFontFamily(GameFont.REGULAR, FontSize.SMALL)).toBe(`${GameFont.REGULAR}@14`);
    expect(install.mock.calls.length).toBe(before);
  });
});

describe('learned font sizes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ignores and prunes stored sizes that are not on the FontSize scale', async () => {
    const install = vi.spyOn(BitmapFontManager, 'install').mockImplementation((() => ({})) as never) as unknown as { mock: { calls: unknown[][] } };
    const stored = JSON.stringify([[GameFont.REGULAR, 10], [GameFont.OUTLINED, 27]]);
    vi.spyOn(storageService, 'getItem').mockReturnValue(stored);
    const setItem = vi.spyOn(storageService, 'setItem').mockImplementation(() => {});
    enableSizedFonts();
    await prewarmSizedFonts(async () => {});
    const names = install.mock.calls.map((c) => (c[0] as { name: string }).name);
    expect(names).not.toContain(`${GameFont.REGULAR}@10`);
    expect(names).not.toContain(`${GameFont.OUTLINED}@27`);
    expect(setItem).toHaveBeenCalledWith('hex-font-sizes-v1', '[]');
  });
});
