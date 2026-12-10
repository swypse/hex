import type { TextureSource } from 'pixi.js';
import { forEachIdle } from '../util/time-slice';

const queued = new Set<TextureSource>();

/** Marks an image the game is sure to draw, to be sent to the GPU ahead of time: otherwise
 *  the first frame that shows it uploads every such image at once. */
export function queueGpuUpload(source: TextureSource): void {
  // Pixi frees textures left undrawn for a minute, which the start screen easily takes.
  source.autoGarbageCollect = false;
  queued.add(source);
}

/** Uploads what is queued, one image per idle period. */
export function uploadQueued(upload: (source: TextureSource) => void, idle?: () => Promise<void>): Promise<void> {
  const sources = [...queued];
  queued.clear();
  return forEachIdle(sources, upload, idle);
}
