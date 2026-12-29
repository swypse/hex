import { AiSkillStyle } from '@enums';
import type { Player } from '../../players';
import { flagsFor } from '../config/flags';
import { skillStyleFor } from '../config/skill-style';
import type { AiSituation } from './situation';

/** Whether a naval threat deserves water skills and a naval goal: pirates alone only matter to the water style. */
export function navalPlanWanted(player: Player, situation: AiSituation): boolean {
  if (!situation.navalThreat) return false;
  if (!flagsFor(player).pirateCalm || skillStyleFor(player) === AiSkillStyle.WATER) return true;
  return situation.navalEnemies.some((e) => (e.tile.unit?.owner ?? -1) >= 0);
}
