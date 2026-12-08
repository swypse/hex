import { describe, it, expect } from 'vitest';
import { clampAiCount, MAX_LOBBY_PLAYERS, maxAiFor } from '../src/game/lobby-limits';

describe('lobby player limit', () => {
  it('allows 7 players in total', () => {
    expect(MAX_LOBBY_PLAYERS).toBe(7);
    expect(maxAiFor(2)).toBe(5);
    expect(maxAiFor(7)).toBe(0);
  });

  it('lowers the AI count when more humans are picked', () => {
    expect(clampAiCount(5, 7)).toBe(0);
    expect(clampAiCount(5, 4)).toBe(3);
    expect(clampAiCount(1, 3)).toBe(1);
  });
});
