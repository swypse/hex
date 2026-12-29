import type { OverlayState } from '../../store/game-store';
import { t } from '../../i18n';
import { TRIBES, tribeById, tribeUnitTypes } from '../../game/tribes';
import { isForestType, isWaterType, TileType } from '../../game/map/tile-types';
import { UNIT_TYPE_NAMES, unitFoodEaten, unitMaintenance, unitMaxHp, type Unit } from '../../game/units/units';
import { attackDamage } from '../../game/units/combat';
import { berserkerRage } from '../../game/units/abilities';
import { activeBuffs, nearOwnTower, VILLAGE_DEFENSE } from '../../game/units/buffs';
import { isShip } from '../../game/units/ship';
import { lightningTurnsLeft } from '../../game/units/lightning';
import { stormTurnsLeft } from '../../game/units/storm';
import { TRAP_TURNS } from '../../game/units/traps';
import { buildingKindsInVillage, unitsInVillage, villageBuildingLimit, villageCapacity } from '../../game/economy/village';
import { tileUpkeep, villageIncomeBreakdown } from '../../game/economy/capture';
import { buildingCapacity, heldInBuilding } from '../../game/economy/building-stock';
import { farmYield, granaryCapacity, STARVATION_DAMAGE, villageFood, villageGranaries } from '../../game/economy/food';
import { villageUpgradeCost } from '../../game/economy/resources';
import { BUILDING_NAMES, buildingHp, buildingMaxHp, buildingYield, TOWER_AURA_DEFENSE } from '../../game/economy/buildings';
import { hasBridge } from '../../game/economy/bridges';
import { earthquakeProtected, stormProtected, weatherEffectsAt, WEATHER_RULES } from '../../game/weather/weather';
import type { Player } from '../../game/players';
import type { GameMap, MapTile } from '../../game/map/map-gen';
import { BuffId, BuildingKind, InfoTone, OverlayKind, UnitType } from '@enums';
import { hasRoad, isStoneRoad } from '../../game/economy/road-kind';

/** A short value, usually beside its icon. */
export interface InfoItem {
  icon?: string;
  text: string;
  tone?: InfoTone;
}

/** The building circles of a village. */
export interface InfoSlots {
  built: { kind: BuildingKind; count: number }[];
  free: number;
}

export interface InfoRow {
  slots?: InfoSlots;
  items: InfoItem[];
  help?: OverlayState;
}

/** One thing on the selected hex: a unit, a village, a building, a bridge or the ground itself. */
export interface InfoSection {
  title: string;
  /** Owner's tribe colour, drawn as a bar on the section's left edge. */
  color?: number;
  /** Shown beside the title. */
  tags: InfoItem[];
  /** Building hp, one green square per point. */
  hpSquares?: number;
  rows: InfoRow[];
  notes: { text: string; tone?: InfoTone }[];
  help?: OverlayState;
}

export interface SelectedInfoContext {
  map: GameMap;
  tile: MapTile;
  players: readonly Player[];
  human: Player;
  turn: number;
  /** Watch mode: traps of every player are shown. */
  watching?: boolean;
}

const MAX_VILLAGE_LEVEL = 4;
const LOW_HP_SHARE = 0.5;

const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));
const cost = (icon: string, n: number): InfoItem[] => (n > 0 ? [{ icon, text: `-${n}` }] : []);
const gain = (icon: string, n: number): InfoItem[] => (n > 0 ? [{ icon, text: `+${n}` }] : []);
const stock = (icon: string, held: number, cap: number): InfoItem => ({
  icon,
  text: `${held}/${cap}`,
  tone: held >= cap ? InfoTone.WARNING : InfoTone.NORMAL,
});
const storedRow = (...items: InfoItem[]): InfoRow => ({ items: [{ text: t('hud.selected.stored'), tone: InfoTone.DIM }, ...items] });

/** Everything worth knowing about the selected hex, most important first. */
export function selectedInfoSections(ctx: SelectedInfoContext): InfoSection[] {
  const { tile } = ctx;
  const sections: InfoSection[] = [];
  if (tile.unit) sections.push(unitSection(ctx, tile.unit));
  if (tile.settlement) sections.push(villageSection(ctx, tile.settlement));
  if (tile.building) sections.push(buildingSection(ctx, tile.building));
  const ground = groundSection(ctx);
  // A village or a building already says what the hex is; the ground is listed only for its own news.
  if ((!tile.settlement && !tile.building) || ground.notes.length > 0 || hasBridge(tile)) sections.push(ground);
  return sections;
}

/** The owner's bar colour, plus the tribe's name when it is not the local player. */
function ownerOf(ctx: SelectedInfoContext, owner: number | null | undefined): { color?: number; tags: InfoItem[] } {
  const player = owner === null || owner === undefined ? undefined : ctx.players[owner];
  const tribe = player && tribeById(player.tribe);
  if (!tribe) return { tags: [] };
  return { color: tribe.color, tags: player.index === ctx.human.index ? [] : [{ text: tribe.name, tone: InfoTone.DIM }] };
}

/** A tribe's unit opens the help's Units tab at its entry; ships and pirates are not listed
 *  there, so they get the short popup. */
function unitHelpOverlay(unit: Unit, players: readonly Player[]): OverlayState {
  const tribe = players[unit.owner]?.tribe;
  if (tribe === undefined || isShip(unit) || !tribeUnitTypes(tribe).includes(unit.type)) return { kind: OverlayKind.UNIT_HELP };
  return { kind: OverlayKind.HELP, unit: { tribe, type: unit.type } };
}

function unitDefenseBuffs(map: GameMap, unit: Unit, tile: MapTile): { key: string; amount: number }[] {
  const out: { key: string; amount: number }[] = [];
  if (unit.owner < 0) return out;
  const buffs = activeBuffs(map, unit.owner);
  if (buffs.includes(BuffId.WATER_PROTECTION) && isShip(unit)) out.push({ key: 'hud.buff.waterProtection', amount: 10 });
  if (buffs.includes(BuffId.FOREST_PROTECTION) && isForestType(tile.terrain)) out.push({ key: 'hud.buff.forestProtection', amount: 10 });
  if (tile.settlement && tile.settlement.owner === unit.owner) out.push({ key: 'hud.buff.village', amount: VILLAGE_DEFENSE });
  if (tile.settlement?.wall && tile.settlement.owner === unit.owner) out.push({ key: 'hud.buff.wall', amount: 3 });
  if (nearOwnTower(map, tile, unit.owner)) out.push({ key: 'hud.buff.tower', amount: TOWER_AURA_DEFENSE });
  return out;
}

function unitSection(ctx: SelectedInfoContext, unit: Unit): InfoSection {
  const { map, tile, human, players, turn } = ctx;
  const owner = ownerOf(ctx, unit.owner);
  const maxHp = unitMaxHp(unit);
  const rage = berserkerRage(unit);
  const buffs = unitDefenseBuffs(map, unit, tile);
  const bonus = buffs.reduce((sum, b) => sum + b.amount, 0);
  const notes: InfoSection['notes'] = [];

  // A stormcaller of the local player shows how long its powers still recharge.
  if (unit.type === UnitType.STORMCALLER && unit.owner === human.index) {
    const lightning = lightningTurnsLeft(human, turn);
    const storm = stormTurnsLeft(human, turn);
    if (lightning > 0) notes.push({ text: t('hud.selected.lightningRecharge', { n: lightning }) });
    if (storm > 0) notes.push({ text: t('hud.selected.stormRecharge', { n: storm }) });
  }
  if (unit.type === UnitType.PIRATE) {
    const friends = (unit.paidBy ?? []).map((i) => TRIBES.find((tribe) => tribe.id === players[i]?.tribe)?.name).filter((name) => name !== undefined);
    notes.push({ text: friends.length > 0 ? t('hud.selected.pirateDealActive', { tribes: friends.join(', ') }) : t('hud.selected.pirateDeal') });
  }

  return {
    title: UNIT_TYPE_NAMES[unit.type],
    color: owner.color,
    tags: [
      ...owner.tags,
      { icon: 'hp-32', text: `${unit.hp}/${maxHp}`, tone: unit.hp <= maxHp * LOW_HP_SHARE ? InfoTone.BAD : InfoTone.NORMAL },
      ...((unit.stunTurns ?? 0) >= 1 ? [{ text: t('hud.selected.stunned'), tone: InfoTone.WARNING }] : []),
      ...(unit.isStealthed ? [{ text: t('hud.selected.stealth'), tone: InfoTone.GOOD }] : []),
      ...(unit.starving ? [{ text: t('hud.selected.unitStarving'), tone: InfoTone.BAD }] : []),
    ],
    rows: [
      {
        items: [
          { icon: 'attack-32', text: String(attackDamage(unit)) },
          ...(rage > 0 ? [{ text: `+${rage}`, tone: InfoTone.GOOD }] : []),
          { icon: 'def-32', text: String(unit.defense ?? 0) },
          ...(bonus > 0 ? [{ text: `+${bonus}`, tone: InfoTone.GOOD }, { text: buffs.map((b) => t(b.key)).join(', '), tone: InfoTone.DIM }] : []),
          ...(unit.owner >= 0 ? [{ icon: 'skull-32', text: String(unit.kills ?? 0) }] : []),
          ...(unit.owner === human.index ? [...cost('gold-32', unitMaintenance(unit)), ...cost('food-32', unitFoodEaten(unit))] : []),
        ],
      },
    ],
    notes,
    help: unitHelpOverlay(unit, players),
  };
}

function villageSection(ctx: SelectedInfoContext, settlement: NonNullable<MapTile['settlement']>): InfoSection {
  const { map, tile, human } = ctx;
  const owner = ownerOf(ctx, settlement.owner);
  // The owner's unit standing here already names the tribe and the wall.
  const ownerUnit = settlement.owner !== null && tile.unit?.owner === settlement.owner;
  const rows: InfoRow[] = [];
  const notes: InfoSection['notes'] = [];

  if (settlement.owner === human.index) {
    const income = villageIncomeBreakdown(map, tile);
    const food = villageFood(map, tile, human);
    const balance = (icon: string, total: number, plus: number, minus: number): InfoItem[] => [
      { icon, text: signed(total), tone: total < 0 ? InfoTone.BAD : InfoTone.NORMAL },
      { text: `(${plus} - ${minus})`, tone: InfoTone.DIM },
    ];
    // Result first, then the gross income (connection bonus included) less the upkeep actually charged.
    rows.push({ items: [...balance('gold-32', income.total, income.gross, income.deducted), ...balance('food-32', food.balance, food.production, food.upkeep)] });
    const granaries = villageGranaries(map, tile);
    if (granaries.length > 0) rows.push(storedRow(stock('food-32', food.granaryFood, granaries.reduce((sum, g) => sum + granaryCapacity(map, g), 0))));

    const built = buildingKindsInVillage(map, tile);
    const counts = new Map<BuildingKind, number>();
    for (const kind of built) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const free = Math.max(0, villageBuildingLimit(settlement.level) - built.length);
    rows.push({
      slots: { built: [...counts].map(([kind, count]) => ({ kind, count })), free },
      items: free === 0 ? [{ text: t('hud.selected.slotsFull'), tone: InfoTone.WARNING }] : [],
      help: { kind: OverlayKind.BUILDING_LIMIT_HELP },
    });
    if (settlement.level < MAX_VILLAGE_LEVEL) {
      const price = villageUpgradeCost(settlement.level);
      rows.push({
        items: [
          { text: t('hud.selected.upgradeCost', { level: settlement.level + 1 }), tone: InfoTone.DIM },
          { icon: 'wood-32', text: String(price.wood) },
          { icon: 'stone-32', text: String(price.stone) },
          { icon: 'gold-32', text: String(price.money) },
        ],
      });
    }
  }
  if (settlement.owner !== null && settlement.starving) notes.push({ text: t('hud.selected.starving', { damage: STARVATION_DAMAGE }), tone: InfoTone.BAD });

  return {
    // A free village stays unnamed until it is captured.
    title: settlement.owner === null ? t('hud.selected.freeVillage') : settlement.name ?? t('hud.selected.settlementDefault'),
    color: owner.color,
    tags: [
      { text: t('hud.selected.level', { level: settlement.level }), tone: InfoTone.DIM },
      ...(ownerUnit ? [] : owner.tags),
      { icon: 'unit-32', text: `${unitsInVillage(map, tile)}/${villageCapacity(settlement.level)}` },
      ...(settlement.wall && !ownerUnit ? [{ text: t('hud.buff.wall'), tone: InfoTone.DIM }] : []),
    ],
    rows,
    notes,
    help: { kind: OverlayKind.SETTLEMENT_HELP },
  };
}

/** Buildings that never level up, so their level says nothing. */
const SINGLE_LEVEL: readonly BuildingKind[] = [BuildingKind.TOWER, BuildingKind.SAWMILL, BuildingKind.MINE, BuildingKind.FARM, BuildingKind.GRANARY, BuildingKind.UNIVERSITY];

function buildingSection(ctx: SelectedInfoContext, b: NonNullable<MapTile['building']>): InfoSection {
  const { map, tile, players, human } = ctx;
  const owner = ownerOf(ctx, tile.ownedBy);
  const isTower = b.kind === BuildingKind.TOWER;
  const rows: InfoRow[] = [];
  // Another player's building shows no yield, stock or capacity.
  if (tile.ownedBy === human.index) {
    const y = buildingYield(map, tile, players[human.index] ?? null);
    const items = [
      ...gain('wood-32', y.wood),
      ...gain('stone-32', y.stone),
      ...gain('ore-32', y.ore),
      ...(b.kind === BuildingKind.FARM ? [{ icon: 'food-32', text: signed(farmYield(human, map, tile)) }] : []),
      ...cost('gold-32', tileUpkeep(tile)),
    ];
    if (items.length > 0) rows.push({ items });
    if (b.kind === BuildingKind.GRANARY) rows.push(storedRow(stock('food-32', b.food ?? 0, granaryCapacity(map, tile))));
    if (b.kind === BuildingKind.SAWMILL) rows.push(storedRow(stock('wood-32', heldInBuilding(b, 'wood'), buildingCapacity(b, 'wood'))));
    if (b.kind === BuildingKind.MINE) {
      rows.push(storedRow(
        stock('stone-32', heldInBuilding(b, 'stone'), buildingCapacity(b, 'stone')),
        stock('ore-32', heldInBuilding(b, 'ore'), buildingCapacity(b, 'ore')),
      ));
    }
  }
  return {
    title: BUILDING_NAMES[b.kind],
    color: owner.color,
    hpSquares: isTower ? undefined : buildingHp(b),
    tags: [
      ...(SINGLE_LEVEL.includes(b.kind) ? [] : [{ text: t('hud.selected.level', { level: b.level }), tone: InfoTone.DIM }]),
      ...owner.tags,
      ...(isTower ? [{ icon: 'hp-32', text: `${buildingHp(b)}/${buildingMaxHp(b)}` }] : []),
    ],
    rows,
    notes: [],
    help: { kind: OverlayKind.BUILDING_HELP },
  };
}

/** The terrain (or the bridge over it) and everything that happens on it. */
function groundSection(ctx: SelectedInfoContext): InfoSection {
  const { map, tile, human, turn } = ctx;
  const bridge = hasBridge(tile);
  const terrain = t(`tile.${TileType[tile.terrain]}`);
  const road = hasRoad(tile) && !bridge;
  const notes: InfoSection['notes'] = [];
  const note = (text: string, tone?: InfoTone): void => void notes.push({ text, tone });

  if (tile.bonus) note(t('hud.selected.bonus.info'), InfoTone.GOOD);
  if (tile.bottle) note(t('hud.selected.bottle'), InfoTone.GOOD);
  if (tile.fire) note(t('hud.selected.burning'), InfoTone.BAD);
  // What the active weather does to this tile, if anything.
  for (const event of weatherEffectsAt(map, tile)) {
    note(t(`weather.effect.${event.type}`, {
      damage: WEATHER_RULES.storm.shipDamage,
      factor: WEATHER_RULES.storm.moveCostFactor,
      portDamage: WEATHER_RULES.storm.portDamage,
      portEvery: WEATHER_RULES.storm.portEvery,
    }), InfoTone.WARNING);
  }
  // Temple protection from weather for own buildings and units here.
  if ((tile.building && tile.ownedBy === human.index) || tile.unit?.owner === human.index) {
    if (earthquakeProtected(map, tile, human.index)) note(t('hud.selected.quakeProtected'));
    if (isWaterType(tile.terrain) && stormProtected(map, tile, human.index)) note(t('hud.selected.stormProtected'));
  }
  if (tile.trap && (ctx.watching || tile.trap.owner === human.index)) note(t('hud.selected.trap', { turns: Math.max(0, TRAP_TURNS - (turn - tile.trap.placedTurn)) }));

  return {
    title: bridge ? t(tile.bridge?.half ? 'hud.selected.stoneBridge' : 'hud.selected.bridge') : terrain,
    color: ownerOf(ctx, tile.ownedBy).color,
    tags: [
      ...(bridge ? [{ text: terrain, tone: InfoTone.DIM }] : []),
      ...(road ? [{ text: t(isStoneRoad(tile) ? 'hud.selected.stoneRoad' : 'hud.selected.road'), tone: InfoTone.DIM }] : []),
      // A building or a village lists the hex's upkeep itself.
      ...(tile.building || tile.settlement ? [] : cost('gold-32', tileUpkeep(tile))),
    ],
    rows: [],
    notes,
    help: bridge ? { kind: OverlayKind.BRIDGE_HELP } : undefined,
  };
}
