import { describe, expect, it } from 'vitest';
import { BuildingKind, SkillId, UnitType } from '@enums';
import en from '../src/i18n/locales/en';
import ru from '../src/i18n/locales/ru';
import { buildingHelpLines } from '../src/game/help-texts';
import { buildPlayers } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { UNIT_TYPES, unitFoodUpkeep } from '../src/game/units/units';
import { FIRE_RULES } from '../src/game/weather/fire';
import { WEATHER_RULES } from '../src/game/weather/weather';
import { SeededRandom } from '../src/util/random';
import { makeTestMap, tileAt } from './helpers/test-map';

const LOCALES: Record<string, Record<string, string>> = { en, ru };
const numbers = (text: string): number[] => [...text.matchAll(/\d+/g)].map(([n]) => Number(n));

/** Words each language uses in the texts checked below. */
const WORDS: Record<string, Record<'tornado' | 'siege' | 'standing' | 'port' | 'fireOnBuildings', RegExp>> = {
  en: { tornado: /tornado/i, siege: /siege/, standing: /standing on it/, port: /port/, fireOnBuildings: /spreads? to[^.]*building/ },
  ru: { tornado: /торнадо/i, siege: /осада/, standing: /юнит на н[её][йм]?/, port: /порт/, fireOnBuildings: /соседние[^.]*здания/ },
};
/** Unit names as the food line writes them. */
const EATERS: Record<string, Partial<Record<UnitType, string>>> = {
  en: { warrior: 'warrior', archer: 'archer', rider: 'rider', builder: 'builder', banner: 'banner', shield: 'shield' },
  ru: { warrior: 'воин', archer: 'лучник', rider: 'всадник', builder: 'строитель', banner: 'знаменосец', shield: 'щитоносец' },
};

describe.each(Object.keys(LOCALES))('%s texts match the rules', (locale) => {
  const dict = LOCALES[locale]!;
  const words = WORDS[locale]!;

  it.each(Object.values(UnitType))('stats of the %s', (type) => {
    const info = UNIT_TYPES[type];
    const key = type === UnitType.WARRIOR ? 'help.warrior.melee' : `help.${type}.base`;
    const range = info.attackDistance > 1 ? [info.attackDistance] : [];
    expect(numbers(dict[key]!)).toEqual([info.movePoints, info.attack, ...range, info.maxHp]);
  });

  it('what each unit eats', () => {
    const list = /\(([^)]*3)\)/.exec(dict['help.settlement.food']!)![1]!.split(';');
    for (const type of Object.values(UnitType)) {
      const food = unitFoodUpkeep(type);
      const name = EATERS[locale]![type];
      if (food === 0) continue;
      // Whoever is not named falls under "other units".
      expect(name !== undefined, type).toBe(food !== 3);
      if (name) expect(list.find((group) => numbers(group)[0] === food), type).toContain(name);
    }
  });

  it.each(['sawmill', 'mine', 'farm', 'granary', 'port', 'temple', 'university', 'road', 'stoneRoad', 'bridge', 'stoneBridge'])('a tornado and siege destroy: %s', (id) => {
    expect(dict[`guide.building.${id}.destroy`]).toMatch(words.tornado);
    expect(dict[`guide.building.${id}.destroy`]).toMatch(words.siege);
  });

  it.each(['sawmill', 'mine', 'bridge'])('a unit standing on it destroys: %s', (id) => {
    expect(dict[`guide.building.${id}.destroy`]).toMatch(words.standing);
  });

  it('fire spreads to forests only, with its chance and pace', () => {
    const text = dict['guide.weather.lightning.effect']!;
    expect(text).not.toMatch(words.fireOnBuildings);
    expect(numbers(text)).toEqual([
      WEATHER_RULES.lightning.minUnitDamage, WEATHER_RULES.lightning.maxUnitDamage,
      WEATHER_RULES.lightning.forestIgniteChance * 100, FIRE_RULES.spreadEveryTurns, FIRE_RULES.spreadChance * 100,
    ]);
  });

  it('forest temples also shield from tornadoes, ports also connect villages', () => {
    expect(dict['skill.forestTemple.desc']).toMatch(words.tornado);
    expect(dict['guide.building.forestTemple.gives']).toMatch(words.tornado);
    expect(dict['ach.greatConnector.desc']).toMatch(words.port);
  });
});

it('the mine help counts Geology for its owner', () => {
  const map = makeTestMap(2);
  const tile = tileAt(map, 0, 0)!;
  tile.settlement = null;
  tile.building = { kind: BuildingKind.MINE, level: 1 };
  const [owner] = buildPlayers(Tribe.Villagers, 1, new SeededRandom(1));
  expect(buildingHelpLines(map, tile, owner)[0]).toContain('1 stone and 1 ore');
  owner!.skills = [SkillId.GEOLOGY];
  expect(buildingHelpLines(map, tile, owner)[0]).toContain('2 stone and 2 ore');
});
