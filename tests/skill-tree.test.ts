import { beforeEach, describe, expect, it, afterEach, vi } from 'vitest';
import { Container, Text } from 'pixi.js';
import { SkillTree, skillLayout } from '../src/ui/overlays/skill-tree';
import { useGameStore } from '../src/store/game-store';
import { TRIBES } from '../src/game/tribes';
import { START_RESOURCES } from '../src/game/economy/resources';
import { type UIHost } from '../src/ui/host';
import { Screen, SkillId } from '@enums';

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

describe('SkillTree zoom and pan', () => {
  let host: UIHost;
  let root: Container;
  let tree: SkillTree;
  let winListeners: Record<string, Array<(e: unknown) => void>>;

  beforeEach(() => {
    Object.defineProperty(Text.prototype, 'width', { configurable: true, get: () => 60 });
    Object.defineProperty(Text.prototype, 'height', { configurable: true, get: () => 14 });
    (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {};
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ getContext: () => fakeCanvasContext(), width: 0, height: 0 }),
    };
    winListeners = {};
    const win = (globalThis as { window: { addEventListener: (t: string, cb: (e: unknown) => void) => void; removeEventListener: (t: string, cb: (e: unknown) => void) => void } }).window;
    win.addEventListener = (t, cb) => { (winListeners[t] ??= []).push(cb); };
    win.removeEventListener = (t, cb) => { winListeners[t] = (winListeners[t] ?? []).filter((f) => f !== cb); };
    useGameStore.setState({
      screen: Screen.GAME,
      localPlayerIndex: 0,
      players: [{
        index: 0, tribe: TRIBES[0]!.id, isHuman: true, name: 'p',
        resources: { ...START_RESOURCES }, score: 0, kills: 0, skills: [], isActive: true,
      }],
    });
    host = makeHost();
    root = new Container();
    tree = new SkillTree();
    tree.mount(host, root);
  });

  afterEach(() => {
    tree.destroy();
  });

  it('opens at 1.3x zoom, centered on the tree', () => {
    const ring = (tree as unknown as { ring: Container }).ring!;
    // 1280x800 screen: fitScale = min(1280/900, 800/760, 1) = 1, so 1.3x zoom
    // scales the ring accordingly.
    expect(ring.scale.x).toBeCloseTo(1.3, 5);
    expect(ring.scale.y).toBeCloseTo(1.3, 5);
    // CX = 400, CY = 340, scale = fitScale * zoom = 1.3: the tree centre must
    // land in the middle of the screen.
    expect(ring.position.x + 400 * ring.scale.x).toBeCloseTo(640, 5);
    expect(ring.position.y + 340 * ring.scale.y).toBeCloseTo(400, 5);
  });

  it('zooms in around the cursor on wheel up', () => {
    const ring = (tree as unknown as { ring: Container }).ring!;
    const before = ring.scale.x;
    const wheel = winListeners['wheel']![0]!;
    wheel({ deltaY: -100, clientX: 400, clientY: 300, preventDefault: () => {} } as never);
    expect(ring.scale.x).toBeGreaterThan(before);
  });

  it('pans the ring when dragged', () => {
    const ring = (tree as unknown as { ring: Container }).ring!;
    const before = { x: ring.position.x, y: ring.position.y };
    const down = winListeners['pointerdown']![0]!;
    down({ pointerId: 7, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 } as never);
    const move = winListeners['pointermove']![winListeners['pointermove']!.length - 1]!;
    move({ pointerId: 7, clientX: 160, clientY: 130 });
    expect(ring.position.x).toBeCloseTo(before.x + 60, 5);
    expect(ring.position.y).toBeCloseTo(before.y + 30, 5);
    const up = winListeners['pointerup']![0]!;
    up({ pointerId: 7, clientX: 160, clientY: 130 });
  });

  it('opens with longer lines and springs back, medallions on the line ends', () => {
    tree.destroy();
    let tick: (t: { deltaMS: number }) => void = () => {};
    (host.app as unknown as { ticker: unknown }).ticker = { add: (f: typeof tick) => { tick = f; }, remove: () => {} };
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    tree = new SkillTree();
    tree.mount(host, root);
    const view = tree as unknown as { lines: Container; nodes: Map<SkillId, Container> };
    const pos = skillLayout()[SkillId.BRIDGES];
    const at = (ms: number): number => {
      clock.mockReturnValue(1000 + ms);
      tick({ deltaMS: 16 });
      const k = view.lines.scale.x;
      expect(view.nodes.get(SkillId.BRIDGES)!.y).toBeCloseTo((pos.y - 340) * (k - 1), 5);
      return k;
    };
    expect(at(0)).toBeCloseTo(1.25, 5);
    expect(at(130)).toBeLessThan(1);
    expect(at(1000)).toBe(1);
    clock.mockRestore();
  });
});
