import { ensureBuildingsAtlas } from '../render/buildings-atlas';
import { ensureTerrainAtlas } from '../render/terrain-atlas';
import { ensureTribeAtlas } from '../render/tribe-atlas';
import { ensureVillageAtlasForTribe } from '../render/village-build-atlas';
import { ensureIcons32Atlas } from '../gfx/icons32';
import { ensureActionButtonAtlas } from '../gfx/action-button-icons';
import { ensureTribeIconsAtlas } from '../gfx/tribe-icons';
import { ensureWeatherIconsAtlas } from '../gfx/weather-icons';
import { ensureSkillIconsAtlas } from '../gfx/skill-icons';
import { ensureAchievementIconsAtlas } from '../gfx/achievement-icons';
import { saveRepository } from '../storage/save-game';
import { TRIBES } from '../game/tribes';
import { prewarmSizedFonts } from '../gfx/bitmap-fonts';
import { forEachIdle } from '../util/time-slice';
import { startScreenIdle } from './start-screen-idle';
import { introFinished } from '../util/intro-gate';
import { uploadQueued } from '../gfx/gpu-upload';
import type { TextureSource } from 'pixi.js';

/** Longest the preload waits for the start screen's intro. */
const INTRO_WAIT_MS = 4000;

/** Tribe atlas codes of the saved game, if any: "Resume" is the common way into
 *  a game, and it needs exactly these. */
function savedGameTribeCodes(): string[] {
  const snap = saveRepository.load();
  if (!snap) return [];
  const codes = new Set<string>();
  for (const player of snap.players) {
    const code = TRIBES.find((t) => t.id === player.tribe)?.code;
    if (code) codes.add(code);
  }
  return [...codes];
}

/** Atlases that are the same for every game (terrain, buildings, UI icons). Tribe
 *  art (unit and village atlases) is loaded only for tribes that are in a game. */
const SHARED_ATLAS_LOADERS: (() => Promise<void>)[] = [
  ensureTerrainAtlas,
  ensureBuildingsAtlas,
  ensureIcons32Atlas,
  ensureActionButtonAtlas,
  ensureTribeIconsAtlas,
  ensureWeatherIconsAtlas,
  ensureSkillIconsAtlas,
  ensureAchievementIconsAtlas,
];

/** Work that does not depend on a running game, done while the start screen is
 *  showing and the page is idle: bake the UI fonts and load (fetch, decode, copy
 *  to a canvas, upload to the GPU) the image atlases every game needs (shared ones, plus the saved game's tribes), so pressing Resume or Start
 *  does not pay for them in one long task. Everything is idempotent: a loader
 *  that already ran returns its cached promise. */
export async function preloadStartupWork(upload: (source: TextureSource) => void): Promise<void> {
  const loaders: (() => Promise<void>)[] = [
    ...SHARED_ATLAS_LOADERS,
    ...savedGameTribeCodes().flatMap((code) => [() => ensureTribeAtlas(code), () => ensureVillageAtlasForTribe(code)]),
  ];
  // Font baking blocks for a frame or more at a time: not during the intro.
  await introFinished(INTRO_WAIT_MS);
  const loading: Promise<void>[] = [];
  // The atlases go to the GPU without waiting for the fonts, which take far longer.
  await Promise.all([
    prewarmSizedFonts(startScreenIdle).then(() => uploadQueued(upload, startScreenIdle)),
    forEachIdle(loaders, (load) => void loading.push(load()), startScreenIdle)
      .then(() => Promise.all(loading))
      .then(() => uploadQueued(upload, startScreenIdle)),
  ]);
}
