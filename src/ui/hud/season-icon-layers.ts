import { Season, WeatherIcon, WeatherType } from '@enums';
import type { WeatherEvent } from '../../game/weather/weather';

const SEASON_ICONS: Record<Season, WeatherIcon> = {
  [Season.SPRING]: WeatherIcon.SPRING,
  [Season.SUMMER]: WeatherIcon.SUMMER,
  [Season.AUTUMN]: WeatherIcon.AUTUMN,
  [Season.WINTER]: WeatherIcon.WINTER,
};

/** Icon layers for a season and its active weather, bottom to top. Lightning
 *  called by a stormcaller is not weather and adds nothing. */
export function seasonIconLayers(season: Season, weather: readonly WeatherEvent[]): WeatherIcon[] {
  const active = (type: WeatherType): boolean => weather.some((w) => w.type === type && !w.called);
  const layers = [SEASON_ICONS[season]];
  if (active(WeatherType.DROUGHT)) layers.push(WeatherIcon.DROUGHT);
  if (active(WeatherType.STORM)) layers.push(WeatherIcon.STORM);
  if (active(WeatherType.LIGHTNING)) layers.push(WeatherIcon.LIGHTNING);
  return layers;
}
