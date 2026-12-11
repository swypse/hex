import { Assets, BitmapFontManager, type BitmapFont, type DynamicBitmapFont, type TextStyleFontWeight } from 'pixi.js';
import { FontSize, GameFont } from '@enums';
import { storageService } from '../storage/storage-service';
import { forEachIdle } from '../util/time-slice';
import { queueGpuUpload } from './gpu-upload';

/** CSS face each font's sizes are baked from; declared in index.html. */
export const CSS_FACES: Record<GameFont, { family: string; weight: '400' | '600' }> = {
  [GameFont.REGULAR]: { family: 'Roboto', weight: '400' },
  [GameFont.SEMIBOLD]: { family: 'Roboto Condensed', weight: '600' },
  [GameFont.OUTLINED]: { family: 'Roboto Condensed', weight: '600' },
};

const FONT_BASE = `${import.meta.env.BASE_URL}fonts/`;

/** Loads the shipped 72px atlases, the fallback for the sized fonts. */
export async function loadBitmapFonts(): Promise<void> {
  for (const family of [GameFont.REGULAR, GameFont.SEMIBOLD]) {
    const font = await Assets.load<BitmapFont>(`${FONT_BASE}${family}.fnt`);
    for (const page of font.pages) {
      page.texture.source.autoGenerateMipmaps = true;
      // Sample a single nearest mip level instead of trilinear blending:
      // when the 72px bake is downscaled to 10-26px labels, blending two mip
      // levels softens glyph edges, so discontinuous mip selection reads as
      // crisper, sharper text.
      page.texture.source.mipmapFilter = 'nearest';
    }
  }
}

/** Highest device pixel ratio worth baking glyphs for. */
const MAX_SIZED_RESOLUTION = 3;

const sizedFamilies = new Map<string, string>();
const installedFonts = new Map<string, DynamicBitmapFont>();

/** Printable ASCII, the glyphs every sized font starts with. */
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
/** Glyphs baked per idle period when prewarming: kerning compares each new glyph with all the
 *  others, so a whole font at once blocks the page for several frames. */
const PREWARM_CHARS_PER_STEP = 24;

/** Text sizes the UI may use, most used first (see `FontSize`). */
const SCALE_SIZES: readonly FontSize[] = [FontSize.SMALL, FontSize.NORMAL, FontSize.VERY_SMALL, FontSize.BIG];
/** Largest `bake` multiplier a label uses (the skill tree bakes its text 3x). */
const MAX_BAKE = 3;

/** Sized fonts to bake ahead of time: every scale size, plus the
 *  3x variants the magnified skill tree uses. Anything else the game asks for is
 *  baked on first use and remembered for the next start-up. */
const SEED_FONT_SIZES: readonly (readonly [GameFont, number])[] = [
  ...SCALE_SIZES.flatMap((size): [GameFont, number][] => [[GameFont.REGULAR, size], [GameFont.SEMIBOLD, size]]),
  [GameFont.OUTLINED, FontSize.VERY_SMALL],
  [GameFont.REGULAR, FontSize.VERY_SMALL * MAX_BAKE],
  [GameFont.REGULAR, FontSize.SMALL * MAX_BAKE],
];
const LEARNED_SIZES_KEY = 'hex-font-sizes-v1';

/** Whether `size` is a `FontSize` or a `bake` multiple of one. */
function isScaleSize(size: number): boolean {
  return SCALE_SIZES.some((s) => Array.from({ length: MAX_BAKE }, (_, i) => s * (i + 1)).includes(size));
}

function isGameFont(family: string): family is GameFont {
  return (Object.values(GameFont) as string[]).includes(family);
}

/** Sizes remembered from earlier sessions. Sizes that are no longer on the scale
 *  (saved before the scale existed, or by a bug) are dropped, and dropped from
 *  storage too, so they are never baked ahead of time. */
function learnedFontSizes(): [GameFont, number][] {
  try {
    const raw = storageService.getItem(LEARNED_SIZES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number');
    // Families saved by an older version (the bold font) are dropped like off-scale sizes.
    const onScale = valid.filter((e): e is [GameFont, number] => isGameFont(e[0]) && isScaleSize(e[1]));
    if (onScale.length !== parsed.length) storageService.setItem(LEARNED_SIZES_KEY, JSON.stringify(onScale));
    return onScale;
  } catch {
    return [];
  }
}

/** Remembers a size that was not in the seed list, so the next start-up bakes
 *  it ahead of time too. Off-scale sizes are a bug to fix, not to remember.
 *  Best effort: storage may be unavailable. */
function rememberFontSize(family: GameFont, size: number): void {
  if (!isScaleSize(size)) return;
  if (SEED_FONT_SIZES.some(([f, s]) => f === family && s === size)) return;
  try {
    const known = learnedFontSizes();
    if (known.some(([f, s]) => f === family && s === size)) return;
    storageService.setItem(LEARNED_SIZES_KEY, JSON.stringify([...known, [family, size]]));
  } catch {
    // ignore
  }
}

/** Bakes the sized fonts the game will need, a few glyphs per idle period, so entering
 *  the game screen finds them ready instead of rasterising a dozen glyph atlases
 *  in one task. A label may use a half-baked font: Pixi adds the glyphs it misses.
 *  Safe to call any time after `enableSizedFonts`; sizes already baked cost nothing. */
export function prewarmSizedFonts(idle?: () => Promise<void>): Promise<void> {
  const wanted: [GameFont, number][] = [...SEED_FONT_SIZES.map(([f, s]): [GameFont, number] => [f, s]), ...learnedFontSizes()];
  const chunks: string[] = [];
  for (let i = 0; i < ASCII.length; i += PREWARM_CHARS_PER_STEP) chunks.push(ASCII.slice(i, i + PREWARM_CHARS_PER_STEP));
  const steps = wanted.flatMap(([family, size]) => chunks.map((chars, i) => () => {
    if (i === 0) sizedFontFamily(family, size, chars);
    else installedFonts.get(sizedFamilies.get(`${family}@${Math.round(size)}`) ?? '')?.ensureCharacters?.(chars);
  }));
  return forEachIdle(steps, (step) => step(), idle).then(() => {
    for (const font of installedFonts.values()) font?.pages?.forEach((page) => queueGpuUpload(page.texture.source));
  });
}

let sizedFontsEnabled = false;

/** Turns on per-size font baking (see `sizedFontFamily`). Called once from the
 *  app boot -> loadFonts, after the CSS face has loaded; left off in tests, which
 *  have no canvas to rasterise glyphs with. */
export function enableSizedFonts(): void {
  sizedFontsEnabled = true;
}

const warnedSizes = new Set<number>();

/** Dev aid: every extra size costs another baked font per weight, so say so when
 *  a label asks for something that is not a `FontSize` (times a bake factor). */
function warnIfOffScale(size: number): void {
  if (!import.meta.env.DEV || warnedSizes.has(size) || isScaleSize(size)) return;
  warnedSizes.add(size);
  console.warn(`[fonts] ${size}px is not on the FontSize scale; use a FontSize so no extra font is baked`);
}

/** Family name of a bitmap font baked for exactly `fontSize` CSS px at the
 *  device pixel ratio. The shipped 72px atlases look soft when shrunk 3-6x to
 *  12-26px labels; a font rasterised at its display size stays sharp. Fonts are
 *  installed lazily, one per (family, rounded size), from the CSS face, with
 *  `chars` (all of ASCII unless prewarming); glyphs outside ASCII (Cyrillic, symbols) are added on first use. Falls back to
 *  the shipped atlas when disabled or the bake fails. */
export function sizedFontFamily(family: GameFont, fontSize: number, chars: string = ASCII): string {
  if (!sizedFontsEnabled) return family === GameFont.OUTLINED ? GameFont.SEMIBOLD : family;
  const size = Math.max(1, Math.round(fontSize));
  warnIfOffScale(size);
  const name = `${family}@${size}`;
  const known = sizedFamilies.get(name);
  if (known !== undefined) return known;
  let resolved: string = family;
  try {
    const font = BitmapFontManager.install({
      name,
      style: {
        fontFamily: CSS_FACES[family].family,
        fontWeight: CSS_FACES[family].weight,
        fontSize: size,
        fill: 0xffffff,
        // Centered stroke: 1px of black shows outside the glyph.
        ...(family === GameFont.OUTLINED ? { stroke: { color: 0x000000, width: 2, join: 'round' as const } } : {}),
      },
      chars,
      resolution: Math.min(MAX_SIZED_RESOLUTION, Math.max(1, window.devicePixelRatio || 1)),
      padding: 2,
    });
    installedFonts.set(name, font as DynamicBitmapFont);
    resolved = name;
  } catch {
    // keep the shipped atlas
  }
  sizedFamilies.set(name, resolved);
  rememberFontSize(family, size);
  return resolved;
}
