import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BitmapText, Bounds, Container, Graphics, Rectangle, Sprite, Text } from 'pixi.js';
import { SetupScreen } from '../src/ui/screens/setup-screen';
import { useGameStore } from '../src/store/game-store';
import { type UIHost } from '../src/ui/host';
import { useAuthStore } from '../src/auth/auth-store';
import { AuthStatus, GameMode, Screen } from '@enums';

function makeHost(): UIHost {
  return {
    app: { screen: { width: 1280, height: 800 }, ticker: { add: (): void => {}, remove: (): void => {} } },
    screenLayer: new Container(),
    overlayLayer: new Container(),
  } as unknown as UIHost;
}

type KeyEvent = { key: string; preventDefault: () => void };

describe('SetupScreen', () => {
  let screen: SetupScreen;
  let keyHandler: ((e: KeyEvent) => void) | null;

  beforeEach(() => {
    Object.defineProperty(Text.prototype, 'width', { configurable: true, get: () => 60 });
    Object.defineProperty(Text.prototype, 'height', { configurable: true, get: () => 14 });
    const fakeBounds = new Bounds();
    fakeBounds.addRect(new Rectangle(0, 0, 60, 14));
    Object.defineProperty(Text.prototype, 'bounds', { configurable: true, get: () => fakeBounds });
    keyHandler = null;
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        getContext: () => ({
          measureText: (s: string) => ({ width: s.length * 8 }),
          createLinearGradient: () => ({ addColorStop: () => {} }),
          createRadialGradient: () => ({ addColorStop: () => {} }),
          fillRect: () => {},
          getImageData: () => ({ data: new Uint8ClampedArray(4) }),
        }),
        width: 0,
        height: 0,
      }),
    };
    (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {};
    const win = (globalThis as { window: { addEventListener: (t: string, cb: unknown) => void; removeEventListener: (t: string, cb: unknown) => void } }).window;
    win.addEventListener = (t, cb) => { if (t === 'keydown') keyHandler = cb as (e: KeyEvent) => void; };
    win.removeEventListener = () => {};
    screen = new SetupScreen();
    screen.mount(makeHost());
  });

  afterEach(() => {
    screen.destroy();
  });

  it('adds a back button', () => {
    expect((screen as unknown as { backBtn: unknown }).backBtn).toBeTruthy();
  });

  it('goes back to the start screen on backspace', () => {
    keyHandler!({ key: 'Backspace', preventDefault: () => {} });
    expect(useGameStore.getState().screen).toBe(Screen.START);
  });

  const press = (key: string): void => keyHandler!({ key, preventDefault: () => {} });
  const view = (): { selector: number; startBtn: { selected: boolean } } =>
    screen as unknown as { selector: number; startBtn: { selected: boolean } };

  it('shows tribe and options together with start selected', () => {
    expect(view().startBtn.selected).toBe(true);
  });

  it('reaches the back button as the last selector and triggers it with Enter', () => {
    useGameStore.setState({ screen: Screen.SETUP });
    press('ArrowDown'); // back
    expect(view().selector).toBe(5);
    press('Enter');
    expect(useGameStore.getState().screen).toBe(Screen.START);
  });

  it('changes the tribe with arrows on the tribe row', () => {
    const s = screen as unknown as { tribe: unknown };
    const before = s.tribe;
    for (let i = 0; i < 4; i++) press('ArrowUp'); // start -> tribe row
    expect(view().selector).toBe(0);
    press('ArrowRight');
    expect(s.tribe).not.toBe(before);
  });

  it('wraps the tribe description to the width of the four-icon row', () => {
    const s = screen as unknown as { tribeDesc: BitmapText; tribeItems: { el: Container }[] };
    const row = s.tribeItems.slice(0, 4).map((o) => o.el.x);
    expect(s.tribeDesc.style.wordWrapWidth).toBe(row[3]! - row[0]! + 56);
    expect(s.tribeDesc.x).toBe((row[0]! + row[3]!) / 2);
  });

  it('shows stars and games only while logged in', () => {
    const isStarRow = (c: Container): boolean => c.children.length === 3 && c.children.every((x) => x instanceof Sprite);
    const items = (): { el: Container; labelHeight: number }[] => (screen as unknown as { tribeItems: { el: Container; labelHeight: number }[] }).tribeItems;
    const stats = (): number => {
      let n = 0;
      const walk = (c: Container): void => c.children.forEach((ch) => {
        if (String((ch as { text?: unknown }).text ?? '').startsWith('Games:') || isStarRow(ch as Container)) n += 1;
        walk(ch as Container);
      });
      items().forEach((o) => walk(o.el));
      return n;
    };
    useAuthStore.setState({ status: AuthStatus.ANONYMOUS });
    const guestHeight = items()[0]!.labelHeight;
    expect(stats()).toBe(0);
    useAuthStore.setState({ status: AuthStatus.AUTHENTICATED });
    expect(items().length).toBe(7);
    // A star row and a games line per tribe.
    expect(stats()).toBe(7 * 2);
    expect(items()[0]!.labelHeight).toBeGreaterThan(guestHeight);
    useAuthStore.setState({ status: AuthStatus.ANONYMOUS });
    expect(stats()).toBe(0);
  });

  it('has nothing behind the content: no star background', () => {
    const { root, scroll, hints } = screen as unknown as { root: Container; scroll: { pad: Graphics; content: Container }; hints: Container };
    expect(root.children).toEqual([scroll.pad, scroll.content, hints]);
  });

  it('describes how to win in the selected mode, as wide as the tribe description, without moving the rest', () => {
    const s = screen as unknown as { tribeDesc: BitmapText; modeDesc: BitmapText; enemiesTitle: BitmapText; modeGroup: Container; refresh(): void };
    const select = (mode: GameMode): void => {
      useGameStore.getState().setMode(mode);
      s.refresh();
    };
    select(GameMode.CAPTURE);
    expect(s.modeDesc.text).toContain('more than half');
    expect(s.modeDesc.text).toContain('5 turns in a row');
    expect(s.modeDesc.style.wordWrapWidth).toBe(s.tribeDesc.style.wordWrapWidth);
    expect(s.modeDesc.x).toBe(s.tribeDesc.x);
    expect(s.modeDesc.y).toBeGreaterThan(s.modeGroup.y);
    expect(s.enemiesTitle.y).toBeGreaterThan(s.modeDesc.y + s.modeDesc.height);
    const enemiesY = s.enemiesTitle.y;
    select(GameMode.TURNS30);
    expect(s.modeDesc.text).toContain('turn 30');
    expect(s.enemiesTitle.y).toBe(enemiesY);
    select(GameMode.CAPTURE);
  });

  it('keeps the back button above the key hints when the column fills the screen', () => {
    useAuthStore.setState({ status: AuthStatus.AUTHENTICATED });
    const s = screen as unknown as { backBtn: Container & { boxHeight: number }; hints: Container; scroll: { maxScroll: number } };
    expect(s.hints.visible).toBe(true);
    // Scrolled to the end, at worst.
    expect(s.backBtn.y - s.scroll.maxScroll + s.backBtn.boxHeight).toBeLessThanOrEqual(s.hints.y);
    useAuthStore.setState({ status: AuthStatus.ANONYMOUS });
  });
});
