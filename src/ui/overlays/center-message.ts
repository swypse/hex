import { Container } from 'pixi.js';
import { spawnConfettiBurst } from '../../gfx/confetti';
import { useGameStore } from '../../store/game-store';
import { type UIHost } from '../host';
import { makeLabel } from '../../gfx/label';
import { makeIconChip } from '../kit/tribe-chip';
import { hasResourceTokens, makeRichLabel } from '../kit/rich-label';
import { ACHIEVEMENT_ATLAS_KEYS } from '../../gfx/achievement-icons';
import { makeAchievementChip } from '../kit/tribe-chip';
import { Popup, POPUP_BODY_SIZE } from '../kit/popup';
import { OverlayKind } from '@enums';
import { THEME } from '../../gfx/theme';

const FONT_SIZE = POPUP_BODY_SIZE;
const ICON_CHIP_SIZE = 48;
const ICON_ICON_GAP = 6;
const AUTO_HIDE_MS = 3000;

export class CenterMessage {
  private el: Container | null = null;
  private popup: Popup | null = null;
  private host: UIHost | null = null;
  private unsub: (() => void) | null = null;
  private current: string | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const el = new Container();
    root.addChild(el);
    this.el = el;
    this.unsub = useGameStore.subscribe(() => this.render());
    // Capture phase: Esc/Enter close the message before any other handler sees them.
    window.addEventListener('keydown', this.onKeyDown, true);
    this.render();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.popup || (e.key !== 'Escape' && e.key !== 'Enter')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) this.close();
  };

  private render(): void {
    if (!this.el || !this.host) return;
    const state = useGameStore.getState();
    // Messages wait while the skill tree covers the map and show once it closes.
    const message = state.overlay?.kind === OverlayKind.SKILL ? null : state.centerMessage;
    if (message === null) {
      if (this.current !== null || this.popup) {
        this.clearTimer();
        this.popup?.destroy();
        this.popup = null;
        this.current = null;
        this.el.removeChildren().forEach((c) => c.destroy({ children: true }));
      }
      return;
    }

    const needsBuild = message !== this.current || !this.popup;
    if (needsBuild) {
      this.current = message;
      this.clearTimer();
      this.hideTimer = setTimeout(() => this.close(), AUTO_HIDE_MS);
      this.popup?.destroy();
      this.popup = null;
      this.el.removeChildren().forEach((c) => c.destroy({ children: true }));

      const iconFile = useGameStore.getState().centerIconFile;
      const popup = iconFile
        ? this.makeIconPopup(message)
        : new Popup({
            app: this.host.app,
            modal: true,
            interactive: true,
            fitContent: true,
            closeOnBackdrop: true,
            closeOnEscape: false,
            onClose: () => this.close(),
            onTap: () => this.close(),
          });
      if (iconFile) {
        this.addIconContent(popup, message, iconFile);
      } else {
        const width = Math.max(120, popup.contentWidth);
        const text = hasResourceTokens(message)
          ? makeRichLabel(message, { fontSize: FONT_SIZE, fill: THEME.white, width })
          : makeLabel(message, { fontSize: FONT_SIZE, fill: THEME.white, wordWrap: true, wordWrapWidth: width });
        text.position.set(0, 0);
        popup.content.addChild(text);
      }
      this.el.addChild(popup.el);
      this.popup = popup;
      popup.finish();
      // Achievements get a ribbon burst from the middle of the card.
      if (iconFile && ACHIEVEMENT_ATLAS_KEYS.has(iconFile)) {
        const b = popup.el.getBounds();
        spawnConfettiBurst(this.host.app, this.el, b.x + b.width / 2, b.y + b.height / 2);
      }
    }
  }

  /** A fixed-width notification card: an icon centred above the text. */
  private makeIconPopup(message: string): Popup {
    const host = this.host!;
    const probe = makeLabel(message, { fontSize: FONT_SIZE, fill: THEME.white });
    const chipSize = this.chipSize();
    const screenW = host.app.screen.width;
    const desired = Math.max(probe.width, chipSize) + 8 + 40;
    return new Popup({
      app: host.app,
      modal: true,
      interactive: true,
      width: Math.min(Math.ceil(desired), Math.floor(screenW * 0.9)),
      closeOnBackdrop: true,
      closeOnEscape: false,
      onClose: () => this.close(),
      onTap: () => this.close(),
    });
  }

  private chipSize(): number {
    return useGameStore.getState().centerChipStyle?.size ?? ICON_CHIP_SIZE;
  }

  private addIconContent(popup: Popup, message: string, iconFile: string): void {
    const contentW = popup.contentWidth;
    const style = useGameStore.getState().centerChipStyle;
    const chipSize = style?.size ?? ICON_CHIP_SIZE;
    const label = makeLabel(message, {
      fontSize: FONT_SIZE,
      fill: THEME.white,
      wordWrap: true,
      wordWrapWidth: contentW,
    });
    label.anchor.set(0.5, 0);
    label.position.set(contentW / 2, chipSize + ICON_ICON_GAP);
    popup.content.addChild(label);
    const chip = ACHIEVEMENT_ATLAS_KEYS.has(iconFile)
      ? makeAchievementChip(iconFile, chipSize, style ? { bgColor: style.bgColor } : undefined)
      : makeIconChip(iconFile, chipSize, style ? { bgColor: style.bgColor } : undefined);
    chip.position.set(contentW / 2, chipSize / 2);
    popup.content.addChild(chip);
  }

  private clearTimer(): void {
    if (this.hideTimer !== null) clearTimeout(this.hideTimer);
    this.hideTimer = null;
  }

  /** A tap anywhere (card or backdrop) or the 3 s timer closes it. */
  private close(): void {
    this.clearTimer();
    useGameStore.getState().setCenterMessage(null);
  }

  hide(onDone: () => void): void {
    if (this.popup) this.popup.animateOut(onDone);
    else onDone();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown, true);
    if (this.unsub) this.unsub();
    this.unsub = null;
    this.clearTimer();
    this.popup?.destroy();
    this.popup = null;
    this.el?.destroy({ children: true });
    this.el = null;
    this.host = null;
    this.current = null;
  }
}
