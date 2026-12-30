import { AiActionType, BuildingKind, OpeningStage, SkillId, UnitType } from '@enums';
import { builderBuildable } from '../../economy/buildings';
import { canAffordAt } from '../../economy/stock';
import type { GameMap, MapTile } from '../../map/map-gen';
import type { Player } from '../../players';
import { hasSkill } from '../../skills';
import { TRIBE_SPECIAL_UNIT } from '../../tribes';
import { spawnTileFor } from '../../units/spawn-tile';
import { unitSpawnCost } from '../../units/units';
import { flagsFor } from '../config/flags';
import { spawnWouldBeKilled } from '../spawn/spawn-would-be-killed';
import type { AiAction } from '../types/action';

/** Stages a builder does without their skill: the building and the skill it replaces. */
const BUILDER_STAGES: Partial<Record<OpeningStage, { kind: BuildingKind.SAWMILL | BuildingKind.MINE; skill: SkillId }>> = {
  [OpeningStage.SAWMILL]: { kind: BuildingKind.SAWMILL, skill: SkillId.FORESTRY },
  [OpeningStage.MINE]: { kind: BuildingKind.MINE, skill: SkillId.SMITHERY },
};

/** Whether a builder does this stage for the player, instead of learning its skill. */
export function builderDoesStage(player: Player, stage: OpeningStage): boolean {
  const work = BUILDER_STAGES[stage];
  return work !== undefined && flagsFor(player).builderOpening && TRIBE_SPECIAL_UNIT[player.tribe] === UnitType.BUILDER && !hasSkill(player, work.skill);
}

/** Whether one of `tiles` is a place where a builder can finish the stage. */
export function builderStagePlace(map: GameMap, player: Player, stage: OpeningStage, tiles: MapTile[]): boolean {
  const work = BUILDER_STAGES[stage];
  return work !== undefined && tiles.some((t) => builderBuildable(map, t, work.kind, player).includes(t));
}

export function hasBuilder(map: GameMap, player: Player): boolean {
  return map.tiles.some((t) => t.unit?.owner === player.index && t.unit.type === UnitType.BUILDER);
}

/** Whether `skill` can wait because a builder in the field does its work. */
export function builderReplacesSkill(map: GameMap, player: Player, skill: SkillId): boolean {
  return flagsFor(player).builderOpening && Object.values(BUILDER_STAGES).some((work) => work.skill === skill) && hasBuilder(map, player);
}

/** Raises the player's builder, one at a time. Null while one is out, or while waiting for money or a safe place. */
export function raiseBuilder(map: GameMap, player: Player): AiAction[] | null {
  if (hasBuilder(map, player)) return null;
  for (const v of map.tiles) {
    if (v.settlement?.owner !== player.index || v.settlement.raisedUnit) continue;
    const spot = spawnTileFor(map, v, player);
    if (!spot || !canAffordAt(map, player, v, unitSpawnCost(UnitType.BUILDER))) continue;
    if (spawnWouldBeKilled(map, spot, player.index, UnitType.BUILDER)) continue;
    return [{ type: AiActionType.SPAWN, q: v.q, r: v.r, unitType: UnitType.BUILDER }];
  }
  return null;
}
