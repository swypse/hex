interface Seat {
  name: string;
  token?: string;
  online: boolean;
  playerIndex: number | null;
}

/** The running-game seat a joining player may take: their own by token (the old
 *  connection can still look online after a reload), else an offline one by name. */
export function findRejoinSeat<T extends Seat>(seats: readonly T[], name: string, token?: string): T | undefined {
  const taken = seats.filter((s) => s.playerIndex !== null);
  const own = token ? taken.filter((s) => s.token === token) : [];
  return own.find((s) => !s.online) ?? own[0] ?? taken.find((s) => !s.online && s.name === name);
}
