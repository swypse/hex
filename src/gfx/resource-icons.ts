import { ResourceKind } from '@enums';

/** 32px-atlas icon of each resource. */
export const RESOURCE_ICONS: Record<ResourceKind, string> = {
  [ResourceKind.MONEY]: 'gold-32',
  [ResourceKind.WOOD]: 'wood-32',
  [ResourceKind.STONE]: 'stone-32',
  [ResourceKind.ORE]: 'ore-32',
  [ResourceKind.FOOD]: 'food-32',
};
