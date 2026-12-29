import { beforeEach, describe, expect, it } from 'vitest';
import { Container } from 'pixi.js';
import { Season, WeatherIcon, WeatherType } from '@enums';
import type { WeatherEvent } from '../src/game/weather/weather';
import { useGameStore } from '../src/store/game-store';
import { HudSeason } from '../src/ui/hud/hud-season';
import { seasonIconLayers } from '../src/ui/hud/season-icon-layers';

const event = (type: WeatherType, extra: Partial<WeatherEvent> = {}): WeatherEvent =>
  ({ id: `${type}@9`, type, q: 0, r: 0, radius: 2, startTurn: 9, age: 1, lifetime: 5, ...extra });

describe('seasonIconLayers', () => {
  it('has a base icon for each season', () => {
    const bases = Object.values(Season).map((s) => seasonIconLayers(s, []));
    expect(bases).toEqual([[WeatherIcon.SPRING], [WeatherIcon.SUMMER], [WeatherIcon.AUTUMN], [WeatherIcon.WINTER]]);
  });

  it('adds drought, storm and natural lightning over the season', () => {
    const all = [event(WeatherType.LIGHTNING), event(WeatherType.STORM), event(WeatherType.DROUGHT)];
    expect(seasonIconLayers(Season.SUMMER, all)).toEqual([WeatherIcon.SUMMER, WeatherIcon.DROUGHT, WeatherIcon.STORM, WeatherIcon.LIGHTNING]);
  });

  it('ignores lightning called by a stormcaller, and events without a layer', () => {
    const called = event(WeatherType.LIGHTNING, { called: true });
    expect(seasonIconLayers(Season.WINTER, [called, event(WeatherType.TORNADO)])).toEqual([WeatherIcon.WINTER]);
    expect(seasonIconLayers(Season.WINTER, [called, event(WeatherType.LIGHTNING)])).toEqual([WeatherIcon.WINTER, WeatherIcon.LIGHTNING]);
  });
});

describe('HudSeason', () => {
  beforeEach(() => useGameStore.setState({ turn: 1, weather: [] }));

  it('follows the weather and removes a layer once its event ends', () => {
    const root = new Container();
    const hud = new HudSeason();
    hud.mount({} as never, root);
    const layers = (): number => root.children[0]!.children[0]!.children.length;
    expect(layers()).toBe(1);
    useGameStore.setState({ weather: [event(WeatherType.STORM), event(WeatherType.LIGHTNING)] });
    expect(layers()).toBe(3);
    useGameStore.setState({ weather: [] });
    expect(layers()).toBe(1);
    hud.destroy();
    expect(root.children.length).toBe(0);
  });
});
