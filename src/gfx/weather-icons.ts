import type { Sprite } from 'pixi.js';
import type { WeatherIcon } from '@enums';
import { WEATHER_ICONS_ATLAS_FILE, WEATHER_ICONS_ATLAS_CELL, WEATHER_ICONS_ATLAS_FRAMES } from '../atlas-data/weather-icons-atlas-data.gen';
import { createIconAtlas } from './icon-atlas';

const atlas = createIconAtlas({ file: WEATHER_ICONS_ATLAS_FILE, cell: WEATHER_ICONS_ATLAS_CELL, frames: WEATHER_ICONS_ATLAS_FRAMES, tag: 'weatherIcons' });

/** Loads the packed season and weather icons once and shares the same load promise with every caller. */
export function ensureWeatherIconsAtlas(): Promise<void> {
  return atlas.ensure();
}

/** One layer of the season icon; layers of the same size line up when stacked. */
export function makeWeatherIcon(icon: WeatherIcon, size: number): Sprite {
  return atlas.makeSprite(icon, size);
}
