import { Container, Graphics } from 'pixi.js';
import { FontSize } from '@enums';
import type { MapTile } from '../../game/map/map-gen';
import { THEME } from '../../gfx/theme';
import { makeFlow } from './flow';
import { makeRichLabel } from './rich-label';

const HEIGHT = 34;
const PAD_X = 10;
const GAP = 6;
const RADIUS = 6;

export interface VillageChoice {
  village: MapTile;
  /** Rich text: the name and the stock that matters for this deal. */
  label: string;
  disabled: boolean;
}

/** One tappable chip per village, the chosen one filled. */
export function makeVillageChips(choices: VillageChoice[], chosen: MapTile | undefined, width: number, onSelect: (v: MapTile) => void): Container {
  const chips = choices.map(({ village, label, disabled }) => {
    const chip = new Container();
    const text = makeRichLabel(label, { fontSize: FontSize.SMALL, fill: THEME.white, width: width - PAD_X * 2 });
    const h = Math.max(HEIGHT, text.height + GAP * 2);
    const selected = village === chosen;
    const bg = new Graphics().roundRect(0, 0, text.width + PAD_X * 2, h, RADIUS).fill(selected ? THEME.accent : { color: THEME.white, alpha: 0.12 });
    text.position.set(PAD_X, (h - text.height) / 2 - text.getLocalBounds().minY);
    chip.addChild(bg, text);
    if (disabled) chip.alpha = 0.4;
    else if (!selected) {
      chip.eventMode = 'static';
      chip.cursor = 'pointer';
      chip.on('pointertap', () => onSelect(village));
    }
    return chip;
  });
  return makeFlow(chips, width, GAP);
}
