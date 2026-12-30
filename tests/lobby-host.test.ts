import { gameController } from '@/controller/game-controller';
import { Tribe, TRIBES } from '@/game/tribes';
import { useGameStore } from '@/store/game-store';
import { type UIHost } from '@/ui/host';
import { Button } from '@/ui/kit/button';
import { ButtonGroup } from '@/ui/kit/button-group';
import { LobbyScreen } from '@/ui/screens/lobby-screen';
import { GameMode, LobbyRole, Screen } from '@enums';
import { TRIBE_ROW_STEP } from '../src/ui/kit/tribe-layout';
import { BitmapText, Container, Graphics, Sprite } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function makeHost(): UIHost {
  return {
    app: { screen: { width: 1280, height: 800 } },
    screenLayer: new Container(),
    overlayLayer: new Container(),
  } as unknown as UIHost;
}

function installCanvasDom(): void {
  (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {
  };
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({
          width: s.length * 8,
          actualBoundingBoxLeft: 0,
          actualBoundingBoxRight: s.length * 8,
          actualBoundingBoxAscent: 12,
          actualBoundingBoxDescent: 3,
        }),
      }),
      width: 0,
      height: 0,
    }),
    activeElement: null,
  };
  (globalThis as { HTMLInputElement?: unknown }).HTMLInputElement = class {
  };
}

// Every display object under the screen's root container, including the
// screen-scroll content group introduced to make overflowing screens scroll.
function uiNodes(screen: LobbyScreen): Container[] {
  const root = (screen as unknown as { root: Container }).root!;
  const out: Container[] = [];
  const walk = (n: Container): void => {
    out.push(n);
    for (const ch of n.children) walk(ch);
  };
  walk(root);
  return out;
}

function hasDirectText(c: Container, text: string): boolean {
  return c.children.some((ch) => ch instanceof BitmapText && String((ch as BitmapText).text).toUpperCase() === text.toUpperCase());
}

function textsOf(c: Container): string[] {
  return c.children.filter((ch) => ch instanceof BitmapText).map((ch) => String((ch as BitmapText).text));
}

// The picker always draws the tribes as two centered rows (top row gets the
// larger share). Within a row the 88px step comes from TRIBE_GAP * 2 (32px gap
// + 56px circle); the two rows sit TRIBE_ROW_STEP apart.
function expectTribeGridTwoRows(options: Container[]): void {
  expect(options).toHaveLength(TRIBES.length);
  const rowYs = [...new Set(options.map((o) => Math.round(o.position.y)))].sort((a, b) => a - b);
  expect(rowYs).toHaveLength(2);
  expect(rowYs[1]! - rowYs[0]!).toBeCloseTo(TRIBE_ROW_STEP, 5);
  for (const ry of rowYs) {
    const row = options.filter((o) => Math.round(o.position.y) === ry);
    const xs = row.map((o) => o.position.x).sort((a, b) => a - b);
    expect(xs[1]! - xs[0]!).toBeCloseTo(88, 5);
    expect(xs[0]! + xs[xs.length - 1]!).toBeCloseTo(1280, 5);
  }
}

type KeyboardEventLike = { key: string; preventDefault: () => void };

describe('LobbyScreen host keyboard navigation', () => {
  let screen: LobbyScreen;
  let host: ReturnType<typeof makeHost>;
  let keyHandler: ((e: KeyboardEventLike) => void) | null;

  beforeEach(() => {
    installCanvasDom();
    keyHandler = null;
    const win = (globalThis as {
      window: {
        addEventListener: (t: string, cb: unknown) => void;
        removeEventListener: (t: string, cb: unknown) => void
      }
    }).window;
    win.addEventListener = (t, cb) => {
      if (t === 'keydown') keyHandler = cb as (e: KeyboardEventLike) => void;
    };
    win.removeEventListener = () => {
    };

    host = makeHost();
    screen = new LobbyScreen();
    screen.mount(host);
    (screen as unknown as { view: string }).view = 'host';
    (screen as unknown as { render: () => void }).render();
  });

  afterEach(() => {
    screen.destroy();
    vi.restoreAllMocks();
  });

  const key = (k: string): void => keyHandler!({
    key: k, preventDefault: () => {
    }
  });
  const state = (): {
    focus: number;
    tribe: number;
    humans: number;
    aiCount: number;
    mode: string;
    view: string;
  } => {
    const s = screen as unknown as {
      focus: number;
      tribe: number;
      humans: number;
      aiCount: number;
      mode: string;
      view: string
    };
    return { focus: s.focus, tribe: s.tribe, humans: s.humans, aiCount: s.aiCount, mode: s.mode, view: s.view };
  };

  it('moves focus up/down across the groups', () => {
    expect(state().focus).toBe(0);
    key('ArrowDown');
    expect(state().focus).toBe(1);
    key('ArrowDown');
    expect(state().focus).toBe(2);
    key('ArrowUp');
    expect(state().focus).toBe(1);
  });

  it('changes the value within the focused group with left/right', () => {
    expect(state().tribe).toBe(TRIBES[0]!.id);
    key('ArrowRight');
    expect(state().tribe).toBe(TRIBES[1]!.id);
    key('ArrowLeft');
    expect(state().tribe).toBe(TRIBES[0]!.id);

    key('ArrowDown'); // focus humans
    const humansBefore = state().humans;
    key('ArrowRight');
    expect(state().humans).toBe(humansBefore + 1);

    key('ArrowDown'); // focus ai
    const aiBefore = state().aiCount;
    const aiOpts = Array.from({ length: 8 - state().humans }, (_, i) => i);
    key('ArrowRight');
    expect(state().aiCount).toBe(aiOpts[(aiOpts.indexOf(aiBefore) + 1) % aiOpts.length]);

    key('ArrowDown'); // focus mode
    key('ArrowRight');
    expect(state().mode).toBe(GameMode.TURNS30);
  });

  it('clamps AI count when humans change reduces available slots', () => {
    (screen as unknown as { humans: number }).humans = 4;
    (screen as unknown as { aiCount: number }).aiCount = 1;
    key('ArrowDown'); // focus humans
    key('ArrowLeft'); // 4 -> 3
    expect(state().humans).toBe(3);
    expect(state().aiCount).toBe(1);
  });

  it('requires at least 2 human players in multiplayer', () => {
    key('ArrowDown'); // focus humans
    (screen as unknown as { humans: number }).humans = 2;
    key('ArrowLeft');
    expect(state().humans).toBeGreaterThanOrEqual(2);
    // Human players is the ButtonGroup whose buttons are the digits 2..7.
    const humanGroup = uiNodes(screen).find((c) => {
      if (!(c instanceof ButtonGroup)) return false;
      const digits = c.children
        .map((b) => textsOf(b as Container).find((t) => /^\d$/.test(t)))
        .filter((t): t is string => t !== undefined);
      return digits.length === 6 && digits.includes('2') && digits.includes('7');
    });
    expect(humanGroup).toBeDefined();
    const digits = humanGroup!.children
      .map((b) => textsOf(b as Container).find((t) => /^\d$/.test(t)))
      .filter((t): t is string => t !== undefined)
      .sort();
    expect(digits).toEqual(['2', '3', '4', '5', '6', '7']);
  });

  it('creates a room on Enter', () => {
    const spy = vi.spyOn(gameController, 'hostGame').mockReturnValue('ABCDEF');
    key('Enter');
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ mode: state().mode, aiCount: state().aiCount, tribe: state().tribe }),
    );
  });

  it('goes back to the menu on Backspace', () => {
    key('Backspace');
    expect(state().view).toBe('menu');
  });

  it('prefills the name input from the saved player name', () => {
    // Defaults to "Player" when nothing is saved.
    expect((screen as unknown as { name: string }).name).toBe('Player');
  });

  it('places the back button as the last navigable button below create room', () => {
    const nodes = uiNodes(screen);
    const create = nodes.find((c) => hasDirectText(c, 'Create room')) as Container;
    const back = nodes.find((c) => hasDirectText(c, 'Back')) as Container;
    expect(create).toBeDefined();
    expect(back).toBeDefined();
    expect(back.position.y).toBeGreaterThan(create.position.y);
    expect(back.position.x).toBe(1280 / 2 - 48);
  });

  it('centers the create room button', () => {
    const create = uiNodes(screen).find((c) => hasDirectText(c, 'Create room')) as Container;
    expect(create).toBeDefined();
    expect(create.position.x).toBe(1280 / 2 - 120);
  });

  it('renders the tribe choice as circular options with icons', () => {
    const options = uiNodes(screen).filter((c) =>
      (c as Container).children.some((ch) => ch instanceof Sprite && (ch as { mask: unknown }).mask !== null),
    );
    expect(options.length).toBe(TRIBES.length);
  });

  it('spaces the tribe options like the Choose your tribe screen', () => {
    const options = uiNodes(screen).filter((c) =>
      (c as Container).children.some((ch) => ch instanceof Sprite && (ch as { mask: unknown }).mask !== null),
    );
    // SetupScreen uses TRIBE_GAP * 2 (88px step); the lobby must match.
    expectTribeGridTwoRows(options as unknown as Container[]);
  });

  it('centers the human player and AI opponent buttons', () => {
    const groups = uiNodes(screen).filter((c) => c instanceof ButtonGroup) as ButtonGroup[];
    const firstDigit = (g: ButtonGroup): string =>
      textsOf(g.buttons[0]!).find((t) => /^\d$/.test(t)) ?? '';
    const humanGroup = groups.find((g) => firstDigit(g) === '2')!;
    const aiGroup = groups.find((g) => firstDigit(g) === '0')!;
    expect(humanGroup).toBeDefined();
    expect(aiGroup).toBeDefined();
    expect(humanGroup.buttons.length).toBe(6);
    expect(aiGroup.buttons.length).toBe(6);
    const centered = (g: ButtonGroup): boolean => {
      return Math.abs(g.position.x + g.groupWidth / 2 - 640) < 0.5;
    };
    expect(centered(humanGroup)).toBe(true);
    expect(centered(aiGroup)).toBe(true);
    // The AI block sits below the human block (block gap rhythm).
    expect(aiGroup.position.y).toBeGreaterThan(humanGroup.position.y);
  });

  it('selects the create room button via arrow keys and creates the room with Enter', () => {
    const spy = vi.spyOn(gameController, 'hostGame').mockReturnValue('ABCDEF');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    expect(state().focus).toBe(4);
    const create = uiNodes(screen).find((c) => hasDirectText(c, 'Create room')) as Button;
    expect(create.selected).toBe(true);
    key('Enter');
    expect(spy).toHaveBeenCalled();
  });

  it('reaches the back button last via arrow keys and triggers it with Enter', () => {
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    expect(state().focus).toBe(5);
    key('Enter');
    expect(state().view).toBe('menu');
  });
});

describe('LobbyScreen menu keyboard navigation', () => {
  let screen: LobbyScreen;
  let host: ReturnType<typeof makeHost>;
  let keyHandler: ((e: KeyboardEventLike) => void) | null;

  beforeEach(() => {
    installCanvasDom();
    keyHandler = null;
    const win = (globalThis as {
      window: {
        addEventListener: (t: string, cb: unknown) => void;
        removeEventListener: (t: string, cb: unknown) => void
      }
    }).window;
    win.addEventListener = (t, cb) => {
      if (t === 'keydown') keyHandler = cb as (e: KeyboardEventLike) => void;
    };
    win.removeEventListener = () => {
    };

    host = makeHost();
    screen = new LobbyScreen();
    screen.mount(host);
  });

  afterEach(() => {
    screen.destroy();
    vi.restoreAllMocks();
  });

  const key = (k: string): void => keyHandler!({
    key: k, preventDefault: () => {
    }
  });

  it('moves the highlighted menu button with up/down and triggers it with Enter', () => {
    const s = screen as unknown as { menuIndex: number; view: string };
    expect(s.menuIndex).toBe(0);
    key('ArrowDown');
    expect(s.menuIndex).toBe(1);
    key('ArrowDown');
    expect(s.menuIndex).toBe(2);
    key('ArrowUp');
    expect(s.menuIndex).toBe(1);

    // Enter on "Join game" opens the join view.
    key('Enter');
    expect(s.view).toBe('join');
  });

  it('goes back to the start screen on Backspace', () => {
    useGameStore.setState({ screen: Screen.LOBBY });
    key('Backspace');
    expect(useGameStore.getState().screen).toBe(Screen.START);
  });

  it('places the menu back button as the last button below the others', () => {
    const back = uiNodes(screen).find((c) => hasDirectText(c, 'Back')) as Container;
    expect(back).toBeDefined();
    const cx = 1280 / 2;
    expect(back.position.x).toBe(cx - 120);
    expect(back.position.y).toBe(300);
  });
});

class FakeImage {
  src = '';
  onload: (() => void) | null = null;
  static instances: FakeImage[] = [];

  constructor() {
    FakeImage.instances.push(this);
  }
}

describe('LobbyScreen host tribe icons use tribe codes', () => {
  let screen: LobbyScreen;
  let host: ReturnType<typeof makeHost>;
  let keyHandler: ((e: KeyboardEventLike) => void) | null;
  const originalImage = globalThis.Image;

  beforeEach(() => {
    FakeImage.instances = [];
    (globalThis as { Image?: unknown }).Image = FakeImage;
    installCanvasDom();
    keyHandler = null;
    const win = (globalThis as {
      window: {
        addEventListener: (t: string, cb: unknown) => void;
        removeEventListener: (t: string, cb: unknown) => void
      }
    }).window;
    win.addEventListener = (t, cb) => {
      if (t === 'keydown') keyHandler = cb as (e: KeyboardEventLike) => void;
    };
    win.removeEventListener = () => {
    };

    host = makeHost();
    screen = new LobbyScreen();
    screen.mount(host);
    (screen as unknown as { view: string }).view = 'host';
    (screen as unknown as { render: () => void }).render();
  });

  afterEach(() => {
    screen.destroy();
    vi.restoreAllMocks();
    (globalThis as { Image?: unknown }).Image = originalImage;
  });

  it('loads tribe icons from the packed atlas, never the old per-tribe files', () => {
    const srcs = FakeImage.instances.map((i) => i.src);
    expect(srcs.some((s) => s.endsWith('-icon.png'))).toBe(false);
  });
});

describe('LobbyScreen client room tribe selection', () => {
  let screen: LobbyScreen;
  let host: ReturnType<typeof makeHost>;

  beforeEach(() => {
    installCanvasDom();
    host = makeHost();
    screen = new LobbyScreen();
    screen.mount(host);
  });

  afterEach(() => {
    screen.destroy();
    useGameStore.setState({ lobby: null, myPeerId: '' });
    vi.restoreAllMocks();
  });

  const setClientRoom = (): void => {
    useGameStore.setState({
      lobby: {
        role: LobbyRole.CLIENT,
        code: 'ABCDEF',
        mode: GameMode.CAPTURE,
        totalPlayers: 2,
        aiCount: 0,
        players: [
          { peerId: 'host', name: 'Host', tribeId: Tribe.Cats, isHost: true, ready: true },
          { peerId: 'guest-1', name: 'Guest', tribeId: Tribe.Warriors, isHost: false, ready: true },
        ],
      },
      myPeerId: 'guest-1',
    });
    (screen as unknown as { render: () => void }).render();
  };

  const optionFor = (tribeName: string): Container =>
    uiNodes(screen).find((c) => hasDirectText(c, tribeName)) as Container;

  const hasSelectedStroke = (opt: Container): boolean =>
    (opt.children.filter((c) => c instanceof Graphics) as Graphics[]).some(
      // The selection ring is the visible 4px stroke; plain circles have a thin white one.
      (g) => g.visible && ((g as unknown as {
        context?: { instructions?: { action: string; data?: { style?: { width?: number } } }[] }
      }).context?.instructions?.some((i) => i.action === 'stroke' && i.data?.style?.width === 4) ?? false),
    );

  it('highlights the client\'s own tribe and not the host\'s', () => {
    setClientRoom();
    const clientOpt = optionFor('Warriors');
    const hostOpt = optionFor('Cats');
    expect(clientOpt).toBeDefined();
    expect(hostOpt).toBeDefined();
    expect(hasSelectedStroke(clientOpt)).toBe(true);
    expect(hasSelectedStroke(hostOpt)).toBe(false);
  });

  it('keeps the client’s picked tribe visible in the row', () => {
    setClientRoom();
    expect(optionFor('Warriors')).toBeDefined();
  });

  const hasText = (text: string): boolean =>
    uiNodes(screen).some((c) => c instanceof BitmapText && String((c as BitmapText).text) === text);

  it('shows "Waiting for game start..." once the joining player is ready', () => {
    setClientRoom();
    expect(hasText('Waiting for game start...')).toBe(true);
    expect(hasText('Pick a tribe to become ready.')).toBe(false);
  });

  it('hides the waiting text and keeps tribe options interactive before ready', () => {
    setClientRoom();
    useGameStore.setState({
      lobby: {
        role: LobbyRole.CLIENT,
        code: 'ABCDEF',
        mode: GameMode.CAPTURE,
        totalPlayers: 2,
        aiCount: 0,
        players: [
          { peerId: 'host', name: 'Host', tribeId: Tribe.Cats, isHost: true, ready: true },
          { peerId: 'guest-1', name: 'Guest', tribeId: Tribe.Warriors, isHost: false, ready: false },
        ],
      },
      myPeerId: 'guest-1',
    });
    (screen as unknown as { render: () => void }).render();
    expect(hasText('Waiting for game start...')).toBe(false);
    const opt = optionFor('Warriors');
    expect((opt as { eventMode: string }).eventMode).not.toBe('none');
    expect((opt as { alpha: number }).alpha).toBe(1);
  });

  it('locks the joining player’s tribe options after they are ready', () => {
    setClientRoom();
    const opt = optionFor('Warriors');
    expect((opt as { eventMode: string }).eventMode).toBe('none');
    expect((opt as { alpha: number }).alpha).toBeLessThan(1);
  });

  it('lays out all tribe circles like the single-player picker', () => {
    setClientRoom();
    const options = uiNodes(screen).filter((c) =>
      (c as Container).children.some((ch) => ch instanceof Sprite && (ch as { mask: unknown }).mask !== null),
    );
    expect(options.length).toBe(TRIBES.length);
    expectTribeGridTwoRows(options as unknown as Container[]);
  });

  it('dims a tribe already taken by the host so it cannot be picked', () => {
    setClientRoom();
    useGameStore.setState({
      lobby: {
        role: LobbyRole.CLIENT,
        code: 'ABCDEF',
        mode: GameMode.CAPTURE,
        totalPlayers: 2,
        aiCount: 0,
        players: [
          { peerId: 'host', name: 'Host', tribeId: Tribe.Cats, isHost: true, ready: true },
          { peerId: 'guest-1', name: 'Guest', tribeId: Tribe.Warriors, isHost: false, ready: false },
        ],
      },
      myPeerId: 'guest-1',
    });
    (screen as unknown as { render: () => void }).render();
    const hostOpt = optionFor('Cats');
    expect((hostOpt as { eventMode: string }).eventMode).toBe('none');
    expect((hostOpt as { alpha: number }).alpha).toBeLessThan(1);
    expect(hasSelectedStroke(hostOpt)).toBe(false);
    const guestOpt = optionFor('Warriors');
    expect((guestOpt as { eventMode: string }).eventMode).not.toBe('none');
    expect((guestOpt as { alpha: number }).alpha).toBe(1);
    expect(hasSelectedStroke(guestOpt)).toBe(true);
  });
});
