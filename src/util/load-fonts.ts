import { CSS_FACES, enableSizedFonts, loadBitmapFonts } from '../gfx/bitmap-fonts';

export async function loadFonts() {
  await Promise.all(Object.values(CSS_FACES).map(({ family, weight }) => document.fonts.load(`${weight} 16px "${family}"`)));
  await loadBitmapFonts();
  enableSizedFonts();
}
