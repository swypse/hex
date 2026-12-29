import { AiActionType, AiStance, SpawnPreference, UnitType } from '@enums';
import { canSustainUnit } from '../../../economy/food';
import { canAffordAt } from '../../../economy/stock';
import { isExploredFor } from '../../../map/explore';
import { hexDistance } from '../../../map/hex';
import type { MapTile } from '../../../map/map-gen';
import { spawnTileFor } from '../../../units/spawn-tile';
import { UNIT_TYPES, unitSpawnCost } from '../../../units/units';
import type { AiDifficultyProfile } from '../../config/difficulty';
import { reinforcementVillages } from '../../military/reinforcement-villages';
import { flagsFor } from '../../config/flags';
import { styleOffenseTypes } from '../../config/style-army';
import { landEnemyCanReach } from '../../situation/enemy-reach';
import { bestSpawnableUnitType } from '../../spawn/best-spawnable-unit-type';
import { spawnWouldBeKilled } from '../../spawn/spawn-would-be-killed';
import type { AiDirectives } from '../../types/directives';
import { key } from '../../util/tile-key';
import type { Candidate } from './candidate';
import type { CandidateContext } from './candidate-context';

/** Hexes from a naval enemy within which an own village prefers shield spawns. */
const NAVAL_VILLAGE_GUARD_RADIUS = 6;

/** Money kept before the AI spends on a spawn: the strategy reserve when a
 *  plan is active, otherwise the difficulty profile's default. */
function directivesReserve(directives: AiDirectives | undefined, difficulty: AiDifficultyProfile | undefined): number {
  if (directives) return directives.moneyReserve;
  return difficulty?.spawnReserve ?? UNIT_TYPES.warrior.price;
}

/** Units an army has before warriors are skipped to save for the style's own type. */
const STYLE_SAVING_MIN_UNITS = 3;
/** Money the style's unit may cost above the current amount (about two turns of income) and still be saved for. */
const STYLE_SAVING_GAP = 24;

/** Whether a warrior should wait: the style's own unit is unlocked, feedable and nearly affordable. */
function savesForStyleUnit(ctx: CandidateContext, v: MapTile): boolean {
  const { map, player } = ctx;
  if (!flagsFor(player).styleArmy) return false;
  if (map.tiles.filter((t) => t.unit?.owner === player.index).length < STYLE_SAVING_MIN_UNITS) return false;
  const want = styleOffenseTypes(map, player)[0];
  return want !== undefined && want !== UnitType.WARRIOR && player.resources.money + STYLE_SAVING_GAP >= UNIT_TYPES[want].price && canSustainUnit(map, player, want, 6, v);
}

/** Offers to raise a unit in an own village, or beside its garrison (urgent when the village is empty and an enemy can reach it). */
export function spawnCandidate(ctx: CandidateContext, v: MapTile, candidates: Candidate[]): void {
  const { map, player, state, situation, difficulty, directives, jitter } = ctx;
  const k = key(v.q, v.r);
  const spot = v.settlement?.raisedUnit ? null : spawnTileFor(map, v, player);
  if (!state.spawned.has(k) && spot) {
    const threatened = landEnemyCanReach(map, v, player.index);
    const threatenedByNaval =
      situation?.navalEnemies.some((e) => hexDistance(v, e.tile) <= NAVAL_VILLAGE_GUARD_RADIUS) ?? false;
    // A garrisoned village is held: what it raises beside itself is field army.
    const urgent = spot === v && (threatened || threatenedByNaval);
    const freeVillageToGrab = map.tiles.some(
      (t) =>
        t.settlement &&
        t.settlement.owner === null &&
        isExploredFor(t, player.index) &&
        !state.occupied.has(key(t.q, t.r)),
    );
    // A committed assault without a clear advantage raises units in the villages nearest its target.
    const op = player.operation;
    const reinforcing = !!op && flagsFor(player).focusAssault && op.reinforce && reinforcementVillages(map, player, op).some((r) => r.q === v.q && r.r === v.r);
    const planFor = directives?.spawnPlan.find((p) => p.villageKey === k);
    const prefer =
      reinforcing
        ? SpawnPreference.OFFENSE
        : planFor
        ? planFor.prefer
        : urgent || (spot === v && situation?.stance === AiStance.DEFEND)
          ? SpawnPreference.DEFENSE
          : situation?.navalThreat
            ? SpawnPreference.NAVAL
            : situation?.stance === AiStance.SETTLE && freeVillageToGrab
              ? SpawnPreference.SCOUT
              : SpawnPreference.OFFENSE;
    // Never raise a unit the enemies in reach would kill before it acts.
    const type = bestSpawnableUnitType(player, prefer, map, v, (ty) => !spawnWouldBeKilled(map, spot, player.index, ty));
    if (type === UnitType.WARRIOR && !urgent && !freeVillageToGrab && savesForStyleUnit(ctx, v)) return;
    if (type) {
      const cost = unitSpawnCost(type);
      if (canAffordAt(map, player, v, cost)) {
        const afterMoney = player.resources.money - cost.money;
        // An economy goal keeps money in reserve for mines/skills, but a
        // free-village grab is expansion income and always worth the spend.
        const reserveOk = urgent || freeVillageToGrab || reinforcing || afterMoney >= directivesReserve(directives, difficulty);
        // A unit the food stock cannot carry would only starve: hold back
        // unless the village itself is in danger.
        const foodOk = urgent || canSustainUnit(map, player, type, 6, v);
        if (reserveOk && foodOk) {
          candidates.push({ score: (urgent ? 500 : reinforcing ? 400 : 250) + jitter(), action: { type: AiActionType.SPAWN, q: v.q, r: v.r, unitType: type } });
        }
      }
    }
  }
}
