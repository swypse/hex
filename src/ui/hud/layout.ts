import { THEME } from '../../gfx/theme';
export const TOOLBAR_HEIGHT = 64;
export const TURN_BAR_HEIGHT = 18;
/** Skills/achievements action buttons. */
export const SKILLS_BUTTON_SIZE = 40;
export const TURN_BAR_GAP = 6;
export const ACTION_TOOLBAR_MAX_WIDTH = 600;

/** Gap between the screen top and the top-center resources panel. */
export const RESOURCE_PANEL_TOP_MARGIN = 6;

/** Score chip (top-right) layout constants, shared with HudScore. */
export const SCORE_PAD = 8;
export const SCORE_TOP_OFFSET = 6;
export const SCORE_CHIP_RADIUS = 24;
/** Vertical centre of the score text (and the season label), below the resource panel row. */
export const SCORE_TEXT_Y = 48 + RESOURCE_PANEL_TOP_MARGIN;
/** Gap between the chip bottom and the achievements button below it. */
export const SCORE_ACHIEVEMENTS_CHIP_GAP = 2;
/** Gap between the stacked achievements and trade buttons. */
const SCORE_BUTTON_GAP = 6;
/** Gap between the trade button bottom and the first buff icon. */
const SCORE_BUFF_BUTTON_GAP = 6;
/** Size of each temple-buff icon under the score chip. */
const SCORE_BUFF_ICON = 16;
/** Skills/achievements button translucent black fill. */
export const SCORE_ACTION_BG = { color: THEME.black, alpha: 0.2 };
export const SCORE_ACTION_BG_ACTIVE = { color: THEME.black, alpha: 0.4 };

/** Wide screens get a centered, capped-width bottom bar and a full-height map. */
export function isWideScreen(width: number): boolean {
  return width > ACTION_TOOLBAR_MAX_WIDTH;
}

/** Top-left of the Achievements button, directly below the player's chip
 *  (centred on the chip's x). Buff icons stack under the button in HudScore. */
export function scoreButtonsPosition(
  screenWidth: number,
  screenHeight: number,
): {
  achievements: { x: number; y: number };
  trade: { x: number; y: number };
  help: { x: number; y: number };
  players: { x: number; y: number };
} {
  const chipX = screenWidth - SCORE_PAD - SCORE_CHIP_RADIUS;
  const chipY = SCORE_PAD + SCORE_TOP_OFFSET + SCORE_CHIP_RADIUS;
  const chipBottom = chipY + SCORE_CHIP_RADIUS;
  const x = chipX - SKILLS_BUTTON_SIZE / 2;
  return {
    achievements: { x, y: chipBottom + SCORE_ACHIEVEMENTS_CHIP_GAP },
    trade: { x, y: chipBottom + SCORE_ACHIEVEMENTS_CHIP_GAP + SKILLS_BUTTON_SIZE + SCORE_BUTTON_GAP },
    help: { x, y: chipBottom + SCORE_ACHIEVEMENTS_CHIP_GAP + (SKILLS_BUTTON_SIZE + SCORE_BUTTON_GAP) * 2 },
    players: { x, y: chipBottom + SCORE_ACHIEVEMENTS_CHIP_GAP + (SKILLS_BUTTON_SIZE + SCORE_BUTTON_GAP) * 3 },
  };
}

/** Extra drop of the buff icons below the achievements button. */
const SCORE_BUFF_DROP = 10;

/** Origin of the buff-icon column (pushed down by the online-players column when `playerCount` > 0): icons are centred on it, which is the achievements button's centre line. */
export function buffRowPosition(screenWidth: number, screenHeight: number, playerCount = 0): { x: number; y: number } {
  const chipX = screenWidth - SCORE_PAD - SCORE_CHIP_RADIUS;
  const chipY = SCORE_PAD + SCORE_TOP_OFFSET + SCORE_CHIP_RADIUS;
  const chipBottom = chipY + SCORE_CHIP_RADIUS;
  return {
    x: chipX,
    y: chipBottom + SCORE_ACHIEVEMENTS_CHIP_GAP + (SKILLS_BUTTON_SIZE + SCORE_BUTTON_GAP) * (3 + playerCount) - SCORE_BUTTON_GAP + SCORE_BUFF_BUTTON_GAP + SCORE_BUFF_ICON / 2 + SCORE_BUFF_DROP,
  };
}
