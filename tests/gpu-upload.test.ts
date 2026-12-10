import { describe, expect, it } from 'vitest';
import type { TextureSource } from 'pixi.js';
import { queueGpuUpload, uploadQueued } from '../src/gfx/gpu-upload';

describe('gpu upload queue', () => {
  it('uploads each queued source once, one per idle period, and keeps it on the GPU', async () => {
    const sources = [{ autoGarbageCollect: true }, { autoGarbageCollect: true }] as TextureSource[];
    for (const source of [...sources, ...sources]) queueGpuUpload(source);
    const uploaded: TextureSource[] = [];
    let idles = 0;
    const idle = async (): Promise<void> => void idles++;
    await uploadQueued((source) => uploaded.push(source), idle);
    await uploadQueued((source) => uploaded.push(source), idle);
    expect(uploaded).toEqual(sources);
    expect(idles).toBe(2);
    expect(sources.every((source) => !source.autoGarbageCollect)).toBe(true);
  });
});
