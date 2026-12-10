import { describe, expect, it } from 'vitest';
import { BitmapText } from 'pixi.js';
import { makeLabel } from '../src/gfx/label';

describe('makeLabel', () => {
  it('returns a BitmapText', () => {
    expect(makeLabel('x')).toBeInstanceOf(BitmapText);
  });
  it('defaults to Roboto Regular', () => {
    expect(makeLabel('x').style.fontFamily).toBe('Roboto Regular');
  });
  it('applies fill', () => {
    expect(makeLabel('x', { fill: 0xff0000 }).style.fill).toBe(0xff0000);
  });
  it('applies word wrap width', () => {
    const label = makeLabel('long text', { wordWrap: true, wordWrapWidth: 50 });
    expect(label.style.wordWrap).toBe(true);
    expect(label.style.wordWrapWidth).toBe(50);
  });
});
