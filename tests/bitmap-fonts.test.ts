import { describe, expect, it, vi } from 'vitest';
import { Assets } from 'pixi.js';
import { loadBitmapFonts } from '../src/gfx/bitmap-fonts';

describe('loadBitmapFonts', () => {
  it('enables mipmaps and samples a single nearest mip level so downscaled text stays sharp', async () => {
    const source = { autoGenerateMipmaps: false, mipmapFilter: 'linear' };
    vi.spyOn(Assets, 'load').mockImplementation((() => Promise.resolve({ pages: [{ texture: { source } }] })) as never);

    await loadBitmapFonts();

    expect(source.autoGenerateMipmaps).toBe(true);
    // Nearest mip selection avoids blending between mip levels, which softens
    // glyph edges when the 72px bake is downscaled to 10-26px labels.
    expect(source.mipmapFilter).toBe('nearest');
  });
});
