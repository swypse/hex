import { BuildingKind, UnitType } from '@enums';
import { BUILDING_MAX_HP, buildingHp } from '../economy/buildings';
import { axialKey, tilesInRange } from '../map/hex';
import { type GameMap, type MapTile } from '../map/map-gen';
import { isShip } from '../units/ship';
import { earthquakeProtected, stormProtected, WEATHER_RULES, type WeatherBuildingHit, type WeatherEvent, type WeatherRoadHit, type WeatherUnitHit } from './weather';
import { tileMapByKey } from '../map/tile-index';
import { hasRoad, isStoneRoad, removeRoad } from '../economy/road-kind';
import { removeBridge } from '../economy/bridge-parts';

export interface WeatherEffectReport {
  units: WeatherUnitHit[];
  buildings: WeatherBuildingHit[];
  /** Tiles whose road was destroyed (a tornado takes a bridge with it). */
  roads?: WeatherRoadHit[];
}

/** The map tiles inside an event's scope, in a fixed order. */
function tilesInScope(map: GameMap, event: WeatherEvent): MapTile[] {
  const byKey = tileMapByKey(map);
  const out: MapTile[] = [];
  for (const c of tilesInRange(event, event.radius)) {
    const tile = byKey.get(axialKey(c));
    if (tile) out.push(tile);
  }
  return out;
}

/** Deals `damage` to the unit standing on `tile`; removes it at 0 hp. */
export function hurtUnit(tile: MapTile, damage: number): WeatherUnitHit {
  const unit = tile.unit!;
  const hpBefore = unit.hp;
  unit.hp = Math.max(0, unit.hp - damage);
  const died = unit.hp <= 0;
  const hit: WeatherUnitHit = { unitId: unit.id, owner: unit.owner, q: tile.q, r: tile.r, damage, died, type: unit.type, shipLevel: unit.shipLevel, hpBefore };
  if (died) tile.unit = null;
  return hit;
}

/** Takes `damage` hp off the building on `tile`; removes it at 0 hp. */
export function hurtBuilding(tile: MapTile, damage: number): WeatherBuildingHit {
  const building = tile.building!;
  const hp = buildingHp(building) - damage;
  const destroyed = hp <= 0;
  const before = destroyed ? { ...building } : undefined;
  if (destroyed) tile.building = null;
  else building.hp = hp;
  return { q: tile.q, r: tile.r, destroyed, before };
}

/** A storm's end-of-turn damage: every ship (pirate ships included) in scope
 *  takes `shipDamage`, and every port in scope takes `portDamage` on every
 *  `portEvery`-th turn of the storm. */
export function applyStormTurn(map: GameMap, storm: WeatherEvent): WeatherEffectReport {
  const rules = WEATHER_RULES.storm;
  const report: WeatherEffectReport = { units: [], buildings: [] };
  const portsHit = storm.age % rules.portEvery === 0;
  for (const tile of tilesInScope(map, storm)) {
    if (tile.unit && (isShip(tile.unit) || tile.unit.type === UnitType.PIRATE) && !stormProtected(map, tile, tile.unit.owner)) {
      report.units.push(hurtUnit(tile, rules.shipDamage));
    }
    if (portsHit && tile.building?.kind === BuildingKind.PORT && !(tile.ownedBy !== null && stormProtected(map, tile, tile.ownedBy))) {
      report.buildings.push(hurtBuilding(tile, rules.portDamage));
    }
  }
  return report;
}

/** A tornado's end-of-turn damage: each building in scope loses `buildingDamage`
 *  hp and each unit (ships too) takes `unitDamage`; a road or bridge is swept
 *  away, each with probability `hitChance`. Villages and walls are unaffected. */
export function applyTornadoTurn(map: GameMap, tornado: WeatherEvent, rng: () => number): WeatherEffectReport {
  const rules = WEATHER_RULES.tornado;
  const report: WeatherEffectReport = { units: [], buildings: [] };
  for (const tile of tilesInScope(map, tornado)) {
    if (tile.building && rng() < rules.hitChance && !(tile.ownedBy !== null && earthquakeProtected(map, tile, tile.ownedBy))) {
      report.buildings.push(hurtBuilding(tile, rules.buildingDamage));
    }
    if (tile.unit && rng() < rules.hitChance && !earthquakeProtected(map, tile, tile.unit.owner)) {
      report.units.push(hurtUnit(tile, rules.unitDamage));
    }
    if ((hasRoad(tile) || tile.bridge) && rng() < rules.hitChance) {
      const other = removeBridge(map, tile);
      for (const t of other ? [tile, other] : [tile]) (report.roads ??= []).push({ q: t.q, r: t.r });
    }
  }
  return report;
}

/** An earthquake's one strike: each building and each unit in scope is hit with
 *  probability `hitChance`, and so is each regular road; stone roads and bridges
 *  hold. Villages and their walls are not buildings and are unaffected. */
export function applyEarthquake(map: GameMap, quake: WeatherEvent, rng: () => number): WeatherEffectReport {
  const rules = WEATHER_RULES.earthquake;
  const report: WeatherEffectReport = { units: [], buildings: [] };
  for (const tile of tilesInScope(map, quake)) {
    if (tile.building && rng() < rules.hitChance && !(tile.ownedBy !== null && earthquakeProtected(map, tile, tile.ownedBy))) {
      // Towers survive with less hp: keep their prior state too, so the shake can play before the drop.
      const before = { ...tile.building };
      report.buildings.push({ ...hurtBuilding(tile, BUILDING_MAX_HP), before });
    }
    if (tile.unit && rng() < rules.hitChance && !earthquakeProtected(map, tile, tile.unit.owner)) {
      report.units.push(hurtUnit(tile, rules.unitDamage));
    }
    const owner = tile.roadOwner;
    if (owner === null || owner === undefined || tile.bridge || isStoneRoad(tile)) continue;
    if (rng() < rules.hitChance && !earthquakeProtected(map, tile, owner)) {
      removeRoad(tile);
      (report.roads ??= []).push({ q: tile.q, r: tile.r, owner });
    }
  }
  return report;
}
