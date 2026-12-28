import { afterEach, expect, it, vi } from 'vitest';
import { openBrowserSocket } from '../src/net/browser-socket';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('closes the socket when the page is left, and stops listening once closed', () => {
  const page = new EventTarget();
  const close = vi.fn();
  class FakeSocket extends EventTarget {
    close = close;
  }
  vi.stubGlobal('window', page);
  vi.stubGlobal('WebSocket', FakeSocket);
  const ws = openBrowserSocket('ws://relay/ws') as unknown as EventTarget;
  page.dispatchEvent(new Event('pagehide'));
  expect(close).toHaveBeenCalledOnce();
  ws.dispatchEvent(new Event('close'));
  page.dispatchEvent(new Event('pagehide'));
  expect(close).toHaveBeenCalledOnce();
});
