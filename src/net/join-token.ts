/** A secret a client sends when joining, so only it can take its seat back while the seat is in use. */
export function newJoinToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}
