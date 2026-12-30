import { type GameMap, type MapTile } from './map/map-gen';
import { BUILDING_COSTS, BUILDING_NAMES, buildingYield, TOWER_ARCHER_RANGE_BONUS, TOWER_AURA_DEFENSE, TOWER_COST, TOWER_MAX_HP, TOWER_REPAIR_HP } from './economy/buildings';
import { UNIVERSITY_UPKEEP, villageIncome } from './economy/capture';
import { AGRONOMY_FOOD, FARM_FOOD, granaryCapacity, GRANARY_CAPACITY_PER_FARM, STARVATION_DAMAGE } from './economy/food';
import { buildingCapacity, heldInBuilding } from './economy/building-stock';
import { villageUpgradeCost } from './economy/resources';
import { buildingsInVillage, settlementRadius, villageBuildingLimit, unitsInVillage, villageCapacity } from './economy/village';
import { SHIP_UPGRADE_COST } from './units/ship';
import { BRIDGE_COST } from './economy/bridges';
import type { Player } from './players';
import { BRIDGE_SCORE } from './score';
import { t } from '../i18n';
import { BuildingKind, SkillId } from '@enums';
import { STONE_BRIDGE_COST } from './economy/stone-bridges';

export function settlementHelpTitle(tile: MapTile): string {
  if (tile.settlement?.owner === null) return t('hud.selected.freeVillage');
  const name = tile.settlement?.name;
  return name && name.length > 0 ? name : t('hud.selected.settlementDefault');
}

export function settlementHelpLines(map: GameMap, tile: MapTile): string[] {
  const s = tile.settlement;
  if (!s) return [];
  const stationed = unitsInVillage(map, tile);
  const radius = settlementRadius(s);
  const income = villageIncome(map, tile);
  const cost = villageUpgradeCost(s.level);
  const lines = [
    t('help.settlement.level', { level: s.level, held: stationed, capacity: villageCapacity(s.level) }),
    t('help.settlement.claim', { radius, income }),
    t('help.settlement.upgrade', { level: s.level + 1, wood: cost.wood, stone: cost.stone, money: cost.money }),
    t('help.settlement.slots'),
  ];
  if (s.owner === null) {
    lines.push(t('help.settlement.neutral'));
  } else {
    lines.push(t('help.settlement.spawns'));
    lines.push(t('help.settlement.food', { damage: STARVATION_DAMAGE }));
  }
  return lines;
}

export function buildingHelpTitle(tile: MapTile): string {
  const b = tile.building;
  if (!b) return '';
  return t('help.building.title', { name: BUILDING_NAMES[b.kind], level: b.level });
}

export function bridgeHelpTitle(tile: MapTile): string {
  return t(tile.bridge?.half ? 'hud.selected.stoneBridge' : 'help.bridge.title');
}

export function bridgeHelpLines(tile: MapTile): string[] {
  if (tile.bridge?.half) {
    return [
      t('help.stoneBridge.what'),
      t('help.stoneBridge.road'),
      t('help.stoneBridge.build', { wood: STONE_BRIDGE_COST.wood, stone: STONE_BRIDGE_COST.stone, money: STONE_BRIDGE_COST.money }),
      t('help.bridge.score', { score: BRIDGE_SCORE }),
    ];
  }
  return [
    t('help.bridge.what'),
    t('help.bridge.road'),
    t('help.bridge.build', { wood: BRIDGE_COST.wood, stone: BRIDGE_COST.stone, money: BRIDGE_COST.money }),
    t('help.bridge.score', { score: BRIDGE_SCORE }),
  ];
}

export function buildingLimitHelpTitle(tile: MapTile): string {
  const s = tile.settlement;
  return s && s.name && s.name.length > 0
    ? t('help.blimit.title', { name: s.name })
    : t('help.blimit.titlePlain');
}

export function buildingLimitHelpLines(map: GameMap, tile: MapTile): string[] {
  const s = tile.settlement;
  if (!s) return [];
  const built = buildingsInVillage(map, tile);
  const limit = villageBuildingLimit(s.level);
  const plural = limit === 1 ? '' : 's';
  return [
    t('help.blimit.line0', { level: s.level, built, limit, plural }),
    t('help.blimit.line1'),
    t('help.blimit.line2'),
    t('help.blimit.line3'),
  ];
}

/** Skills behind a farm: Agriculture builds it, Granary stores its unused food, Agronomy raises its yield, Science builds the university Agronomy needs. */
export const FARM_HELP_SKILLS: readonly SkillId[] = [SkillId.AGRICULTURE, SkillId.GRANARY, SkillId.AGRONOMY, SkillId.SCIENCE];

/** What it takes to build a university: skill, price and place. */
export function universityBuildLines(): string[] {
  const { money, stone, ore } = BUILDING_COSTS.university;
  return [
    t('help.building.university.skill', { money, stone, ore, upkeep: UNIVERSITY_UPKEEP }),
    t('help.building.university.place'),
  ];
}

export function buildingHelpLines(map: GameMap, tile: MapTile, owner: Player | null = null): string[] {
  const b = tile.building;
  if (!b) return [];
  switch (b.kind) {
    case BuildingKind.SAWMILL: {
      const y = buildingYield(map, tile, null);
      return [
        t('help.building.sawmill.produce', { level: b.level, wood: y.wood }),
        t('help.building.sawmill.store', { held: heldInBuilding(b, 'wood'), cap: buildingCapacity(b, 'wood') }),
        t('help.building.sawmill.skill', { money: BUILDING_COSTS.sawmill.money }),
        t('help.building.sawmill.place'),
      ];
    }
    case BuildingKind.MINE: {
      const y = buildingYield(map, tile, owner);
      const note = y.ore > b.level ? t('help.building.mine.note') : '';
      return [
        t('help.building.mine.produce', { stone: y.stone, ore: y.ore, level: b.level, note }),
        t('help.building.mine.store', {
          stone: heldInBuilding(b, 'stone'), ore: heldInBuilding(b, 'ore'),
          stoneCap: buildingCapacity(b, 'stone'), oreCap: buildingCapacity(b, 'ore'),
        }),
        t('help.building.mine.skill', { money: BUILDING_COSTS.mine.money }),
        t('help.building.mine.place'),
      ];
    }
    case BuildingKind.PORT: {
      return [
        t('help.building.port.board'),
        t('help.building.port.upgrade', {
          m2: SHIP_UPGRADE_COST[2].money, w2: SHIP_UPGRADE_COST[2].wood,
          m3: SHIP_UPGRADE_COST[3].money, w3: SHIP_UPGRADE_COST[3].wood, o3: SHIP_UPGRADE_COST[3].ore,
        }),
        t('help.building.port.skill', {
          wood: BUILDING_COSTS.port.wood, money: BUILDING_COSTS.port.money, ore: BUILDING_COSTS.port.ore,
        }),
        t('help.building.port.place'),
      ];
    }
    case BuildingKind.TEMPLE: {
      return [
        t('help.building.temple.grow'),
        t('help.building.temple.score'),
        t('help.building.temple.skill', { stone: BUILDING_COSTS.temple.stone, money: BUILDING_COSTS.temple.money }),
        t('help.building.temple.place'),
      ];
    }
    case BuildingKind.FOREST_TEMPLE: {
      return [
        t('help.building.temple.grow'),
        t('help.building.temple.score'),
        t('help.building.forestTemple.skill', { stone: BUILDING_COSTS.forestTemple.stone, money: BUILDING_COSTS.forestTemple.money }),
        t('help.building.forestTemple.place'),
      ];
    }
    case BuildingKind.FARM: {
      return [
        t('help.building.farm.produce', { food: FARM_FOOD, agronomy: AGRONOMY_FOOD }),
        t('help.building.farm.skill', { money: BUILDING_COSTS.farm.money, wood: BUILDING_COSTS.farm.wood }),
        t('help.building.farm.place'),
      ];
    }
    case BuildingKind.TOWER: {
      return [
        t('help.building.tower.effect', { def: TOWER_AURA_DEFENSE, range: TOWER_ARCHER_RANGE_BONUS }),
        t('help.building.tower.hp', { hp: TOWER_MAX_HP, repair: TOWER_REPAIR_HP }),
        t('help.building.tower.skill', { money: TOWER_COST.money, stone: TOWER_COST.stone, ore: TOWER_COST.ore }),
        t('help.building.tower.place'),
      ];
    }
    case BuildingKind.UNIVERSITY: {
      return [
        t('help.building.university.effect'),
        ...universityBuildLines(),
      ];
    }
    case BuildingKind.GRANARY: {
      return [
        t('help.building.granary.store', { food: b.food ?? 0, cap: granaryCapacity(map, tile), perFarm: GRANARY_CAPACITY_PER_FARM }),
        t('help.building.granary.skill', { money: BUILDING_COSTS.granary.money, wood: BUILDING_COSTS.granary.wood, stone: BUILDING_COSTS.granary.stone }),
        t('help.building.granary.place'),
      ];
    }
  }
}
