import { DOMAdapter, Sprite, Texture } from 'pixi.js';
import { TRIBES, type Tribe } from '../game/tribes';
import { UNIT_IMAGE_FILES } from '../game/units/units';
import { markDirty } from '../gfx/render-gate';
import type { UnitType } from '@enums';
import { ensureTribeAtlas, tribeTileTexture } from './tribe-atlas';

/** Texture pixels per unit of size: the screen's own, so a portrait is drawn 1:1 and stays crisp. */
const RESOLUTION = Math.max(1, globalThis.window?.devicePixelRatio || 1);
/** Pixels fainter than this (0-255) don't count as the unit. */
const MIN_ALPHA = 16;
const baked = new Map<string, Texture>();

interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The box around the visible pixels; null when there are none. */
export function opaqueBounds(rgba: Uint8ClampedArray, w: number, h: number): Bounds | null {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3]! < MIN_ALPHA) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = y;
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Crops a map texture to the unit itself and scales it smoothly to fit a `size` square. */
function bake(texture: Texture, size: number): Texture | null {
  const { x, y, width: w, height: h } = texture.frame;
  const source = texture.source.resource as CanvasImageSource;
  const full = DOMAdapter.get().createCanvas(w, h);
  const fullCtx = full.getContext('2d') as CanvasRenderingContext2D | null;
  if (!fullCtx) return null;
  fullCtx.drawImage(source, x, y, w, h, 0, 0, w, h);
  const b = opaqueBounds(fullCtx.getImageData(0, 0, w, h).data, w, h);
  if (!b) return null;
  const k = (size * RESOLUTION) / Math.max(b.w, b.h);
  const out = DOMAdapter.get().createCanvas(Math.round(b.w * k), Math.round(b.h * k));
  const ctx = out.getContext('2d') as CanvasRenderingContext2D | null;
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(full as unknown as CanvasImageSource, b.x, b.y, b.w, b.h, 0, 0, out.width, out.height);
  return Texture.from(out as unknown as HTMLCanvasElement);
}

/** A tribe's unit as it looks on the map, without the empty space around it, centred on (0,0)
 *  and fitted into a `size` square. Filled in once the tribe's atlas has loaded. */
export function makeUnitPortrait(tribe: Tribe, type: Exclude<UnitType, 'pirate'>, size: number): Sprite {
  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  sprite.roundPixels = true;
  const code = TRIBES.find((tr) => tr.id === tribe)!.code;
  const frame = UNIT_IMAGE_FILES[tribe][type].replace(/\.png$/, '');
  const key = `${frame}:${size}`;
  const apply = (texture: Texture): void => {
    sprite.texture = texture;
    sprite.scale.set(1 / RESOLUTION);
  };
  const ready = baked.get(key);
  if (ready) {
    apply(ready);
    return sprite;
  }
  void ensureTribeAtlas(code).then(() => {
    if (sprite.destroyed) return;
    const source = tribeTileTexture(code, frame);
    const texture = baked.get(key) ?? (source && bake(source, size));
    if (!texture) return;
    baked.set(key, texture);
    apply(texture);
    markDirty();
  });
  return sprite;
}
