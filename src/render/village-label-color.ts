import { UNKNOWN_TRIBE_COLOR } from '../game/discovery';
import { contrastTextColor, THEME } from '../gfx/theme';

/** Text colour of a village name plate: white on every known tribe's colour.
 *  Plates of tribes not met yet use a neutral colour, where plain contrast decides. */
export function villageLabelTextColor(known: boolean): number {
  return known ? THEME.white : contrastTextColor(UNKNOWN_TRIBE_COLOR);
}
