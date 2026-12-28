import { ResourceKind } from '@enums';
import type { Player } from '../../game/players';
import type { GameMap, MapTile } from '../../game/map/map-gen';
import { canAffordAt, foodNetworks, networkStock } from '../../game/economy/stock';
import { goodsCost } from '../../game/trade';

export interface VillageAt {
  q: number;
  r: number;
}

/** The owner's villages: the capital, then joined ones side by side, the most developed first. */
export function ownVillages(map: GameMap, owner: number): MapTile[] {
  const level = (v: MapTile): number => v.settlement?.level ?? 0;
  const all = foodNetworks(map, owner).sort((a, b) => level(b[0]!) - level(a[0]!)).flat();
  return all.sort((a, b) => Number(!!b.settlement?.capital) - Number(!!a.settlement?.capital));
}

/** The village picked by `at`, else the capital, else the first village. */
export function pickVillage(villages: MapTile[], at: VillageAt | null): MapTile | undefined {
  return villages.find((v) => v.q === at?.q && v.r === at?.r) ?? villages.find((v) => v.settlement?.capital) ?? villages[0];
}

export function villageName(village: MapTile): string {
  return village.settlement?.name ?? `${village.q},${village.r}`;
}

/** How much of `resource` can be paid from `village`: the player's money, or the stock of the villages joined to it. */
export function heldAt(map: GameMap, player: Player, village: MapTile, resource: ResourceKind): number {
  return resource === ResourceKind.MONEY ? player.resources.money : networkStock(map, village)[resource];
}

/** Whether the goods of an order can be sent from `village`. */
export function canSupply(map: GameMap, player: Player, village: MapTile, resource: ResourceKind, quantity: number): boolean {
  return canAffordAt(map, player, village, goodsCost(resource, quantity));
}
