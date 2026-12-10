import { afterEach, describe, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import { showLoadingThen } from '../src/ui/show-loading-then';
import type { UIHost } from '../src/ui/host';

describe('showLoadingThen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('covers the screen for two frames before running the action once', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
    const overlayLayer = new Container();
    const host = { app: { screen: { width: 800, height: 600 } }, overlayLayer } as unknown as UIHost;
    const action = vi.fn();
    showLoadingThen(host, action);
    showLoadingThen(host, action); // a second tap while pending
    expect(overlayLayer.children).toHaveLength(1);
    frames.shift()!();
    expect(action).not.toHaveBeenCalled();
    frames.shift()!();
    expect(action).toHaveBeenCalledTimes(1);
    expect(overlayLayer.children).toHaveLength(0);
  });
});
