import { BuildingKind } from '@enums';
import { builderBuildable } from '../../economy/buildings';
import type { GameMap } from '../../map/map-gen';
import type { Player } from '../../players';

/** What makes a builder worth raising: buildings it puts up on land, cheaper and without their skills. */
const WORK_KINDS = [BuildingKind.UNIVERSITY, BuildingKind.MINE, BuildingKind.SAWMILL] as const;

/** Whether some own cell is a place (with a free village slot) for a building the builder can raise. */
export function builderHasWork(map: GameMap, player: Player): boolean {
  return map.tiles.some((t) => t.ownedBy === player.index && WORK_KINDS.some((kind) => builderBuildable(map, t, kind, player).length > 0));
}
