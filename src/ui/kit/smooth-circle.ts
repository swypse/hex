import { type Application, Graphics, Sprite, type Texture } from 'pixi.js';

export interface CircleStyle {
  radius: number;
  fill: number;
  stroke: number;
  strokeWidth: number;
  /** Where the stroke sits on the path: 0 outside, 0.5 centred (default), 1 inside. */
  alignment?: number;
}

const BAKE_RESOLUTION = 4;
const baked = new Map<string, Texture>();

function drawCircle({ radius, fill, stroke, strokeWidth, alignment = 0.5 }: CircleStyle): Graphics {
  return new Graphics().circle(0, 0, radius).fill(fill).stroke({ width: strokeWidth, color: stroke, alpha: 1, alignment });
}

/** A stroked circle centred on (0,0), baked once per style into a supersampled, mipmapped texture:
 *  live vector strokes look jagged and shimmer when scaled down. Drawn live without a renderer. */
export function makeSmoothCircle(app: Application | undefined, style: CircleStyle): Sprite | Graphics {
  if (!app?.renderer?.generateTexture) return drawCircle(style);
  const key = [style.radius, style.fill, style.stroke, style.strokeWidth, style.alignment].join(':');
  let texture = baked.get(key);
  if (!texture) {
    // The mip chain has to exist from the first render: setting the flags after baking never generates it,
    // and a 4x supersampled texture sampled without mipmaps at 1x looks jagged.
    const circle = drawCircle(style);
    texture = app.renderer.generateTexture({
      target: circle,
      resolution: BAKE_RESOLUTION,
      antialias: true,
      textureSourceOptions: { autoGenerateMipmaps: true, scaleMode: 'linear', mipmapFilter: 'linear' },
    });
    texture.source.updateMipmaps();
    circle.destroy();
    baked.set(key, texture);
  }
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  return sprite;
}
