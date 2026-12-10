import { enableSizedFonts, loadBitmapFonts } from '../gfx/bitmap-fonts';

export async function loadFonts() {
  await document.fonts.load('16px "Roboto"');
  await loadBitmapFonts();
  enableSizedFonts();
}
