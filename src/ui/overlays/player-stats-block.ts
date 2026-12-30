import { t } from '../../i18n';
import { Container, Graphics } from 'pixi.js';
import { tribeById } from '../../game/tribes';
import { UNKNOWN_TRIBE_COLOR } from '../../game/discovery';
import { gameOverRows, totalScore } from '../../game/score';
import { achievementNameKey, achievementTotalScore, unlockedAchievements } from '../../game/achievements';
import type { GameMap } from '../../game/map/map-gen';
import type { Player } from '../../game/players';
import { makeIconChip } from '../kit/tribe-chip';
import { makeLabel } from '../../gfx/label';
import { FontSize, GameFont } from '@enums';
import { THEME } from '../../gfx/theme';

const CHIP_SIZE = 32;
const HEADER_LINE = 40;
/** Space between the tribe header and the details under it. */
const HEADER_GAP = 12;
/** Space under the details list, before the next block's divider. */
const LIST_GAP = 12;
const ROW_LINE = 18;
const ROW_GAP = 6;
const BLOCK_GAP = 14;

export interface PlayerBlockOptions {
  player: Player;
  map: GameMap;
  /** Tribes the local player knows; others show as "Unknown tribe". */
  known: Set<number>;
  /** Extra quick-capture score shown as its own row (game over only). */
  fastBonus?: number;
  /** Draws the name in grey (eliminated players in the live stats popup). */
  dimmed?: boolean;
}

/** Draws one player's stats block (header with tribe chip, name and
 *  score; score breakdown rows; achievements) into `content` starting at `y`,
 *  with a divider above it unless it is the first block. Returns the y below. */
export function drawPlayerStatsBlock(content: Container, cw: number, y: number, first: boolean, o: PlayerBlockOptions): number {
  const { player: p, map } = o;
  const pTribe = tribeById(p.tribe);
  const knownTribe = pTribe !== undefined && o.known.has(p.tribe);
  const tribeName = knownTribe ? pTribe!.name : t('ui.unknownTribe');

  if (!first) {
    const sep = new Graphics();
    sep.rect(0, y, cw, 1).fill({ color: THEME.white, alpha: 0.12 });
    content.addChild(sep);
    y += BLOCK_GAP;
  }
  const headerCentre = y + HEADER_LINE / 2;

  if (knownTribe) {
    const chip = makeIconChip(`${pTribe!.code}-icon.png`, CHIP_SIZE, { bgColor: THEME.white });
    chip.position.set(CHIP_SIZE / 2, headerCentre);
    content.addChild(chip);
  } else {
    const unknown = new Container();
    const bg = new Graphics();
    bg.circle(0, 0, CHIP_SIZE / 2).fill(UNKNOWN_TRIBE_COLOR);
    const q = makeLabel('?', { fontSize: FontSize.BIG, fill: THEME.white });
    q.anchor.set(0.5, 0.5);
    unknown.addChild(bg, q);
    unknown.position.set(CHIP_SIZE / 2, headerCentre);
    content.addChild(unknown);
  }

  const name = makeLabel(tribeName, { font: GameFont.SEMIBOLD, fontSize: FontSize.SMALL, fill: o.dimmed ? THEME.textDim : THEME.white });
  name.anchor.set(0, 0.5);
  name.position.set(CHIP_SIZE + 8, headerCentre);
  content.addChild(name);

  const score = totalScore(map, p);
  const scoreLabel = makeLabel(t('stats.pts', { score }), { font: GameFont.SEMIBOLD, fontSize: FontSize.BIG, fill: THEME.brand });
  scoreLabel.anchor.set(1, 0.5);
  scoreLabel.position.set(cw, headerCentre);
  content.addChild(scoreLabel);

  y += HEADER_LINE + HEADER_GAP;

  const points = (value: number): string => t('stats.pts', { score: value });

  const rows = gameOverRows(map, p, o.fastBonus ?? 0).filter((row) => row.count !== 0 || row.score !== 0);
  for (const row of rows) {
    const centre = y + ROW_LINE / 2;
    const title = makeLabel(row.label, { fontSize: FontSize.VERY_SMALL, fill: THEME.white });
    title.anchor.set(0, 0.5);
    title.position.set(0, centre);
    content.addChild(title);
    const valueText =
      row.count === 0 ? points(row.score) : row.score > 0 ? `${row.count} · ${points(row.score)}` : String(row.count);
    const value = makeLabel(valueText, { fontSize: FontSize.VERY_SMALL, fill: THEME.brand });
    value.anchor.set(1, 0.5);
    value.position.set(cw, centre);
    content.addChild(value);
    y += ROW_LINE + ROW_GAP;
  }

  const achievementIds = unlockedAchievements(p);
  if (achievementIds.length > 0) {
    const achTitle = makeLabel(t('stats.detailAchievements'), { fontSize: FontSize.VERY_SMALL, fill: THEME.white });
    achTitle.anchor.set(0, 0);
    achTitle.position.set(0, y);
    content.addChild(achTitle);
    const achPts = makeLabel(points(achievementTotalScore(p)), { fontSize: FontSize.VERY_SMALL, fill: THEME.brand });
    achPts.anchor.set(1, 0);
    achPts.position.set(cw, y);
    content.addChild(achPts);
    y += ROW_LINE + ROW_GAP;
    for (const id of achievementIds) {
      const line = makeLabel(t(achievementNameKey(id)), { fontSize: FontSize.VERY_SMALL, fill: THEME.white });
      line.anchor.set(1, 0);
      line.position.set(cw, y);
      content.addChild(line);
      y += ROW_LINE + ROW_GAP;
    }
  }
  return y + LIST_GAP;
}
