import { START_RESOURCES } from '@/game/economy/resources';
import type { Player } from '@/game/players';
import { Tribe } from '@/game/tribes';
import { THEME } from '@/gfx/theme';
import { useGameStore } from '@/store/game-store';
import { type UIHost } from '@/ui/host';
import { HudDomination } from '@/ui/hud/hud-domination';
import { SCORE_TEXT_Y } from '@/ui/hud/layout';
import { FontSize, GameMode, Screen } from '@enums';
import { BitmapText, Container } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const makePlayer = (index: number, tribe: Tribe, knownTribes: Tribe[]): Player => ({
  index, tribe, isHuman: index === 0, name: `P${index}`, resources: { ...START_RESOURCES }, score: 0, kills: 0, skills: [], isActive: true, knownTribes,
});

describe('HudDomination', () => {
  let root: Container;
  let hud: HudDomination;

  beforeEach(() => {
    (globalThis as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D = class {};
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        getContext: () => ({
          measureText: (s: string) => ({
            width: s.length * 8, actualBoundingBoxLeft: 0, actualBoundingBoxRight: s.length * 8, actualBoundingBoxAscent: 12, actualBoundingBoxDescent: 3,
          }),
        }),
        width: 0, height: 0,
      }),
    };
    useGameStore.setState({
      screen: Screen.GAME, mode: GameMode.CAPTURE, localPlayerIndex: 0, currentPlayerIndex: 0, gameOver: false, domination: null,
      players: [makePlayer(0, Tribe.Villagers, [Tribe.Villagers, Tribe.Cats]), makePlayer(1, Tribe.Cats, []), makePlayer(2, Tribe.Aqua, [])],
    });
    root = new Container();
    hud = new HudDomination();
    hud.mount({ app: { screen: { width: 1280, height: 800 } } } as unknown as UIHost, root);
  });

  afterEach(() => {
    hud.destroy();
    useGameStore.setState({ domination: null, gameOver: false, players: [] });
  });

  const el = (): Container => root.children[0] as Container;
  const label = (): BitmapText => el().children.find((c) => c instanceof BitmapText) as BitmapText;

  it('shows only while a domination runs', () => {
    expect(el().visible).toBe(false);
    useGameStore.setState({ domination: { playerIndex: 0, rounds: 1 } });
    expect(el().visible).toBe(true);
    useGameStore.setState({ gameOver: true });
    expect(el().visible).toBe(false);
    useGameStore.setState({ gameOver: false, domination: null });
    expect(el().visible).toBe(false);
  });

  it('counts down, naming who dominates, green for the player and orange for a rival', () => {
    useGameStore.setState({ domination: { playerIndex: 0, rounds: 2 } });
    expect(label().text).toBe('You dominate the map!\nTurns to victory: 3');
    expect(label().style.fill).toBe(THEME.status.goodText);
    useGameStore.setState({ domination: { playerIndex: 1, rounds: 4 } });
    expect(label().text).toBe('Cats: map domination!\nTurns to victory: 1');
    expect(label().style.fill).toBe(THEME.status.warningText);
    useGameStore.setState({ domination: { playerIndex: 2, rounds: 4 } });
    expect(label().text).toContain('Unknown tribe');
  });

  it('stays visible on another player\'s turn', () => {
    useGameStore.setState({ domination: { playerIndex: 0, rounds: 1 }, currentPlayerIndex: 1 });
    expect(el().visible).toBe(true);
  });

  it('sits centred below the points', () => {
    useGameStore.setState({ domination: { playerIndex: 0, rounds: 1 } });
    expect(el().x).toBe(640);
    expect(el().y).toBeGreaterThanOrEqual(SCORE_TEXT_Y + FontSize.BIG / 2);
  });
});
