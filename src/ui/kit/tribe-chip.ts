import { type Application, Container, Graphics } from 'pixi.js';
import { makeAchievementIcon } from '../../gfx/achievement-icons';
import { makeIcon } from './icon';
import { makeSmoothCircle } from './smooth-circle';
import { THEME } from '../../gfx/theme';

export interface IconChipOpts {
  bgColor?: number;
  border?: { width: number; color: number; alignment?: number };
  /** When given, the circle and its border are baked smooth instead of drawn live. */
  app?: Application;
}

/** A round chip clipping an arbitrary icon container inside it. */
function makeCircleChip(child: Container, size: number, opts: IconChipOpts = {}): Container {
  const chip = new Container();
  const radius = size / 2;
  const bgColor = opts.bgColor ?? THEME.white;
  const border = opts.border ?? { width: 1, color: bgColor, alignment: 1 };
  const bg = makeSmoothCircle(opts.app, { radius, fill: bgColor, stroke: border.color, strokeWidth: border.width, alignment: border.alignment });
  const clip = new Graphics();
  clip.circle(0, 0, radius).fill(THEME.white);
  const icon = child;
  icon.mask = clip;
  chip.addChild(bg, clip, icon);
  return chip;
}

/** A round chip with the given icon texture clipped inside it. */
export function makeIconChip(iconFile: string, size: number, opts: IconChipOpts = {}): Container {
  return makeCircleChip(makeIcon(iconFile, size), size, opts);
}

/** A round chip with the given achievement atlas icon clipped inside it. */
export function makeAchievementChip(key: string, size: number, opts: IconChipOpts = {}): Container {
  return makeCircleChip(makeAchievementIcon(key, size), size, opts);
}
