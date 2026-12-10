/** Runs `fn` with console warnings that contain `subset` dropped. */
export function suppressPixiWarnings(fn: () => void, subset: string): void {
  const original = console.warn;
  console.warn = (...args: unknown[]): void => {
    if (args.some((a) => typeof a === 'string' && a.includes(subset))) return;
    original(...args);
  };
  try {
    fn();
  } finally {
    console.warn = original;
  }
}

/** For destroying textures that have been drawn: Pixi's WebGPU batcher keeps its cached bind
 *  groups for good, so it warns that the source and sampler are still bound. Nothing draws
 *  those groups again. */
export function destroyingDrawn(destroy: () => void): void {
  suppressPixiWarnings(destroy, 'was destroyed while still bound to a shader');
}
