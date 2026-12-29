import { t } from '../i18n';
import type { Player } from './players';
import { tribeById } from './tribes';

/** Tribe name of `playerIndex` as the viewer may see it: unmet tribes stay unknown. */
export function knownTribeName(players: readonly Player[], viewerIndex: number, playerIndex: number): string {
  const viewer = players[viewerIndex];
  const tribe = players[playerIndex]?.tribe;
  const info = tribe === undefined ? undefined : tribeById(tribe);
  const known = !!viewer && tribe !== undefined && (viewer.tribe === tribe || (viewer.knownTribes ?? []).includes(tribe));
  return info && known ? info.name : t('ui.unknownTribe');
}
