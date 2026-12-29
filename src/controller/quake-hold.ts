import { GameEventType, WeatherType } from '@enums';
import { axialKey } from '../game/map/hex';
import type { Building } from '../game/map/map-gen';
import type { GameEvent } from '../game/events';
import type { WeatherUnitHit } from '../game/weather/weather';

/** What earthquakes hit, as it stood before: shown until the shake has played. */
export interface QuakeHold {
  units: WeatherUnitHit[];
  buildings: Map<string, Building>;
  /** Owners of the destroyed roads. */
  roads: Map<string, number>;
}

/** Collects the hits of every earthquake in `events`, or only of the one with `weatherId`. */
export function quakeHold(events: GameEvent[], weatherId?: string): QuakeHold {
  const out: QuakeHold = { units: [], buildings: new Map(), roads: new Map() };
  for (const e of events) {
    if (e.type !== GameEventType.WEATHER_DAMAGE || e.weather.type !== WeatherType.EARTHQUAKE) continue;
    if (weatherId !== undefined && e.weather.id !== weatherId) continue;
    out.units.push(...e.units);
    for (const hit of e.buildings) if (hit.before) out.buildings.set(axialKey(hit), hit.before);
    for (const hit of e.roads ?? []) if (hit.owner !== undefined) out.roads.set(axialKey(hit), hit.owner);
  }
  return out;
}
