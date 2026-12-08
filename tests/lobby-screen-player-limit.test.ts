import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Text } from 'pixi.js';
import { LobbyScreen } from '../src/ui/screens/lobby-screen';
import { useGameStore } from '../src/store/game-store';
import { type UIHost } from '../src/ui/host';
import { gameController } from '../src/controller/game-controller';
import { Screen } from '@enums';

function fakeCanvasContext() {
  return {
    measureText: (s: string) => ({
      width: s.length * 8,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: s.length * 8,
      actualBoundingBoxAscent: 12,
      actualBoundingBoxDescent: 3,
    }),
  };
}

function makeHost(width = 1280, height = 800): UIHost {
  return {
    app: { screen: { width, height }, stage: new Container() },
    screenLayer: new Container(),
    overlayLayer: new Container(),
  } as unknown as UIHost;
}

describe('LobbyScreen player limit', () => {
  let screen: LobbyScreen;
  let host: ReturnType<typeof makeHost>;
  const originalAdd = window.addEventListener;
  const originalRemove = window.removeEventListener;
  const handlers: Record<string, Array<(e?: unknown) => void>> = {};

  beforeEach(() => {
    Object.defineProperty(Text.prototype, 'width', { configurable: true, get: () => 60 });
    Object.defineProperty(Text.prototype, 'height', { configurable: true, get: () => 14 });
    (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {};
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ getContext: () => fakeCanvasContext(), width: 0, height: 0 }),
      activeElement: null,
    };
    (globalThis as { HTMLInputElement?: unknown }).HTMLInputElement = class {};
    for (const k of Object.keys(handlers)) delete handlers[k];
    window.addEventListener = ((t: string, cb: (e?: unknown) => void) => {
      (handlers[t] ??= []).push(cb);
    }) as typeof window.addEventListener;
    window.removeEventListener = (() => {}) as typeof window.removeEventListener;
    host = makeHost();
    screen = new LobbyScreen();
    screen.mount(host);
    useGameStore.setState({ screen: Screen.LOBBY, lobby: null });
  });

  afterEach(() => {
    screen.destroy();
    window.addEventListener = originalAdd;
    window.removeEventListener = originalRemove;
    vi.restoreAllMocks();
  });

  const press = (key: string, times = 1): void => {
    for (let i = 0; i < times; i++) for (const cb of handlers['keydown'] ?? []) cb({ key, preventDefault: () => {} });
  };

  it('keeps the room within 7 players when humans are raised after AI', () => {
    const hostGame = vi.spyOn(gameController, 'hostGame').mockImplementation(() => undefined as never);
    (screen as unknown as { name: string }).name = 'Host';
    press('Enter'); // menu: Host game
    press('ArrowDown', 2); // AI opponents row
    press('ArrowRight', 4); // 1 -> 5 AI
    press('ArrowUp'); // humans row
    press('ArrowRight', 5); // 2 -> 7 humans
    press('Enter'); // create room
    expect(hostGame).toHaveBeenCalledWith(expect.objectContaining({ totalPlayers: 7, aiCount: 0 }));
  });
});
