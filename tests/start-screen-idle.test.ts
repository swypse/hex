import { describe, expect, it, vi } from 'vitest';
import { Screen } from '@enums';
import { startScreenIdle } from '../src/controller/start-screen-idle';
import { useGameStore } from '../src/store/game-store';

describe('startScreenIdle', () => {
  it('holds the background work while the player is away from the start screen', async () => {
    useGameStore.setState({ screen: Screen.GAME });
    const done = vi.fn();
    const waiting = startScreenIdle(async () => {}).then(done);
    await new Promise((resolve) => setTimeout(resolve));
    expect(done).not.toHaveBeenCalled();
    useGameStore.setState({ screen: Screen.START });
    await waiting;
    expect(done).toHaveBeenCalled();
  });
});
