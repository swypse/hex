import { Application, Container, Graphics, BitmapText, type FederatedPointerEvent, type FederatedWheelEvent } from 'pixi.js';
import { Button } from './button';
import { Scrollbar, SCROLLBAR_WIDTH } from './scrollbar';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { ButtonStyle, FontSize, PopupPosition, GameFont } from '@enums';
import { clamp } from '../../util/math';
import { easeOutCubic } from '../../util/easing';
import { markDirty } from '../../gfx/render-gate';
import { INERTIA_START_SPEED, INERTIA_STOP_SPEED } from '../../controller/zoom';

const PAD_H = 20;
const PAD_TOP = 16;
const PAD_BOTTOM = 16;
const TITLE_GAP = 28;
const FOOTER_GAP = 34;
const BUTTON_GAP = 12;
const CARD_RADIUS = 10;
/** Space between the card and the scrollbar beside it. */
const SCROLLBAR_GAP = 6;
const BACKDROP_COLOR = THEME.black;
const BACKDROP_ALPHA = 0.6;
const CARD_COLOR = THEME.card;
/** Flat shadow: one unblurred card-sized rect shifted by `SHADOW_OFFSET` on x and y. */
const SHADOW_OFFSET = 6;
const SHADOW_ALPHA = 0.35;
const CARD_BORDER_ALPHA = 0.12;
const DIVIDER_ALPHA = 0.12;
const ANIM_MS = 140;
const DEFAULT_WIDTH = 420;
const MAX_HEIGHT_SHARE = 0.6;
/** Finger travel (px) that makes a press a scroll, not a tap. */
const DRAG_SLOP = 6;
const MIN_CARD_HEIGHT = 80;
/** Release glide: residual speed per second, and the pause (ms) before release that cancels it. */
const INERTIA_DECAY = 0.01;
const INERTIA_IDLE_MS = 80;

/** Standard body text size used across popups. */
export const POPUP_BODY_SIZE = FontSize.SMALL;

interface PopupOpts {
  app: Application;
  /** Centered header text. Optional. */
  title?: string;
  /** Preferred content area width (px). Never exceeds 90% of the screen width. */
  width?: number;
  /** Fixed card height. When omitted the card sizes itself to the content and is capped at 60% of the screen height. */
  height?: number;
  /** Share of the screen height the card may take. Default 0.6. */
  maxHeightShare?: number;
  /** Footer buttons, laid out in a fixed row below the (possibly scrolling) content area. */
  buttons?: Button[];
  /** Dim the screen behind and block map interaction. Default true. */
  modal?: boolean;
  /** Allow scroll gestures inside the content area when content overflows. Default true. */
  scrollable?: boolean;
  /** Show a scrollbar beside the card's right side while the content overflows. Default false. */
  scrollbar?: boolean;
  /** Close when the backdrop is tapped. Requires onClose. Default modal && !!onClose. */
  closeOnBackdrop?: boolean;
  /** Close on the Escape key. Requires onClose. Default true. */
  closeOnEscape?: boolean;
  /** The card itself captures pointer events inside it (blocks the map). Default true. */
  interactive?: boolean;
  /** Message mode: no chrome; the card shrinks to fit the content width. */
  fitContent?: boolean;
  /** Where to place the card: centered (default) or anchored to the top. */
  position?: PopupPosition;
  /** For position 'top': distance from the top of the screen to the card. */
  topY?: number;
  onClose?: () => void;
  /** Called when the interactive card itself is tapped. */
  onTap?: () => void;
}

export class Popup {
  /** Root container: [backdrop, card]. Added by the caller to a parent container. */
  readonly el: Container;
  /** The card container; the area whose taps trigger onTap. */
  readonly cardEl: Container;
  /** The content group. Add popup content children here (y starts at 0). It is clipped and can scroll. */
  readonly content: Container;
  readonly footer: Container;
  readonly isFixedHeight: boolean;
  /** Final inner content width in px. Use it for wrapping text so content never exceeds the card. */
  get contentWidth(): number {
    return this._contentWidth;
  }
  /** Width for each of `count` equal footer buttons: `max`, or less when they would not fit the card. */
  buttonWidth(count: number, max: number): number {
    return Math.min(max, Math.floor((this._contentWidth - BUTTON_GAP * (count - 1)) / count));
  }
  /** Inner content area height in px. Fixed-height popups know it immediately. */
  get contentAreaHeight(): number {
    return this.contentHeight;
  }
  get width(): number {
    return this.cardWidth;
  }
  get height(): number {
    return this.cardHeight;
  }

  /** Screen coordinates of the content area's top-left corner. */
  contentScreenOrigin(): { x: number; y: number } {
    const cardTop = this.positionTop ? this.topY : (this.app.screen.height - this.cardHeight) / 2;
    const cx = this.app.screen.width / 2 - this.cardWidth / 2;
    return { x: cx + PAD_H, y: cardTop + this.contentAreaY };
  }

  private readonly app: Application;
  private readonly opts: PopupOpts;
  private readonly backdrop: Graphics;
  private readonly shadow: Graphics;
  private readonly card: Container;
  private readonly bg: Graphics;
  private readonly viewport: Container;
  private readonly clip: Graphics;
  private readonly scrollPad: Graphics;
  private readonly titleText: BitmapText | null;
  private readonly modal: boolean;
  private buttons: Button[] = [];
  private scrollable: boolean;
  private fitContent: boolean;
  private positionTop: boolean;
  private topY: number;
  private cardWidth = DEFAULT_WIDTH;
  private _contentWidth = 0;
  private cardHeight = 0;
  private contentHeight = 0;
  private contentAreaY = 0;
  private contentNaturalHeight = 0;
  private scrollOffset = 0;
  private scrollMax = 0;
  private readonly scrollbar: Scrollbar | null;
  private closing = false;
  private disposed = false;
  private rafId: number | null = null;
  private pointerId: number | null = null;
  private lastClientY = 0;
  private dragTravel = 0;
  private listening = false;
  /** Scroll velocity (px/s) of the drag, and the ticker callback of the release glide. */
  private scrollVelocity = 0;
  private lastMoveTime = 0;
  private inertiaFn: ((t: { deltaMS: number }) => void) | null = null;
  private tickerFn: ((t: { deltaMS: number }) => void) | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(opts: PopupOpts) {
    this.opts = opts;
    this.app = opts.app;
    this.modal = opts.modal ?? true;
    this.scrollable = opts.scrollable ?? true;
    this.fitContent = opts.fitContent ?? false;
    this.positionTop = (opts.position ?? PopupPosition.CENTER) === PopupPosition.TOP;
    this.topY = opts.topY ?? 64;

    const screenW = this.app.screen.width;
    const screenH = this.app.screen.height;
    const maxW = Math.floor(screenW * 0.9);
    const maxH = Math.floor(screenH * (opts.maxHeightShare ?? MAX_HEIGHT_SHARE));
    // In fit-content mode start at the width cap so text can wrap; the card
    // shrinks down to the actual content width during layout.
    this.cardWidth = this.fitContent ? maxW : clamp(opts.width ?? DEFAULT_WIDTH, 0, maxW);
    this._contentWidth = Math.max(0, this.cardWidth - PAD_H * 2);

    this.el = new Container();

    this.backdrop = new Graphics();
    this.backdrop.rect(0, 0, screenW, screenH).fill({ color: BACKDROP_COLOR, alpha: this.modal ? BACKDROP_ALPHA : 0 });
    this.backdrop.alpha = 0;
    this.backdrop.eventMode = this.modal ? 'static' : 'none';
    if (this.modal) {
      this.backdrop.on('pointertap', () => {
        if (this.closing) return;
        if (opts.closeOnBackdrop ?? !!opts.onClose) opts.onClose?.();
      });
    }
    this.el.addChild(this.backdrop);

    this.shadow = new Graphics();
    this.el.addChild(this.shadow);

    this.card = new Container();
    this.cardEl = this.card;
    const interactive = opts.interactive ?? true;
    this.card.eventMode = interactive ? 'static' : 'none';
    if (interactive) this.card.on('pointertap', () => opts.onTap?.());
    this.bg = new Graphics();
    this.titleText = opts.title
      ? makeLabel(opts.title, { font: GameFont.SEMIBOLD, fontSize: FontSize.NORMAL, fill: THEME.white, wordWrap: true, wordWrapWidth: Math.max(120, this.contentWidth) })
      : null;

    this.viewport = new Container();
    this.viewport.eventMode = 'static';
    this.clip = new Graphics();
    this.scrollPad = new Graphics();
    this.content = new Container();
    this.content.eventMode = 'passive';
    this.footer = new Container();

    this.card.addChild(this.bg);
    if (this.titleText) this.card.addChild(this.titleText);
    this.card.addChild(this.viewport);
    this.card.addChild(this.footer);
    this.el.addChild(this.card);

    this.scrollbar = opts.scrollbar ? new Scrollbar((offset) => this.scrollTo(offset)) : null;
    if (this.scrollbar) {
      this.scrollbar.on('wheel', this.onWheel);
      this.card.addChild(this.scrollbar);
    }

    this.buttons = [...(opts.buttons ?? [])];
    this.buttons.forEach((b) => this.footer.addChild(b));

    this.isFixedHeight = opts.height !== undefined;
    if (this.isFixedHeight) {
      this.cardHeight = clamp(opts.height!, MIN_CARD_HEIGHT, maxH);
      this.contentHeight = Math.max(0, this.cardHeight - this.overhead());
    }

    if (opts.closeOnEscape ?? true) {
      this.keyHandler = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (this.closing) return;
          opts.onClose?.();
        }
      };
      window.addEventListener('keydown', this.keyHandler);
    }
  }

  private overhead(): number {
    const titleH = this.titleText ? this.titleText.height + TITLE_GAP : 0;
    const buttons = this.measureButtons();
    const footerH = buttons.buttons.length > 0 ? FOOTER_GAP + buttons.height : 0;
    return PAD_TOP + titleH + footerH + PAD_BOTTOM;
  }

  private measureButtons(): { buttons: Button[]; width: number; height: number } {
    if (this.buttons.length === 0) return { buttons: this.buttons, width: 0, height: 0 };
    let height = 0;
    let width = 0;
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i]!;
      height = Math.max(height, b.height);
      width += b.width;
      if (i > 0) width += BUTTON_GAP;
    }
    return { buttons: this.buttons, width, height };
  }

  private measureContentHeight(): number {
    const savedMask = this.content.mask;
    this.content.mask = null;
    let b: { maxY: number };
    try {
      b = this.content.getLocalBounds();
    } catch {
      b = { maxY: 0 };
    } finally {
      this.content.mask = savedMask;
    }
    if (Number.isFinite(b.maxY) && b.maxY > 0) return b.maxY;
    // Fallback: text/row metrics even when container bounds are not ready yet.
    let max = 0;
    for (const child of this.content.children) {
      const bottom = child.position.y + (child as { height: number }).height;
      if (Number.isFinite(bottom)) max = Math.max(max, bottom);
    }
    return max;
  }

  private measureContentWidth(): number {
    const savedMask = this.content.mask;
    this.content.mask = null;
    let b: { minX: number; maxX: number };
    try {
      b = this.content.getLocalBounds();
    } catch {
      b = { minX: 0, maxX: 0 };
    } finally {
      this.content.mask = savedMask;
    }
    if (Number.isFinite(b.maxX) && Number.isFinite(b.minX) && b.maxX > b.minX) return b.maxX - b.minX;
    let max = 0;
    for (const child of this.content.children) {
      const right = child.position.x + (child as { width: number }).width;
      if (Number.isFinite(right)) max = Math.max(max, right);
    }
    return max;
  }

  setButtons(buttons: Button[]): void {
    this.buttons = [...buttons];
    this.layoutCard();
  }

  /** Lay out the card and animate it in. Call after adding content children and footer buttons. */
  finish(): void {
    this.layoutCard();
    this.animateIn();
    // Text metrics can change once the web font is applied; re-measure on the
    // next frame so the card grows/shrinks (within the size cap) to fit text.
    if (typeof requestAnimationFrame === 'function' && !this.isFixedHeight) {
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        if (!this.closing && !this.disposed) this.layoutCard();
      });
    }
  }

  /** Re-layout after content children changed (auto height + scroll state). */
  reflow(): void {
    this.layoutCard();
  }

  private layoutCard(): void {
    if (this.disposed) return;
    const buttons = this.measureButtons();
    if (this.fitContent) {
      const maxW = Math.floor(this.app.screen.width * 0.9);
      const naturalW = this.measureContentWidth();
      const newW = clamp(Math.ceil(naturalW) + PAD_H * 2, 0, maxW);
      if (newW !== this.cardWidth) {
        this.cardWidth = newW;
        this._contentWidth = Math.max(0, newW - PAD_H * 2);
      }
    }
    const overhead = this.overhead();
    this.contentNaturalHeight = this.measureContentHeight();

    if (!this.isFixedHeight) {
      const screenH = this.app.screen.height;
      const maxH = Math.floor(screenH * (this.opts.maxHeightShare ?? MAX_HEIGHT_SHARE));
      const natural = overhead + this.contentNaturalHeight;
      // A message card hugs its text (equal padding top and bottom); other
      // popups keep a minimum height so short dialogs do not look squashed.
      const minH = this.fitContent ? 0 : MIN_CARD_HEIGHT;
      this.cardHeight = clamp(natural, minH, maxH);
      this.contentHeight = Math.max(0, this.cardHeight - overhead);
    }

    const titleH = this.titleText ? this.titleText.height : 0;
    const contentY = PAD_TOP + (titleH > 0 ? titleH + TITLE_GAP : 0);
    this.contentAreaY = contentY;
    const buttonsH = buttons.buttons.length > 0 ? buttons.height : 0;
    const footerY = this.cardHeight - PAD_BOTTOM - buttonsH;

    this.bg.clear().roundRect(0, 0, this.cardWidth, this.cardHeight, CARD_RADIUS).fill(CARD_COLOR);
    this.bg.roundRect(0, 0, this.cardWidth, this.cardHeight, CARD_RADIUS).stroke({ color: THEME.white, alpha: CARD_BORDER_ALPHA, width: 1, alignment: 1 });
    if (this.titleText) {
      const dividerY = PAD_TOP + this.titleText.height + TITLE_GAP / 2;
      this.bg.rect(PAD_H, dividerY, this.cardWidth - PAD_H * 2, 1).fill({ color: THEME.white, alpha: DIVIDER_ALPHA });
    }
    this.shadow.clear();
    this.shadow
      .roundRect(0, 0, this.cardWidth, this.cardHeight, CARD_RADIUS)
      .fill({ color: THEME.black, alpha: SHADOW_ALPHA });
    const cardTop = this.positionTop ? this.topY : (this.app.screen.height - this.cardHeight) / 2;
    const shadowX = this.app.screen.width / 2 - this.cardWidth / 2 + SHADOW_OFFSET;
    const shadowY = cardTop + SHADOW_OFFSET;
    this.shadow.position.set(shadowX, shadowY);
    this.card.pivot.set(this.cardWidth / 2, this.cardHeight / 2);
    this.card.position.set(this.app.screen.width / 2, cardTop + this.cardHeight / 2);
    if ((this.opts.interactive ?? true) && this.cardWidth > 0) {
      // The scrollbar hangs outside the card: it must stay hittable, and a press on it must not reach the backdrop.
      this.card.hitArea = { contains: (x: number, y: number): boolean =>
        (x >= 0 && y >= 0 && x <= this.cardWidth && y <= this.cardHeight) || this.isOnScrollbar(x, y),
      };
    }

    if (this.titleText) {
      this.titleText.anchor.set(0.5, 0.5);
      this.titleText.position.set(this.cardWidth / 2, PAD_TOP + titleH / 2);
    }

    this.clip.clear().rect(0, 0, this.contentWidth, this.contentHeight).fill(CARD_COLOR);
    this.clip.position.set(0, 0);
    this.scrollPad.clear().rect(0, 0, this.contentWidth, this.contentHeight).fill({ color: THEME.black, alpha: 0.001 });
    this.scrollPad.position.set(0, 0);

    this.viewport.position.set(PAD_H, contentY);
    // addChild() moves existing children to the end, so calling in this order
    // keeps clip < pad < content (content on top) without detaching anything.
    this.viewport.addChild(this.clip);
    this.viewport.addChild(this.scrollPad);
    this.viewport.addChild(this.content);
    this.content.position.set(0, -this.scrollOffset);

    // Less than a pixel is a rounding remainder, not hidden content.
    const hidden = this.contentNaturalHeight - this.contentHeight;
    this.scrollMax = hidden >= 1 ? hidden : 0;
    this.scrollOffset = clamp(this.scrollOffset, 0, this.scrollMax);
    this.content.position.y = -this.scrollOffset;
    this.content.mask = this.clip;

    if (this.scrollbar) {
      this.scrollbar.visible = this.scrollMax > 0 && this.scrollable;
      this.scrollbar.position.set(this.cardWidth + SCROLLBAR_GAP, contentY);
      this.scrollbar.resize(this.contentHeight, this.contentNaturalHeight);
      this.scrollbar.setOffset(this.scrollOffset);
    }

    const canScroll = this.scrollMax > 0 && this.scrollable;
    this.scrollPad.eventMode = canScroll ? 'static' : 'none';
    if (canScroll) {
      this.enableScrollListeners();
    } else {
      this.disableScrollListeners();
    }

    this.buttons.forEach((b, i) => b.adoptStyle(i === 0 ? ButtonStyle.POPUP : ButtonStyle.POPUP_OUTLINE));
    this.footer.removeChildren();
    this.buttons.forEach((b) => this.footer.addChild(b));
    let bx = (this.cardWidth - buttons.width) / 2;
    this.footer.position.set(0, footerY);
    for (const b of this.buttons) {
      b.position.set(bx, 0);
      bx += b.width + BUTTON_GAP;
    }
  }

  private enableScrollListeners(): void {
    if (this.listening) return;
    this.listening = true;
    // Drags begin anywhere in the scrollable area (including over content
    // text/icons) so scrolling never depends on hitting the blank pad. Wheel
    // events bubble from interactive children through the viewport.
    this.scrollPad.on('pointerdown', this.onScrollPointerDown);
    this.viewport.on('pointerdown', this.onScrollPointerDown);
    this.scrollPad.on('wheel', this.onWheel);
    this.viewport.on('wheel', this.onWheel);
  }

  private disableScrollListeners(): void {
    if (!this.listening) return;
    this.listening = false;
    this.scrollPad.off('pointerdown', this.onScrollPointerDown);
    this.viewport.off('pointerdown', this.onScrollPointerDown);
    this.scrollPad.off('wheel', this.onWheel);
    this.viewport.off('wheel', this.onWheel);
    this.pointerId = null;
  }

  /** Scrolls the content by `dy` px (clamped); `null` jumps back to the top. */
  scrollBy(dy: number | null): void {
    this.applyScroll(dy === null ? 0 : this.scrollOffset + dy);
  }

  /** Scrolls just enough to show the content between `top` and `bottom`. */
  reveal(top: number, bottom: number): void {
    this.applyScroll(Math.min(top, Math.max(this.scrollOffset, bottom - this.contentHeight)));
  }

  /** The last press scrolled the content, so its release is not a tap on what lies under it. */
  get wasDragged(): boolean {
    return this.dragTravel > DRAG_SLOP;
  }

  private scrollTo(offset: number): void {
    this.stopInertia();
    this.applyScroll(offset);
  }

  private applyScroll(offset: number): void {
    this.scrollOffset = clamp(offset, 0, this.scrollMax);
    this.content.position.y = -this.scrollOffset;
    this.scrollbar?.setOffset(this.scrollOffset);
  }

  private isOnScrollbar(x: number, y: number): boolean {
    const bar = this.scrollbar;
    if (!bar?.visible) return false;
    return x >= bar.x && x <= bar.x + SCROLLBAR_WIDTH && y >= bar.y && y <= bar.y + this.contentHeight;
  }

  /** Keeps scrolling after a drag is released, slowing down until it stops or hits an end. */
  private startInertia(): void {
    if (this.inertiaFn || !this.app.ticker) return;
    const fn = (t: { deltaMS: number }): void => {
      const dt = Math.min(0.05, t.deltaMS / 1000);
      const before = this.scrollOffset;
      this.applyScroll(before + this.scrollVelocity * dt);
      this.scrollVelocity *= Math.pow(INERTIA_DECAY, dt);
      markDirty();
      if (this.scrollOffset === before || Math.abs(this.scrollVelocity) < INERTIA_STOP_SPEED) this.stopInertia();
    };
    this.inertiaFn = fn;
    this.app.ticker.add(fn);
  }

  private stopInertia(): void {
    if (this.inertiaFn) this.app.ticker?.remove(this.inertiaFn);
    this.inertiaFn = null;
    this.scrollVelocity = 0;
  }

  private onWheel = (e: FederatedWheelEvent): void => {
    this.stopInertia();
    if (this.scrollMax <= 0 || e.deltaY === 0) return;
    this.applyScroll(this.scrollOffset + e.deltaY);
  };

  private onScrollPointerDown = (e: FederatedPointerEvent): void => {
    if (this.scrollMax <= 0 || this.pointerId !== null || e.button !== 0) return;
    this.stopInertia();
    this.pointerId = e.pointerId;
    this.lastClientY = e.clientY;
    this.dragTravel = 0;
    this.scrollVelocity = 0;
    this.lastMoveTime = performance.now();
    window.addEventListener('pointermove', this.onWindowMove);
    window.addEventListener('pointerup', this.onWindowUp);
    window.addEventListener('pointercancel', this.onWindowUp);
  };

  private onWindowMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    const dy = e.clientY - this.lastClientY;
    this.lastClientY = e.clientY;
    if (dy === 0) return;
    this.dragTravel += Math.abs(dy);
    const now = performance.now();
    const dt = Math.max(1, now - this.lastMoveTime) / 1000;
    this.lastMoveTime = now;
    this.scrollVelocity = this.scrollVelocity * 0.8 + (-dy / dt) * 0.2;
    this.applyScroll(this.scrollOffset - dy);
  };

  private onWindowUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    // A pause before release means the finger stopped: no glide.
    const stale = performance.now() - this.lastMoveTime > INERTIA_IDLE_MS;
    if (e.type === 'pointerup' && !stale && Math.abs(this.scrollVelocity) >= INERTIA_START_SPEED) this.startInertia();
    window.removeEventListener('pointermove', this.onWindowMove);
    window.removeEventListener('pointerup', this.onWindowUp);
    window.removeEventListener('pointercancel', this.onWindowUp);
  };

  private animateIn(): void {
    this.card.scale.set(0.92);
    this.backdrop.alpha = 0;
    this.tween(ANIM_MS, (p) => {
      if (this.disposed) return;
      this.card.scale.set(0.92 + 0.08 * p);
      if (this.modal) this.backdrop.alpha = BACKDROP_ALPHA * p;
    });
  }

  /** Play the scale-out animation. Caller is responsible for destroying afterwards. */
  animateOut(onDone?: () => void): void {
    if (this.closing) {
      onDone?.();
      return;
    }
    this.closing = true;
    this.pointerId = null;
    window.removeEventListener('pointermove', this.onWindowMove);
    window.removeEventListener('pointerup', this.onWindowUp);
    window.removeEventListener('pointercancel', this.onWindowUp);
    this.tween(ANIM_MS, (p) => {
      if (this.disposed) return;
      this.card.scale.set(1 - 0.08 * p);
      if (this.modal) this.backdrop.alpha = BACKDROP_ALPHA * (1 - p);
    }, onDone);
  }

  private tween(durationMs: number, step: (p: number) => void, onDone?: () => void): void {
    const ticker = this.app.ticker;
    if (!ticker) {
      step(1);
      onDone?.();
      return;
    }
    let elapsed = 0;
    const fn = (t: { deltaMS: number }): void => {
      if (this.disposed) {
        ticker.remove(fn);
        this.tickerFn = null;
        return;
      }
      elapsed += t.deltaMS;
      const p = Math.min(1, elapsed / durationMs);
      step(easeOutCubic(p));
      if (p >= 1) {
        ticker.remove(fn);
        this.tickerFn = null;
        onDone?.();
      }
    };
    this.tickerFn = fn;
    ticker.add(fn);
  }

  destroy(): void {
    this.disposed = true;
    this.closing = true;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    if (this.tickerFn && this.app.ticker) this.app.ticker.remove(this.tickerFn);
    this.tickerFn = null;
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = null;
    this.disableScrollListeners();
    this.stopInertia();
    this.pointerId = null;
    if (this.el.parent) this.el.parent.removeChild(this.el);
    this.el.destroy({ children: true });
  }
}
