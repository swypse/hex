import { type Application, Container, Graphics } from 'pixi.js';
import { makeLabel } from '../../gfx/label';
import { makeSkillIcon, SKILL_ICON_FILES } from '../../gfx/skill-icons';
import { THEME } from '../../gfx/theme';
import { FontSize, SkillId } from '@enums';
import { type CircleStyle, makeSmoothCircle } from './smooth-circle';

const PRICE_FONT_SIZE = FontSize.VERY_SMALL;

interface SkillMedallionOpts {
  skill: SkillId;
  opened: boolean;
  /** Text in the top-right badge: the money price, or a checkmark when opened.
   *  Opened medallions omit the badge circle entirely (the orange stroke
   *  already marks them as researched). Omit it to draw no badge at all. */
  priceText?: string;
  /** Whether the skill can be opened now: a green price badge, else grey price text. Default true. */
  reachable?: boolean;
  /** Full circle diameter in px (default 40). */
  size?: number;
  /** When given, the circle is baked once into a supersampled, mipmapped texture
   *  so it stays smooth at any zoom (live vector strokes shimmer when scaled down). */
  app?: Application;
  /** Glyph bake multiplier for the price text (see `makeLabel`). */
  textBake?: number;
}

/** Stroke width of a medallion of the given diameter. */
export function medallionStrokeWidth(size: number): number {
  return Math.max(2, Math.round(size / 12));
}

function circleStyle(opened: boolean, reachable: boolean, size: number): CircleStyle {
  const { openedSkillBg, openedSkillStroke, closedSkillBg, closedSkillStroke, unreachableSkill } = THEME.skillTree;
  return {
    radius: size / 2,
    fill: opened ? openedSkillBg : reachable ? closedSkillBg : unreachableSkill,
    stroke: opened ? openedSkillStroke : reachable ? closedSkillStroke : unreachableSkill,
    strokeWidth: medallionStrokeWidth(size),
    alignment: 0,
  };
}

/** A skill node medallion: a coloured circle (grey unopened / blue opened)
 * with the skill texture inside and a white-text orange price circle pinned to
 * its top-right edge. The returned container is centred on (0,0). */
export function makeSkillMedallion(opts: SkillMedallionOpts): Container {
  const size = opts.size ?? 40;
  const R = size / 2;
  const el = new Container();

  const reachable = opts.reachable ?? true;
  el.addChild(makeSmoothCircle(opts.app, circleStyle(opts.opened, reachable, size)));

  const iconKey = SKILL_ICON_FILES[opts.skill];
  if (iconKey) {
    const icon = makeSkillIcon(iconKey, Math.round(size * 0.72));
    icon.position.set(0, 0);
    el.addChild(icon);
  }

  const badgeX = Math.round(R * 0.78);
  const badgeY = -Math.round(R * 0.78);
  const badgeR = Math.max(6, Math.round(size * 0.21));
  if (!opts.opened && opts.priceText !== undefined) {
    const label = makeLabel(opts.priceText, {
      fontSize: PRICE_FONT_SIZE,
      fill: reachable ? THEME.white : THEME.skillTree.unreachablePriceText,
      bake: opts.textBake,
    });
    label.anchor.set(0.5, 0.5);
    label.position.set(badgeX, badgeY);

    // Grow the badge when the text (e.g. a 3-digit price) would not fit.
    const r = Math.max(badgeR, Math.ceil(Math.max(label.width, label.height) / 2) + 2);
    const badge = new Graphics();
    badge.circle(badgeX, badgeY, r).fill(THEME.skillTree.priceBg);
    el.addChild(badge, label);
  }

  return el;
}
