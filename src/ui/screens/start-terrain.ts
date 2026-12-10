import { destroyingDrawn } from '../../gfx/suppress-pixi-warnings';
import { type Application, Container, Sprite } from 'pixi.js';
import { axialKey, HEX_TILT, hexToPixel } from '../../game/map/hex';
import { markDirty } from '../../gfx/render-gate';
import { createTerrainTextures, type TerrainTextures } from '../../render/texture-factory';
import { IcePhase, Season } from '@enums';
import { startTerrainMap } from './start-terrain-map';
import { finishIntro } from '../../util/intro-gate';

const HEX_SIZE = 54;
/** Rows rise into place one after another, the front (bottom) one first. */
const ROW_DELAY_MS = 150;
const ROW_APPEAR_MS = 450;
const ROW_RISE_PX = 40;
/** Rows of land; the water behind them may run under the menu. */
const LAND_ROWS = 4;
/** Screens shorter than this shrink the strip, so it does not swallow the menu. */
const FULL_SIZE_HEIGHT = 800;
const MAX_BAKE_RESOLUTION = 2;

function stripScale(screenH: number): number {
  return Math.min(1, screenH / FULL_SIZE_HEIGHT);
}

/** The decorative terrain along the bottom of the start screen. Its outer hexes are cut by the
 *  screen edges: half a hex wide at the sides, half a hex high at the bottom. */
export class StartTerrain extends Container {
  private readonly map = startTerrainMap();
  private textures: TerrainTextures | null = null;
  private screenW = 0;
  private screenH = 0;
  private readonly resolution: number;
  /** Row containers, back row first. */
  private rows: Container[] = [];
  /** When the appearance started; null until the textures are on the GPU. */
  private appearStart: number | null = null;
  /** Frames drawn with the rows all but invisible, so uploading the textures does not eat the animation. */
  private warmUpFrames = 2;

  constructor(private readonly app: Application) {
    super();
    this.eventMode = 'none';
    this.resolution = Math.min(window.devicePixelRatio || 1, MAX_BAKE_RESOLUTION);
    createTerrainTextures(app, this.map, HEX_SIZE * this.resolution, Season.SPRING, IcePhase.NONE)
      .then((textures) => {
        this.textures = textures;
        if (this.destroyed) {
          this.freeTextures();
          return;
        }
        this.app.ticker.add(this.animate);
        this.build();
      })
      .catch((e: unknown) => {
        console.warn('[start] terrain not drawn', e);
        finishIntro();
      });
  }

  resize(screenW: number, screenH: number): void {
    this.screenW = screenW;
    this.screenH = screenH;
    this.build();
  }

  /** Screen height the land takes at the bottom, which the menu should stay above. */
  landHeight(screenH: number): number {
    return LAND_ROWS * 1.5 * HEX_SIZE * HEX_TILT * stripScale(screenH);
  }

  override destroy(): void {
    this.app.ticker?.remove(this.animate);
    finishIntro();
    super.destroy({ children: true });
    this.freeTextures();
  }

  /** Places every row for the time passed; stops itself once all of them have arrived. */
  private animate = (): void => {
    if (this.warmUpFrames > 0) {
      this.warmUpFrames--;
      // Not 0: Pixi skips fully transparent containers.
      for (const row of this.rows) row.alpha = 0.001;
      markDirty();
      return;
    }
    this.appearStart ??= performance.now();
    const elapsed = performance.now() - this.appearStart;
    let done = true;
    this.rows.forEach((row, i) => {
      const t = Math.max(0, Math.min(1, (elapsed - (this.rows.length - 1 - i) * ROW_DELAY_MS) / ROW_APPEAR_MS));
      const eased = 1 - (1 - t) ** 3;
      row.alpha = eased;
      row.y = (1 - eased) * ROW_RISE_PX;
      if (t < 1) done = false;
    });
    if (done) {
      this.app.ticker.remove(this.animate);
      finishIntro();
    }
    markDirty();
  };

  private freeTextures(): void {
    destroyingDrawn(() => {
      for (const texture of this.textures?.ownedTextures ?? []) texture.destroy(true);
    });
    this.textures = null;
  }

  private build(): void {
    if (!this.textures || this.screenW === 0) return;
    for (const child of this.removeChildren()) child.destroy({ children: true });
    const scale = stripScale(this.screenH);
    const hexW = Math.sqrt(3) * HEX_SIZE;
    const rows = 1 + Math.max(...this.map.tiles.map((t) => t.row));
    const cols = 1 + Math.max(...this.map.tiles.map((t) => t.col));
    // Columns on screen (local units); the config is centred, so wider screens just show more of it.
    const visible = Math.ceil(this.screenW / scale / hexW) + 1;
    const first = Math.max(1, Math.floor((cols - visible) / 2));
    const bottomY = hexToPixel({ q: 0, r: rows - 1 }, HEX_SIZE).y;
    // Back rows first, so nearer hexes overlap the ones behind.
    this.rows = Array.from({ length: rows }, () => this.addChild(new Container()));
    for (const tile of this.map.tiles) {
      // One extra column on the left fills the half-hex step of the shifted rows.
      if (tile.col < first - 1 || tile.col > first + visible) continue;
      const tex = this.textures.tileTextures.get(axialKey(tile))!;
      const sprite = new Sprite(tex.texture);
      sprite.anchor.set(0.5, tex.anchorY);
      sprite.scale.set(1 / this.resolution);
      // The texture's anchor already accounts for the elevation.
      sprite.position.set((tile.col - first + (tile.row % 2) / 2) * hexW, hexToPixel(tile, HEX_SIZE).y - bottomY);
      this.rows[tile.row]!.addChild(sprite);
    }
    this.scale.set(scale);
    this.position.set(0, this.screenH);
    // Rebuilt rows start fully visible: put them where the intro has them.
    this.animate();
    markDirty();
  }
}
