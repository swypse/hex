import { Container, Graphics, Rectangle, type FederatedPointerEvent } from 'pixi.js';
import { clamp } from '../../util/math';
import { markDirty } from '../../gfx/render-gate';
import { THEME } from '../../gfx/theme';

export const SCROLLBAR_WIDTH = 6;
const MIN_THUMB = 24;
const TRACK_ALPHA = 0.15;
const THUMB_ALPHA = 0.6;

/** A vertical scrollbar. Drag the thumb, or press the track to jump there. */
export class Scrollbar extends Container {
  private readonly track = new Graphics();
  private readonly thumb = new Graphics();
  private trackHeight = 0;
  private thumbHeight = 0;
  private maxOffset = 0;
  private offset = 0;
  private pointerId: number | null = null;
  private lastClientY = 0;

  constructor(private readonly onScrollTo: (offset: number) => void) {
    super();
    this.addChild(this.track, this.thumb);
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointerdown', this.onDown);
  }

  /** Sizes the bar for `contentHeight` px of content seen through `viewHeight` px. */
  resize(viewHeight: number, contentHeight: number): void {
    this.trackHeight = viewHeight;
    this.maxOffset = Math.max(0, contentHeight - viewHeight);
    this.thumbHeight = clamp((viewHeight * viewHeight) / Math.max(1, contentHeight), Math.min(MIN_THUMB, viewHeight), viewHeight);
    const radius = SCROLLBAR_WIDTH / 2;
    this.track.clear().roundRect(0, 0, SCROLLBAR_WIDTH, viewHeight, radius).fill({ color: THEME.white, alpha: TRACK_ALPHA });
    this.thumb.clear().roundRect(0, 0, SCROLLBAR_WIDTH, this.thumbHeight, radius).fill({ color: THEME.white, alpha: THUMB_ALPHA });
    this.hitArea = new Rectangle(0, 0, SCROLLBAR_WIDTH, viewHeight);
    this.setOffset(this.offset);
  }

  /** Moves the thumb to match the content's scroll offset. */
  setOffset(offset: number): void {
    this.offset = clamp(offset, 0, this.maxOffset);
    this.thumb.position.y = this.maxOffset > 0 ? (this.offset / this.maxOffset) * (this.trackHeight - this.thumbHeight) : 0;
  }

  override destroy(): void {
    this.release();
    super.destroy({ children: true });
  }

  /** Content px scrolled per px of thumb travel. */
  private ratio(): number {
    const travel = this.trackHeight - this.thumbHeight;
    return travel > 0 ? this.maxOffset / travel : 0;
  }

  private onDown = (e: FederatedPointerEvent): void => {
    if (this.pointerId !== null || e.button !== 0) return;
    this.pointerId = e.pointerId;
    this.lastClientY = e.clientY;
    const y = this.toLocal(e.global).y;
    const onThumb = y >= this.thumb.position.y && y <= this.thumb.position.y + this.thumbHeight;
    if (!onThumb) this.onScrollTo((y - this.thumbHeight / 2) * this.ratio());
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  };

  private onMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    const dy = e.clientY - this.lastClientY;
    this.lastClientY = e.clientY;
    this.onScrollTo(this.offset + dy * this.ratio());
    markDirty();
  };

  private onUp = (e: PointerEvent): void => {
    if (e.pointerId === this.pointerId) this.release();
  };

  private release(): void {
    if (this.pointerId === null) return;
    this.pointerId = null;
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }
}
