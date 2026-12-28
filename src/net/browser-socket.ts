import type { WebSocketLike } from './relay-session';

/** Opens a WebSocket that closes when the page is left. Chrome can keep a left
 *  page (and its socket) alive for the Back button, so the player would still
 *  look online. If the page is restored, the close event makes the session reconnect. */
export function openBrowserSocket(url: string): WebSocketLike {
  const ws = new WebSocket(url);
  const close = (): void => ws.close();
  window.addEventListener('pagehide', close);
  ws.addEventListener('close', () => window.removeEventListener('pagehide', close));
  return ws as unknown as WebSocketLike;
}
