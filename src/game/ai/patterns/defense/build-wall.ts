import { AiActionType } from '@enums';
import { wallWanted } from '../../defense/wall-wanted';
import type { AiAction } from '../../types/action';
import type { AiPattern } from '../pattern-types';

export const BUILD_WALL_PATTERN: AiPattern = {
    // Enemies near a garrisoned village: a wall for the unit inside, before any tower.
    id: 'build-wall',
    priority: 94,
    evaluate({ map, player, state }): AiAction[] | null {
      const village = map.tiles.find((t) => t.settlement?.owner === player.index && wallWanted(map, player, t, state));
      return village ? [{ type: AiActionType.BUILD_WALL, q: village.q, r: village.r }] : null;
    },
  };
