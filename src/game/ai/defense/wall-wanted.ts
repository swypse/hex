import { SkillId } from '@enums';
import { canBuildWall } from '../../economy/village';
import type { GameMap, MapTile } from '../../map/map-gen';
import type { Player } from '../../players';
import { hasSkill } from '../../skills';
import { flagsFor } from '../config/flags';
import type { AiPlannerState } from '../types/planner-state';
import { key } from '../util/tile-key';
import { enemiesNear } from './tower-threat';

/** Enemy land units near a garrisoned village that make the AI wall it. */
const WALL_THREAT_UNITS = 2;

/** An own village without a wall that enemies press on, with an own unit inside to use one. */
function wallWouldHelp(map: GameMap, player: Player, village: MapTile): boolean {
  if (village.settlement?.owner !== player.index || village.settlement.wall || village.unit?.owner !== player.index) return false;
  return (enemiesNear(map, player, village)?.count ?? 0) >= WALL_THREAT_UNITS;
}

/** Whether `village` should get a wall now: it would help and is affordable. */
export function wallWanted(map: GameMap, player: Player, village: MapTile, state: AiPlannerState): boolean {
  if (!flagsFor(player).walls || state.built.has(key(village.q, village.r))) return false;
  return canBuildWall(map, village, player) && wallWouldHelp(map, player, village);
}

/** Whether to learn Defense for a wall. Only with Shields open: two skills and a wall cost more than a pressed AI can spare. */
export function wallSkillWanted(map: GameMap, player: Player): boolean {
  if (!flagsFor(player).walls || !hasSkill(player, SkillId.SHIELDS) || hasSkill(player, SkillId.DEFENSE)) return false;
  return map.tiles.some((t) => wallWouldHelp(map, player, t));
}
