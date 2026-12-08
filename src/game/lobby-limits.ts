/** Most players (humans + AI) in a multiplayer room: one per tribe. */
export const MAX_LOBBY_PLAYERS = 7;

export function maxAiFor(humans: number): number {
  return MAX_LOBBY_PLAYERS - humans;
}

export function clampAiCount(aiCount: number, humans: number): number {
  return Math.min(aiCount, maxAiFor(humans));
}
