import { Application, BitmapText, Circle, ColorMatrixFilter, Container, Graphics, ImageSource, Sprite, Texture } from 'pixi.js';
import {
  type Axial, axialKey, compareTileY, hexCorners, HEX_TILT, hexDistance, hexEdge, hexEdgeNeighbor, hexNeighbors, hexToPixel, splitHexBorder
} from '../game/map/hex';
import { type Building, type GameMap, type MapTile } from '../game/map/map-gen';
import { granaryCapacity } from '../game/economy/food';
import { buildingCapacity, heldInBuilding } from '../game/economy/building-stock';
import { portDirection, buildingHp, buildingMaxHp, TOWER_AURA_DEFENSE } from '../game/economy/buildings';
import { type Player } from '../game/players';
import { type Selection } from '../game/units/selection';
import { TRIBES, tribeById } from '../game/tribes';
import { PIRATE_COLOR, unitMaxHp, type Unit } from '../game/units/units';
import { unitCanAct } from '../game/units/unit-actions';
import { attackBonus, berserkerRage } from '../game/units/abilities';
import { nearOwnTower } from '../game/units/buffs';
import { isExploredFor } from '../game/map/explore';
import { territoryColor } from '../game/discovery';
import { villageCapacity, unitsInVillage } from '../game/economy/village';
import { villageNetwork } from '../game/economy/stock';
import { isVillageRoadConnected } from '../game/economy/roads';
import { waterRouteEdges, portWaterClusterJumps } from '../game/economy/water-roads';
import { tileElevation } from './elevation';
import { DamageBadgeLayer } from './damage-badge';
import { FireEffects } from './fire';
import { LoopingWeatherEffect, spawnStormEffect } from './storm-effect';
import { StunEffect, type StunSpot } from './stun-effect';
import { TornadoEffect, type TornadoPoint } from './tornado-effect';
import { isForestType } from '../game/map/tile-types';
import { roadStripOutline } from './road-path';
import { bridgeShores, otherBridgeHalf } from '../game/economy/bridge-parts';
import { hasRoad, isStoneRoad } from '../game/economy/road-kind';
import { BONUS_BAKE_SCALE } from './bonus-marker';
import { IMAGE_H, IMAGE_HEX_CENTER_Y, IMAGE_HEX_W, type TextureSet, type TileTexture } from './texture-factory';
import { villageTextureFor, villageOwnerTribe } from './village-texture';
import { acquireVillageBuildTexture, releaseVillageBuildTexture } from './village-build-texture';
import { tileSignature, tileInView, granaryFarmCount, farmLook, type Viewport } from './tile-signature';
import { t } from '../i18n';
import { RUBBER_BOUNCE_MS, rubberPose } from '../gfx/rubber-bounce';
import { Tooltip } from '../gfx/tooltip';
import { THEME } from '../gfx/theme';
import { villageLabelTextColor } from './village-label-color';
import { unitGlowColor } from './unit-glow-color';
import { activeWeather, weatherOverlayAt } from '../game/weather/weather';
import { HP_BAR_BOX_TOP, HP_BAR_ICON_GAP, HP_LABEL_UP } from './hp-bar-layout';
import { icons32FrameTexture, makeIcon32 } from '../gfx/icons32';
import { BuildingKind, FarmLook, FontSize, HpBarSide, PortDirection, Season, SelectionKind, UnitFacing, UnitType, WeatherEffectKind, WeatherType, GameFont } from '@enums';
import { tileMapByKey } from '../game/map/tile-index';

/** Diameter of a pirate-deal dot (screen px; the row does not scale with zoom). */
/** Half widths (px) of the road strips. */
const ROAD_HALF_WIDTH = 2;
const STONE_ROAD_HALF_WIDTH = 3.5;
/** Length of one row's bounce in the season ice wave. */
import { ObjectPool } from './object-pool';
import { HpBarLayer, type HpBarSpec } from './hp-bar-layer';
import { EdgeMarkerLayer } from './edge-marker-layer';
const ICE_BOUNCE_MS = 150;
/** Earthquake shake: how many up-down-back cycles each tile plays, and how long one takes. */
/** Village jump height relative to the terrain bounce on upgrade. */
const VILLAGE_JUMP_SCALE = 2;
/** Px the tornado funnel is drawn above its tile centre. */
const TORNADO_LIFT = 15;
const QUAKE_SHAKE_CYCLES = 5;
const QUAKE_SHAKE_CYCLE_MS = 110;
const PIRATE_DEAL_DOT = 8;
/** Horizontal gap between pirate-deal dots (screen px). */
const PIRATE_DEAL_GAP = 4;
/** Screen-px gap between the pirate's hp bar anchor and the deal-dot row. */
const PIRATE_DEAL_HPBAR_GAP = 4;
/** Marker of the cell picked with the keyboard (placement targets, move/attack selection). */
const PICK_MARKER_COLOR = THEME.highlight;
/** Alpha of the other placement cells while the keyboard cursor stands on one. */
const UNPICKED_MARKER_ALPHA = 0.45;
/** Village name label text size (px). */
/** Village capacity squares under the name: side, gap between them and gap below the plate (px). */
/** Village name plate and capacity row are raised by this many px above their anchor. */
const VILLAGE_LABEL_LIFT = 10;
const CAPACITY_SLOT = 8;
const CAPACITY_GAP = 2;
const CAPACITY_MARGIN = 3;
const VILLAGE_LABEL_FONT_SIZE = FontSize.VERY_SMALL;
/** Overlay stacking: village labels sit below the unit standing on the village,
 *  and both sit below everything else (hp bars, fire, markers) at zIndex 0. */
/** Full up-down cycle of a ship's bob, a bonus marker's (a little faster), and their half-height in px. */
const SHIP_BOB_MS = 2600;
const BONUS_BOB_MS = 1900;
/** The bonus marker (glow and rays included) rests this many px above the cell centre. */
const BONUS_LIFT = 10;
const BOB_AMPLITUDE = 2.5;
/** A bonus marker flashes every `BONUS_BLINK_PERIOD_MS` for `BONUS_BLINK_MS`: it brightens and white rays burst out. */
const BONUS_BLINK_PERIOD_MS = 6000;
const BONUS_BLINK_MS = 600;
const BONUS_BLINK_BRIGHTNESS = 1.3;
const BONUS_RAY_COUNT = 8;
const BONUS_RAY_ALPHA = 0.6;

/** A bonus marker's blink state: its sprite, ray graphics, phase offset, brighten filter and whether a flash is showing. */
interface BonusBlink {
  sprite: Sprite;
  rays: Graphics;
  offsetMs: number;
  filter: ColorMatrixFilter | null;
  active: boolean;
}

/** A sprite that bobs up and down around `baseY`; ships also move their selection glow. */
interface BobEntry {
  sprite: Sprite;
  key: string;
  baseY: number;
  periodMs: number;
  amplitude: number;
  ship: boolean;
}

const OVERLAY_Z_VILLAGE_LABEL = -2;
/** Village name labels sit this many px lower than the base label spot. */
/** Sawmill, granary and mine stock labels are lifted this many px above the base label spot. */
const STOCK_LABEL_RAISE = 4;
/** The mine label is lifted this much more than the other stock labels. */
const MINE_LABEL_EXTRA_RAISE = 8;
const VILLAGE_LABEL_DROP = 8;
const OVERLAY_Z_UNIT_MIRROR = -1;
/** Attack markers above a mirrored unit, still below hp bars (0). */
const OVERLAY_Z_ATTACK_MARKER = -0.5;
/** World offset of the hp bar anchor above/relative to the tile's unit top. */
const HP_BAR_ANCHOR_OFFSET = 40;
/** Screen px from the hp text plate's bottom to the stun particles' orbit center. */
const STUN_ABOVE_TEXT = 14;

export interface OverlayItem {
  el: Container;
  world: { x: number; y: number };
  /** Scale the element with the map zoom (map-bound size) instead of keeping a
   *  constant on-screen size. */
  scaled?: boolean;
}

/** Permanent selected-hex border: black, 50% alpha, 6px, aligned outside. */
const SELECTED_BORDER_COLOR = 0x000000;
const SELECTED_BORDER_ALPHA = 0.5;
const SELECTED_BORDER_WIDTH = 6;
/** Vertical squash applied to move/attack marker circles so they sit flat on
 *  the ground plane like the hexes. */
const MARKER_Y_SCALE = 0.72;
/** Hex width on screen (px) below which hp bars/text and village names are hidden. */
export const MIN_DETAIL_HEX_WIDTH = 60;

export function detailHiddenAt(scale: number, hexSize: number): boolean {
  return Math.sqrt(3) * hexSize * scale < MIN_DETAIL_HEX_WIDTH;
}

interface TileView {
  el: Container;
  terrainSprite: Sprite;
  fogSprite: Sprite;
  villageSprite: Sprite | null;
  wallSprite: Sprite | null;
  buildingSprite: Sprite | null;
  bridgeSprite: Sprite | null;
  bonusSprite: Sprite | null;
  /** White rays that burst around the bonus marker while it blinks. */
  bonusRays: Graphics | null;
  bottleSprite: Sprite | null;
  unitSprite: Sprite | null;
  /** Thorn trap the viewer may see on the tile (trap.png from the buildings atlas). */
  trapSprite: Sprite | null;
  /** White silhouette glow shown behind the unit sprite while it is selected. */
  glowSprite: Sprite | null;
  territory: Graphics;
  /** Storm / drought art drawn over the terrain while the tile is inside one. */
  weatherOverlay: Sprite | null;
  /** Burnt ground over the terrain where fire destroyed a building or forest. */
  fireTrailSprite: Sprite | null;
  roadGraphics: Graphics | null;
  /** Interactive row of 8px tribe-colored dots, one per active pirate deal. */
  dealCircles: Container | null;
  signature: string;
}

export class MapView {
  readonly container: Container;
  readonly overlay: Container;
  /** World-space layer held above `overlay` where move/attack ground markers
   *  render, so they never sit under village labels, HP bars or buildings. */
  readonly markerLayer = new Container();
  /** World-space layer mounted above `markerLayer` for damage-preview badges,
   *  so they always draw over move/attack markers. */
  readonly badgeLayer = new Container();
  readonly overlayItems: OverlayItem[] = [];
  private map: GameMap | null = null;
  private tileIndex = new Map<string, MapTile>();
  private knownOwners = new Set<number>();
  private tileViews = new Map<string, TileView>();
  /** Adjacent own-water tile pairs (tileKey -> sorted neighbour keys) forming
   *  the port water routes, recomputed each update. */
  private waterRouteNeighbors = new Map<string, string[]>();
  /** Port keys reachable over own water (per cluster of two or more ports). */
  private waterJumps = new Map<string, Set<string>>();
  /** Tile key -> position in `map.tiles`, to visit key subsets in scan order. */
  private tileOrder = new Map<string, number>();
  /** Tile whose `glowSprite` is currently visible (selection highlight). */
  private glowKey = '';
  /** Repeat-wrapped `dots-32` texture used for village-border tiles, tinted
   *  per tribe. Built lazily from the icons-32 atlas. */
  private dotsTileTexture: Texture | null = null;
  private exclamationBobs: Container[] = [];
  private exclamationAnimRemove: (() => void) | null = null;
  /** Fire particles over enemy-occupied villages (owned component). */
  readonly fireEffects: FireEffects;
  /** Looping rain and foam over the water of active weather storms. */
  private stormWeather!: LoopingWeatherEffect;
  private stunEffect!: StunEffect;
  /** Looping rising heat lines over the land of active droughts. */
  private droughtWeather!: LoopingWeatherEffect;
  private tornadoWeather!: TornadoEffect;
  private stopTutorialMarkers: (() => void) | null = null;
  private tutorialMarkerParts: { g: Graphics; points: { x: number; y: number }[] }[] = [];
  private attackPulseParts: { g: Graphics; x: number; y: number; base: number }[] = [];
  private movePulseParts: { g: Graphics; x: number; y: number; base: number; color: number }[] = [];
  private hexBounceRemove: (() => void) | null = null;
  /** Last drawn adjacent-farm count of each visible granary, to bounce it when
   *  a farm built/destroyed next to it swaps its texture. */
  private granaryFarms = new Map<string, number>();
  private granaryBounceKeys = new Set<string>();
  /** A granary texture-change bounce is playing: a selection change must not cut it short. */
  private granaryBounceActive = false;
  private hexBounceSprites: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[] = [];
  /** The current selected-hex border parts (top in the tile el, bottom in the
   *  container); they bounce together with the hex on selection. */
  private selectedBorderParts: { g: Graphics; baseY: number }[] = [];
  private lastBouncedKey = '';
  /** Cell whose next selection change must not play the hop (the game re-selects it after an attack). */
  private skipHopKey: string | null = null;
  /** Rubber hop of the selected unit's sprite: its stop callback and the sprite's rest pose. */
  private rubberRemove: (() => void) | null = null;
  private rubberRest: { sprite: Sprite; y: number; sx: number; sy: number } | null = null;
  private highlights: Graphics[] = [];
  private readonly pool = new ObjectPool();
  private hpOverrides = new Map<string, number>();
  /** Height of the hp `hp/maxHp` label, measured when the first bar is drawn. */
  /** Farms kept gray until the thaw wave reaches them (see holdIdleFarms). */
  private farmsHeldIdle = new Set<string>();
  /** Watch mode: every trap and stealthed stalker is drawn. */
  private revealHidden = false;
  private unitOverrides: Map<string, Unit | null> = new Map();
  /** Staged buildings (a tower mid-fight): shown instead of the sim's, `null` = none. */
  private buildingOverrides: Map<string, Building | null> = new Map();
  /** Owners of roads an earthquake has destroyed, drawn until its shake has played. */
  private roadOverrides: Map<string, number> = new Map();
  private shipBobs: BobEntry[] = [];
  private bonusBlinks: BonusBlink[] = [];
  private bonusBlinkRemove: (() => void) | null = null;
  private shipBobRemove: (() => void) | null = null;
  private shipBusy = new Set<string>();
  /** True while the camera is being moved (drag / zoom / pan); the decorative
   *  per-frame animations below freeze in place until it settles. */
  private cameraBusy = false;
  /** performance.now() when the busy pause began (0 while not busy). */
  private busyPauseStart = 0;
  /** Cumulative ms spent paused; subtracted from performance.now() so the
   *  decorative animations resume from exactly where they paused. */
  private pausedMs = 0;
  /** Screen-space copies of the unit sprites standing on labelled villages,
   *  drawn above the village name label (which lives in the overlay, above the
   *  world tiles). Each copy follows its source sprite via `onRender`. */
  private unitMirrors: Sprite[] = [];
  /** Keys of tiles whose unit is mirrored into the overlay (village units). */
  private mirroredKeys = new Set<string>();
  /** Attack markers redrawn in the overlay right above a unit mirror. */
  private attackProxies: Container[] = [];
  private dealTooltip: Tooltip | null = null;
  /** World anchor (hp bar point) + row width of each pirate-deal dot row. */
  private dealAnchors = new Map<string, { x: number; y: number; rowW: number }>();
  /** Expected-damage preview badges (owned component; renders over hp bars
   *  and village labels). */
  readonly damageBadges: DamageBadgeLayer;
  /** Persistent per-key (unit id / building tile) hp bars, kept across overlay
   *  rebuilds so a damage animation plays to completion. */
  private readonly hpLayer: HpBarLayer;
  private viewport: Viewport | null = null;
  private lastLocalIndex = 0;
  /** Screen-space layer for edge capture markers. Kept out of `overlay` so a
   *  host can place it above every HUD element. */
  private readonly edgeLayer: EdgeMarkerLayer;

  constructor(
    private readonly app: Application,
    private readonly textures: TextureSet,
    private readonly hexSize: number,
    private readonly spriteScale: number,
    /** Side each unit looks to, by unit id; kept by the caller so it outlives this view. */
    private readonly unitFacings: Map<string, UnitFacing> = new Map(),
  ) {
    this.container = new Container();
    this.container.sortableChildren = true;
    const weatherClock = { now: () => this.animNow(), isPaused: () => this.cameraBusy };
    this.stormWeather = new LoopingWeatherEffect(app, this.container, hexSize, weatherClock, WeatherEffectKind.STORM);
    this.droughtWeather = new LoopingWeatherEffect(app, this.container, hexSize, weatherClock, WeatherEffectKind.DROUGHT);
    this.tornadoWeather = new TornadoEffect(app, this.container, hexSize, weatherClock);
    this.stunEffect = new StunEffect(app, this.container, hexSize, weatherClock);
    this.overlay = new Container();
    this.overlay.sortableChildren = true;
    this.fireEffects = new FireEffects({
      app,
      overlay: this.overlay,
      overlayItems: this.overlayItems,
      getScale: () => this.container.scale.x,
      takeGraphics: () => this.pool.takeGraphics(),
    });
    this.edgeLayer = new EdgeMarkerLayer({
      app,
      hexSize,
      getMap: () => this.map,
      getLocalIndex: () => this.lastLocalIndex,
      isCameraBusy: () => this.cameraBusy,
    });
    this.hpLayer = new HpBarLayer({
      app,
      overlay: () => this.overlay,
      textures: () => this.textures,
      pool: this.pool,
    });
    this.damageBadges = new DamageBadgeLayer({
      app,
      overlay: this.overlay,
      hexSize,
      getMap: () => this.map,
      getTileIndex: () => this.tileIndex,
      getViewport: () => this.viewport,
      getHpLabelHeight: () => this.hpLayer.labelHeight,
      unitTextureTop: (unit, players) => this.unitTextureTop(unit, players),
    });
  }

  /** Adds the edge-marker layer on top of everything (as the first child of
   *  `target`, so real overlays still render above it). */
  attachEdgeLayerTo(target: Container): void {
    this.edgeLayer.attachTo(target);
  }

  destroy(): void {
    this.clearFireEffects();
    this.stopShipBob();
    this.stopBonusBlink();
    if (this.dealTooltip) {
      this.dealTooltip.destroy();
      this.dealTooltip = null;
    }
    if (this.exclamationAnimRemove) {
      this.exclamationAnimRemove();
      this.exclamationAnimRemove = null;
    }
    if (this.stopTutorialMarkers) {
      this.stopTutorialMarkers();
      this.stopTutorialMarkers = null;
    }
    this.tutorialMarkerParts = [];
    this.attackPulseParts = [];
    this.movePulseParts = [];
    this.stopMarkerRevealTick();
    this.markerRevealTimes.clear();
    this.markerRevealEls.clear();
    this.markerRevealSig = '';
    this.stopHexBounce();
    this.stopRubber();
    this.hpLayer.stopTick();
    // Release every village build texture this view still references so the
    // service can destroy them once no tile holds them.
    for (const tv of this.tileViews.values()) {
      if (tv.villageSprite) releaseVillageBuildTexture(tv.villageSprite.texture);
    }
    this.stormWeather.destroy();
    this.stunEffect.destroy();
    this.droughtWeather.destroy();
    this.tornadoWeather.destroy();
    this.container.destroy({ children: true });
    this.overlay.destroy({ children: true });
    this.markerLayer.destroy({ children: true });
    this.badgeLayer.destroy({ children: true });
    this.edgeLayer.destroy();
    this.pool.clear();
    this.tileViews.clear();
    this.granaryFarms.clear();
    this.granaryBounceKeys.clear();
    this.dealAnchors.clear();
    this.overlayItems.length = 0;
    this.hpLayer.clear();
    this.damageBadges.destroy();
    this.glowKey = '';
    this.map = null;
  }

  update(
    map: GameMap,
    players: Player[],
    selection: Selection | null,
    reachableKeys: Set<string>,
    attackableKeys: Set<string>,
    localPlayerIndex: number,
    hiddenUnitIds: Set<string>,
    viewport: Viewport,
    tutorialMarkerKeys: Set<string> = new Set<string>(),
    localTurn = true,
    placementKeys?: Set<string>,
    pickedKey?: string,
    revealHidden = false,
  ): void {
    this.revealHidden = revealHidden;
    if (this.tileViews.size === 0) this.buildTiles(map);
    this.map = map;
    this.viewport = viewport;
    this.lastLocalIndex = localPlayerIndex;
    // Water networks depend on the real map only (unit staging never changes
    // them), so read them from it before swapping in the staged tiles.
    this.waterRouteNeighbors = waterRouteEdges(map);
    this.waterJumps = portWaterClusterJumps(map);
    const baseIndex = tileMapByKey(map);
    if (this.unitOverrides.size > 0 || this.buildingOverrides.size > 0 || this.roadOverrides.size > 0) {
      // Replace only the overridden tiles (a handful) instead of re-keying the
      // whole map; the index is a copy of the cached one patched the same way.
      const tiles = map.tiles.slice();
      const index = new Map(baseIndex);
      const stage = (key: string, patch: (base: MapTile) => Partial<MapTile>): void => {
        const base = index.get(key);
        if (!base) return;
        const staged = { ...base, ...patch(base) };
        tiles[tiles.indexOf(baseIndex.get(key)!)] = staged;
        index.set(key, staged);
      };
      for (const [key, override] of this.unitOverrides) {
        stage(key, (base) => ({ unit: override ? { ...override, q: base.q, r: base.r } : null }));
      }
      for (const [key, override] of this.buildingOverrides) {
        stage(key, () => ({ building: override ? { ...override } : null }));
      }
      for (const [key, roadOwner] of this.roadOverrides) stage(key, () => ({ roadOwner }));
      map = { ...map, tiles };
      this.tileIndex = index;
    } else {
      this.tileIndex = baseIndex;
    }
    const local = players[localPlayerIndex];
    const known = new Set<number>(local ? [local.tribe, ...(local.knownTribes ?? [])] : []);
    this.knownOwners = new Set(players.filter((p) => known.has(p.tribe)).map((p) => p.index));
    // Capture edge markers only make sense on the acting player's own turn.
    this.edgeLayer.container.visible = localTurn;
    const reachableColor = THEME.white;
    this.clearFireEffects();
    this.releaseOverlay();
    this.clearHighlights();
    this.exclamationBobs = [];
    // When zoomed out far enough the hp bars, hp text and village names are too
    // small to read; drop them to keep the map clean.
    const detailHidden = viewport.labelsHidden === true;
    const hpBarSpecs: HpBarSpec[] = [];
    const buildingHpBarSpecs: HpBarSpec[] = [];
    const labels: { tile: MapTile; owner: number; el: Container; world: { x: number; y: number } }[] = [];
    const granaryLabels: { tile: MapTile; owner: number; world: { x: number; y: number } }[] = [];
    const exclamations: { el: Container; world: { x: number; y: number } }[] = [];
    const shipBobs: BobEntry[] = [];
    const bonusBlinks: BonusBlink[] = [];
    const stormCells: { x: number; y: number; key: string }[] = [];
    const stunSpots: StunSpot[] = [];
    const droughtCells: { x: number; y: number; key: string }[] = [];

    for (const tile of map.tiles) {
      const tv = this.tileViews.get(axialKey(tile))!;
      tv.el.visible = tileInView(tile, this.hexSize, viewport);
      const sig = tileSignature(tile, map, localPlayerIndex, hiddenUnitIds, this.knownOwners, this.tileIndex, this.waterRouteNeighbors, players)
        + (this.fireTrailHeld.has(axialKey(tile)) ? 'fh' : '')
        + (this.farmsHeldIdle.has(axialKey(tile)) ? 'fi' : '')
        + (revealHidden && (tile.trap || tile.unit?.isStealthed) ? 'rh' : '');
      if (sig !== tv.signature) {
        tv.signature = sig;
        this.applyTile(tv, tile, players, localPlayerIndex, hiddenUnitIds);
      }
      const p = hexToPixel(tile, this.hexSize);
      const y = p.y - tileElevation(tile, this.hexSize);
      const explored = isExploredFor(tile, localPlayerIndex);
      if (explored) {
        const weatherHere = weatherOverlayAt(map, tile);
        if (weatherHere === WeatherType.STORM) stormCells.push({ x: p.x, y: p.y, key: axialKey(tile) });
        else if (weatherHere === WeatherType.DROUGHT) droughtCells.push({ x: p.x, y: p.y, key: axialKey(tile) });
      }

      if (tile.unit && !hiddenUnitIds.has(tile.unit.id) && explored && !this.concealed(tile.unit, localPlayerIndex)) {
        const unit = tile.unit;
        if (!detailHidden) {
          const center = this.unitTextureTop(unit, players);
          const maxHp = unitMaxHp(unit);
          const hp = this.hpOverrides.get(unit.id) ?? unit.hp;
          const canAct = unit.type === UnitType.PIRATE ? false : unitCanAct(map, tile, unit, players[unit.owner]!);
          const stunned = (unit.stunTurns ?? 0) >= 1;
          if (stunned) stunSpots.push({ key: unit.id, x: p.x, y: y - center + HP_BAR_ANCHOR_OFFSET - (HP_LABEL_UP + STUN_ABOVE_TEXT) / viewport.scale, scale: viewport.scale });
          const raging = berserkerRage(unit) > 0;
          hpBarSpecs.push({
            key: unit.id,
            world: { x: p.x, y: y - center + HP_BAR_ANCHOR_OFFSET },
            hp,
            maxHp,
            label: `${hp}/${maxHp}${raging ? ' rage' : ''}`,
            dim: unit.owner === localPlayerIndex && (!localTurn || !canAct),
            bonus: attackBonus(unit, map),
            defenseBonus: nearOwnTower(map, tile, unit.owner) ? TOWER_AURA_DEFENSE : 0,
            starving: unit.starving === true,
            veteran: unit.veteran === true,
            side: unit.owner === localPlayerIndex ? HpBarSide.OWN : HpBarSide.ENEMY,
          });
        }
        if (unit.type === UnitType.PIRATE || unit.shipLevel !== undefined) {
          const sprite = tv.unitSprite;
          if (sprite) shipBobs.push({ sprite, key: axialKey(tile), baseY: y, periodMs: SHIP_BOB_MS, amplitude: BOB_AMPLITUDE, ship: true });
        }
      }
      // Bonus markers bob like ships, a little faster.
      if (tile.bonus && explored && tv.bonusSprite) {
        shipBobs.push({ sprite: tv.bonusSprite, key: axialKey(tile), baseY: y - BONUS_LIFT, periodMs: BONUS_BOB_MS, amplitude: BOB_AMPLITUDE, ship: false });
        // Each marker flashes on its own phase so they do not all blink at once.
        if (tv.bonusRays) bonusBlinks.push({ sprite: tv.bonusSprite, rays: tv.bonusRays, offsetMs: Math.abs(tile.q * 397 + tile.r * 131) % BONUS_BLINK_PERIOD_MS, filter: null, active: false });
      }
      // Damaged buildings (hp < max) show an hp bar + text like a unit's.
      const building = tile.building;
      if (building && explored && !detailHidden && (this.buildingOverrides.has(axialKey(tile)) || buildingHp(building) < buildingMaxHp(building))) {
        const maxHp = buildingMaxHp(building);
        const bhp = buildingHp(building);
        buildingHpBarSpecs.push({
          key: `building:${tile.q},${tile.r}`,
          world: { x: p.x, y: y - this.hexSize * 0.6 },
          hp: bhp,
          maxHp,
          label: `${bhp}/${maxHp}`,
          dim: false,
          bonus: 0,
          side: tile.ownedBy === null ? HpBarSide.NEUTRAL : tile.ownedBy === localPlayerIndex ? HpBarSide.OWN : HpBarSide.ENEMY,
        });
      }
      // Thorn traps are visible only to their owner (to a spectator: all). `applyTile` owns the trap
      // sprite's texture; here it follows the per-frame detail cutoff, and the
      // red circle stands in for tiles that have no trap texture (the frame is
      // missing from the buildings atlas). The circle is drawn at the item's
      // own origin: applyTransform positions the item at the tile's world
      // coordinates, so drawing at (p.x, y) here would double-offset it.
      if (tv.trapSprite) {
        tv.trapSprite.visible = !detailHidden;
      } else if (this.trapShown(tile, localPlayerIndex) && explored && !detailHidden && !this.textures.trapTexture) {
        const c = this.pool.takeGraphics();
        c.circle(0, 0, 8).fill(0xff2222);
        this.overlay.addChild(c);
        this.overlayItems.push({ el: c, world: { x: p.x, y } });
      }
      if (tile.settlement && tile.settlement.owner !== null && explored && !detailHidden) {
        labels.push({
          tile,
          owner: tile.settlement.owner,
          el: new Container(),
          world: { x: p.x, y: y + this.hexSize * 0.35 + 5 + VILLAGE_LABEL_DROP }
        });
      }
      const kind = tile.building?.kind;
      const hasStockLabel = kind === BuildingKind.GRANARY || kind === BuildingKind.SAWMILL || kind === BuildingKind.MINE;
      // Only your own stock is shown; enemy capacities stay hidden.
      if (hasStockLabel && tile.ownedBy === localPlayerIndex && explored && !detailHidden) {
        granaryLabels.push({ tile, owner: tile.ownedBy, world: { x: p.x, y: y + this.hexSize * 0.35 + 5 - STOCK_LABEL_RAISE - (kind === BuildingKind.MINE ? MINE_LABEL_EXTRA_RAISE : 0) } });
      }
      if (tile.settlement && tile.settlement.captureReady && tile.unit && tile.unit.owner !== tile.settlement.owner && explored) {
        const el = new Container();
        const bob = new Container();
        const tex = this.textures.captureTexture;
        let spriteH = 0;
        if (tex) {
          const sprite = new Sprite(tex);
          const size = this.hexSize * 1.05;
          sprite.anchor.set(0.5, 0.5);
          sprite.width = size;
          sprite.height = size * (tex.height / tex.width);
          spriteH = sprite.height;
          bob.addChild(sprite);
        }
        el.addChild(bob);
        this.exclamationBobs.push(bob);
        // Sit right on top of the unit's hp bar (anchored at y - top + 40) with
        // a 4px gap; the bar's top edge is 11px above its own anchor.
        const hpBarY = y - this.unitTextureTop(tile.unit, players) + 40;
        exclamations.push({ el, world: { x: p.x, y: hpBarY - (-HP_BAR_BOX_TOP + HP_BAR_ICON_GAP + spriteH / 2) / viewport.scale } });
      }
      if (
        tile.settlement &&
        tile.settlement.owner !== null &&
        tile.unit &&
        tile.unit.owner >= 0 &&
        tile.unit.owner !== tile.settlement.owner &&
        explored
      ) {
        this.addFireEffect(p.x, y);
      }
      // A forest, building or bridge set alight by lightning or spreading fire.
      if (tile.fire && explored) this.addFireEffect(p.x, y);
    }

    for (const l of labels) {
      this.addVillageLabel(l.tile, l.owner, l.el, l.world, players);
      this.addUnitMirrorsAround(l.tile);
    }
    for (const g of granaryLabels) {
      this.addBuildingLabel(g.tile, g.owner, g.world, players);
      this.addUnitMirrorsAround(g.tile);
    }
    // HP bars come after village labels so a unit's bar + text always render on
    // top of a village name label on the same tile.
    this.hpLayer.sync([...hpBarSpecs, ...buildingHpBarSpecs]);
    // Capture markers come last so the icon renders above the unit's hp bar and
    // its hp text.
    for (const ex of exclamations) {
      ex.el.position.set(0, 0);
      this.overlay.addChild(ex.el);
      this.overlayItems.push({ el: ex.el, world: ex.world });
    }
    this.stormWeather.set(stormCells);
    this.stunEffect.set(stunSpots);
    this.droughtWeather.set(droughtCells);
    this.tornadoWeather.set(this.tornadoPoints(map, localPlayerIndex));
    this.drawHighlights(map, selection, reachableKeys, attackableKeys, reachableColor, localPlayerIndex, tutorialMarkerKeys, localTurn, placementKeys, pickedKey);
    this.shipBobs = shipBobs;
    this.startShipBob();
    this.bonusBlinks = bonusBlinks;
    this.startBonusBlink();
    this.startExclamationAnimation();
    this.startFireAnimation();
    this.updateSelectedBounce(selection, localPlayerIndex);
    this.bounceChangedGranaries();
    this.updateSelectedGlow(selection, hiddenUnitIds, localPlayerIndex, players);
    this.damageBadges.render(players, localPlayerIndex);
  }

  /** Arm an expected-damage preview from `attacker` (the local selected unit)
   *  against `target` (an enemy standing on a tile). The badges are rendered the
   *  next time `update` runs, so a caller usually arms then triggers a re-render.
   *  The counter-attack badge appears 100ms after the target badge.
   *  `onRender` is called after the delay to trigger the next render pass. */
  showDamagePreview(attacker: Unit, target: MapTile, onRender?: () => void): void {
    this.damageBadges.show(attacker, target, onRender);
  }

  /** Drop the expected-damage preview. Cleared again on the next update. */
  hideDamagePreview(): void {
    this.damageBadges.hide();
  }

  /** Update overlay badge positions to follow the camera. Called every frame
   *  from applyTransform so badges track world-anchored positions without
   *  being affected by zoom scaling. */
  syncBadgePositions(pan: { x: number; y: number }, scale: number): void {
    this.damageBadges.syncPositions(pan, scale);
  }

  /** Reveal state for move/attack markers: tile key -> start time at which the
   *  marker may appear (now, or the end of a running move animation). */
  private markerRevealTimes = new Map<string, number>();
  /** Anim-clock time before which newly-drawn move/attack markers stay hidden
   *  (set while a unit's move animation is running, so post-move markers wait
   *  for the mover to arrive before appearing). 0 = no deferral. */
  private markerDeferUntil = 0;
  /** Deferred marker graphics still waiting to flip on, keyed by tile key. */
  private markerRevealEls = new Map<string, Graphics>();
  private markerRevealRemove: (() => void) | null = null;
  /** Signature of the marker key set that the current reveal times belong to;
   *  when the selection changes we reset the reveal times. */
  private markerRevealSig = '';

  /** Starts (or reuses) a ticker that flips on any deferred marker once its
   *  reveal time passes. Stops itself once no marker is still waiting. */
  private ensureMarkerRevealTick(): void {
    if (this.markerRevealRemove) return;
    if (this.markerRevealEls.size === 0) return;
    const fn = (): void => {
      if (this.cameraBusy) return;
      const now = this.animNow();
      for (const [key, g] of this.markerRevealEls) {
        if (g.destroyed) continue;
        const start = this.markerRevealTimes.get(key);
        if (start !== undefined && now >= start) {
          g.alpha = 1;
          this.markerRevealEls.delete(key);
        }
      }
      if (this.markerRevealEls.size === 0) this.stopMarkerRevealTick();
    };
    const remover = (): void => {
      this.app.ticker.remove(fn);
    };
    this.app.ticker.add(fn);
    this.markerRevealRemove = remover;
  }

  private stopMarkerRevealTick(): void {
    if (this.markerRevealRemove) {
      const fn = this.markerRevealRemove;
      this.markerRevealRemove = null;
      fn();
    }
  }

  /** Reveals a marker all at once: full opacity immediately when due, hidden
   *  while a move animation is running (`markerDeferUntil` in the future) and
   *  flipped on by the reveal tick once the mover arrives. */
  private revealMarker(key: string, g: Graphics): void {
    if (!this.markerRevealTimes.has(key)) {
      this.markerRevealTimes.set(key, Math.max(this.animNow(), this.markerDeferUntil));
    }
    const start = this.markerRevealTimes.get(key)!;
    if (this.animNow() >= start) {
      g.alpha = 1;
    } else {
      g.alpha = 0;
      this.markerRevealEls.set(key, g);
    }
  }

  /** Defer any marker revealed from now for `ms` (a unit move animation runs
   *  for that long), so attackable/reachable markers that only exist after the
   *  mover arrives wait for the animation to complete before appearing. */
  deferNewMarkers(ms: number): void {
    this.markerDeferUntil = Math.max(this.markerDeferUntil, this.animNow() + ms);
  }


  setViewport(viewport: Viewport): void {
    this.viewport = viewport;
    if (!this.map) return;
    for (const key of this.dealAnchors.keys()) this.layoutDealCircles(key, viewport);
    for (const [key, tv] of this.tileViews) {
      const tile = this.tileIndex.get(key);
      if (tile) tv.el.visible = tileInView(tile, this.hexSize, viewport);
    }
  }

  /** Tiles for the given keys in map order (the order a full-map scan would
   *  visit them), without touching the other tiles. Unknown keys are skipped. */
  private tilesForKeys(keys: Set<string>): MapTile[] {
    const out: MapTile[] = [];
    for (const key of keys) {
      const tile = this.tileIndex.get(key);
      if (tile) out.push(tile);
    }
    if (out.length > 1) out.sort((a, b) => (this.tileOrder.get(axialKey(a)) ?? 0) - (this.tileOrder.get(axialKey(b)) ?? 0));
    return out;
  }

  private buildTiles(map: GameMap): void {
    this.tileOrder = new Map(map.tiles.map((t, i) => [axialKey(t), i] as const));
    const sorted = [...map.tiles].sort((a, b) => compareTileY(a, b, this.hexSize));
    for (const tile of sorted) {
      const p = hexToPixel(tile, this.hexSize);
      const el = new Container();

      const terrainTex = this.textures.tileTextures.get(axialKey(tile))!;
      const terrainSprite = new Sprite(terrainTex.texture);
      terrainSprite.anchor.set(0.5, terrainTex.anchorY);
      terrainSprite.scale.set(this.spriteScale);
      terrainSprite.position.set(p.x, p.y);
      terrainSprite.zIndex = 0;
      el.addChild(terrainSprite);

      const fogTex = this.textures.fogTextures.get(axialKey(tile))!;
      const fogSprite = new Sprite(fogTex.texture);
      fogSprite.anchor.set(0.5, fogTex.anchorY);
      fogSprite.scale.set(this.spriteScale);
      fogSprite.visible = false;
      fogSprite.position.set(p.x, p.y);
      fogSprite.zIndex = 1;
      el.addChild(fogSprite);

      const territory = new Graphics();
      territory.zIndex = 2;
      el.addChild(territory);

      el.sortableChildren = true;

      this.tileViews.set(axialKey(tile), {
        el,
        terrainSprite,
        fogSprite,
        villageSprite: null,
        wallSprite: null,
        buildingSprite: null,
        bridgeSprite: null,
        bonusSprite: null,
        bonusRays: null,
        bottleSprite: null,
        unitSprite: null,
        trapSprite: null,
        glowSprite: null,
        territory,
        weatherOverlay: null,
        fireTrailSprite: null,
        roadGraphics: null,
        dealCircles: null,
        signature: '',
      });
      this.container.addChild(el);
    }
  }

  private applyTile(tv: TileView, tile: MapTile, players: Player[], localPlayerIndex: number, hiddenUnitIds: Set<string>): void {
    const explored = isExploredFor(tile, localPlayerIndex);
    const p = hexToPixel(tile, this.hexSize);
    const y = p.y - tileElevation(tile, this.hexSize);

    tv.terrainSprite.visible = explored;
    tv.fogSprite.visible = !explored;

    const prevVillageTexture = tv.villageSprite ? tv.villageSprite.texture : null;
    const village = villageTextureFor(
      tile.settlement,
      this.textures,
      villageOwnerTribe(tile.settlement, players),
      this.textures.villageBuilds,
    );
    this.syncSprite(tv, 'villageSprite', village.texture, p.x, y - 2, village.anchorY);
    // The previous baked composite texture is no longer used by this tile;
    // acquire the new one before releasing the old so a texture that serves
    // several tiles stays alive until the last one lets it go.
    if (village.texture && village.texture !== prevVillageTexture) acquireVillageBuildTexture(village.texture);
    if (prevVillageTexture && prevVillageTexture !== village.texture) releaseVillageBuildTexture(prevVillageTexture);
    if (tv.villageSprite) tv.villageSprite.visible = explored;
    const wallTex = tile.settlement?.wall ? this.textures.wallTexture : null;
    this.syncSprite(tv, 'wallSprite', wallTex?.texture ?? null, p.x, y - 2, wallTex?.anchorY ?? 0.5);
    if (tv.wallSprite) tv.wallSprite.visible = explored;

    const tileKey = axialKey(tile);
    if (explored && tile.building?.kind === BuildingKind.GRANARY) {
      const farms = granaryFarmCount(this.map!, tile);
      const prevFarms = this.granaryFarms.get(tileKey);
      this.granaryFarms.set(tileKey, farms);
      if (prevFarms !== undefined && prevFarms !== farms) this.granaryBounceKeys.add(tileKey);
    } else {
      this.granaryFarms.delete(tileKey);
    }

    const buildingIsPort = tile.building !== null && tile.building.kind === BuildingKind.PORT;
    const buildingTileTex = tile.building !== null && !buildingIsPort ? this.buildingTexture(tile, players) : null;
    const portTex = buildingIsPort ? this.portTileTexture(tile) : null;
    this.syncSprite(tv, 'buildingSprite', tile.building
      ? buildingIsPort
        ? portTex!.texture
        : buildingTileTex!.texture
      : null, p.x, y, buildingIsPort ? portTex!.anchorY : buildingTileTex?.anchorY ?? 0.5);
    if (tv.buildingSprite) {
      tv.buildingSprite.visible = explored;
    }

    const bridge = tile.bridge;
    const bridgeTex = !bridge ? null : bridge.half ? this.textures.stoneBridgeTextures?.[bridge.half][bridge.dir] : this.textures.bridgeTextures[bridge.dir];
    this.syncSprite(tv, 'bridgeSprite', bridgeTex ? bridgeTex.texture : null, p.x, this.bridgeSpriteY(tile, y), bridgeTex?.anchorY ?? 0.5);
    if (tv.bridgeSprite) tv.bridgeSprite.visible = explored;

    this.drawTileTerritory(tv.territory, tile, players, explored);
    tv.territory.visible = explored;
    this.syncWeatherOverlay(tv, tile, explored, p.x, y);
    this.syncFireTrail(tv, tile, explored, p.x, y);

    this.drawRoad(tv, tile, explored);

    const bonusTex = tile.bonus ? this.textures.bonusTexture : null;
    this.syncSprite(tv, 'bonusSprite', bonusTex ? bonusTex.texture : null, p.x, y - BONUS_LIFT, bonusTex?.anchorY ?? 0.5);
    if (tv.bonusSprite) tv.bonusSprite.visible = explored;
    if (tile.bonus && explored && tv.bonusSprite) {
      if (!tv.bonusRays) {
        tv.bonusRays = new Graphics();
        tv.bonusRays.eventMode = 'none';
        tv.bonusRays.zIndex = 8.5;
        tv.el.addChild(tv.bonusRays);
      }
    } else if (tv.bonusRays) {
      tv.el.removeChild(tv.bonusRays);
      tv.bonusRays.destroy();
      tv.bonusRays = null;
    }

    const bottleVisible = explored && !!tile.bottle;
    this.syncSprite(tv, 'bottleSprite', bottleVisible ? this.textures.bottleTexture.texture : null, p.x, y, this.textures.bottleTexture.anchorY);
    if (tv.bottleSprite) tv.bottleSprite.visible = bottleVisible;

    // A thorn trap is only drawn for its owner and spectators; `update` hides the sprite when
    // the tile is unexplored or the view is zoomed out past the detail cutoff.
    const trapTex = this.textures.trapTexture;
    this.syncSprite(tv, 'trapSprite', this.trapShown(tile, localPlayerIndex) ? trapTex?.texture ?? null : null, p.x, y, trapTex?.anchorY ?? 0.5);

    const isShipUnit = tile.unit !== null && tile.unit.shipLevel !== undefined;
    const isPirateUnit = tile.unit !== null && tile.unit.type === UnitType.PIRATE;
    const tribe = tile.unit ? players[tile.unit.owner]?.tribe : undefined;
    const unitTex = tile.unit
      ? isPirateUnit
        ? this.textures.pirateTexture
        : isShipUnit
          ? (this.textures.shipTextures[tribe!]?.[tile.unit.shipLevel ?? 1] ?? null)
          : (this.textures.unitTextures[tribe!]?.[tile.unit.type] ?? null)
      : null;
    const unitTexture = unitTex?.texture ?? null;
    const unitAnchorY = unitTex?.anchorY ?? 0.5;
    this.syncSprite(tv, 'unitSprite', unitTexture, p.x, y, unitAnchorY);
    if (tv.unitSprite) {
      const hiddenStealth = tile.unit !== null && this.concealed(tile.unit, localPlayerIndex);
      tv.unitSprite.visible = explored && !(tile.unit && hiddenUnitIds.has(tile.unit.id)) && !hiddenStealth;
      // Whoever may see a stealthed stalker sees it slightly dimmed.
      tv.unitSprite.alpha = tile.unit?.isStealthed === true ? 0.6 : 1;
      if (tile.unit) {
        // A staged combat unit (`stage:<id>`) keeps the real unit's facing.
        const realId = tile.unit.id.startsWith('stage:') ? tile.unit.id.slice('stage:'.length) : tile.unit.id;
        this.faceUnitSprite(tv.unitSprite, this.unitFacing(realId));
      }
    }

    this.syncDealCircles(tv, tile, players, explored, hiddenUnitIds);
  }

  /** Draws a row of 8px dots above the pirate, one per active deal, colored in
   *  the paid tribe's color. Each dot is interactive and shows a tooltip
   *  naming the tribe the deal protects. */
  private syncDealCircles(tv: TileView, tile: MapTile, players: Player[], explored: boolean, hiddenUnitIds: Set<string>): void {
    const unit = tile.unit;
    const paidBy = unit?.paidBy ?? [];
    const shouldDraw = unit !== null && unit.type === UnitType.PIRATE && explored && !(hiddenUnitIds.has(unit.id)) && paidBy.length > 0;
    if (!shouldDraw) {
      if (tv.dealCircles) {
        tv.el.removeChild(tv.dealCircles);
        tv.dealCircles.destroy({ children: true });
        tv.dealCircles = null;
        this.dealAnchors.delete(axialKey(tile));
      }
      return;
    }
    if (!this.dealTooltip) {
      this.dealTooltip = new Tooltip(this.app);
      this.app.stage.addChild(this.dealTooltip.el);
    }
    if (!tv.dealCircles) {
      tv.dealCircles = new Container();
      tv.dealCircles.eventMode = 'static';
      tv.dealCircles.zIndex = 9;
      tv.el.addChild(tv.dealCircles);
    } else {
      tv.dealCircles.removeChildren().forEach((c) => c.destroy({ children: true }));
    }
    const p = hexToPixel(tile, this.hexSize);
    const y = p.y - tileElevation(tile, this.hexSize);
    const top = this.unitTextureTop(unit, players);
    let x = 0;
    for (const ownerIndex of paidBy) {
      const holder = new Container();
      holder.eventMode = 'static';
      holder.hitArea = new Circle(PIRATE_DEAL_DOT / 2, PIRATE_DEAL_DOT / 2, PIRATE_DEAL_DOT / 2);
      holder.position.set(x, 0);
      const tribe = players[ownerIndex] ? TRIBES.find((trib) => trib.id === players[ownerIndex]!.tribe) : undefined;
      const g = new Graphics();
      g.circle(PIRATE_DEAL_DOT / 2, PIRATE_DEAL_DOT / 2, PIRATE_DEAL_DOT / 2).fill(tribe?.color ?? PIRATE_COLOR);
      holder.addChild(g);
      const player = players[ownerIndex];
      if (player && tribe) {
        holder.on('pointerover', () => this.showDealTooltip(holder, tribe.name));
        holder.on('pointerout', () => this.dealTooltip?.hide());
      }
      tv.dealCircles.addChild(holder);
      x += PIRATE_DEAL_DOT + PIRATE_DEAL_GAP;
    }
    this.dealAnchors.set(axialKey(tile), {
      x: p.x,
      y: y - top + HP_BAR_ANCHOR_OFFSET,
      rowW: x - PIRATE_DEAL_GAP,
    });
    if (this.viewport) this.layoutDealCircles(axialKey(tile), this.viewport);
  }

  /** Compensates the camera zoom so a pirate-deal dot row keeps a constant
   *  on-screen size, centered directly below the unit's hp bar. */
  private layoutDealCircles(key: string, viewport: Viewport): void {
    const anchor = this.dealAnchors.get(key);
    const tv = this.tileViews.get(key);
    if (!anchor || !tv?.dealCircles) return;
    const s = viewport.scale > 0 ? viewport.scale : 1;
    tv.dealCircles.scale.set(1 / s, 1 / s);
    tv.dealCircles.position.set(anchor.x - anchor.rowW / (2 * s), anchor.y + PIRATE_DEAL_HPBAR_GAP / s);
  }

  private showDealTooltip(target: Container, tribeName: string): void {
    if (!this.dealTooltip) return;
    this.dealTooltip.showFor(target, '', t('hud.pirateDealWith', { tribe: tribeName }));
  }

  /** Y for a bridge sprite: the deck rides at the height of the lower of the
   *  two coasts it spans, so it visually meets (not floats above) its shores. */
  private bridgeSpriteY(tile: MapTile, fallbackY: number): number {
    let min: number | null = null;
    for (const shore of bridgeShores(tile)) {
      const n = this.tileIndex.get(axialKey(shore));
      if (!n) continue;
      const e = tileElevation(n, this.hexSize);
      if (min === null || e < min) min = e;
    }
    return min === null ? fallbackY : fallbackY - min;
  }

  /** Whether a stealthed unit is hidden from the viewer: from everyone but its owner and a spectator. */
  private concealed(unit: Unit, localPlayerIndex: number): boolean {
    return !this.revealHidden && unit.owner !== localPlayerIndex && unit.isStealthed === true;
  }

  /** Whether the viewer sees the trap on `tile`: its owner and a spectator do. */
  private trapShown(tile: MapTile, localPlayerIndex: number): boolean {
    return !!tile.trap && (this.revealHidden || tile.trap.owner === localPlayerIndex);
  }

  /** The side a unit looks to: its last move or strike, right before any. */
  unitFacing(unitId: string): UnitFacing {
    return this.unitFacings.get(unitId) ?? UnitFacing.RIGHT;
  }

  /** Turns a unit sprite left (flipped) or right (as drawn). */
  private faceUnitSprite(sprite: Sprite, facing: UnitFacing): void {
    sprite.scale.set(this.spriteScale * (facing === UnitFacing.LEFT ? -1 : 1), this.spriteScale);
    // A running hop must not put the old side back when it ends.
    if (this.rubberRest?.sprite === sprite) this.rubberRest.sx = sprite.scale.x;
  }

  setUnitFacing(unitId: string, facing: UnitFacing): void {
    this.unitFacings.set(unitId, facing);
    if (!this.map) return;
    const tile = this.map.tiles.find((t) => t.unit?.id === unitId);
    if (!tile) return;
    const sprite = this.tileViews.get(axialKey(tile))?.unitSprite;
    if (sprite) {
      this.faceUnitSprite(sprite, facing);
      this.syncGlowSprite(axialKey(tile));
    }
  }

  /** Flips the sprite currently drawn on a tile without changing the stored
   * facing (used to keep staged combat sprites oriented while they animate). */
  faceUnitAtKey(key: string, facing: UnitFacing): void {
    const sprite = this.tileViews.get(key)?.unitSprite;
    if (sprite) {
      this.faceUnitSprite(sprite, facing);
      this.syncGlowSprite(key);
    }
  }

  private drawRoad(tv: TileView, tile: MapTile, explored: boolean): void {
    const isPort = tile.building?.kind === BuildingKind.PORT;
    // Ports are road nodes in the game logic (roads connect up to their tile
    // edge), but the port cell itself never shows a road: no road strokes are
    // drawn from its centre.
    // A village is a road node: its cell shows the strips of the roads that reach it, under the village sprite.
    const isVillage = tile.settlement !== null && tile.settlement.owner !== null;
    const owner = isVillage ? tile.settlement!.owner : tile.roadOwner;
    const isBridge = tile.bridge !== undefined && tile.bridge !== null;
    const p = hexToPixel(tile, this.hexSize);
    const edgeMidY = (seg: { ay: number; by: number }): number =>
      (seg.ay + seg.by) / 2 - tileElevation(tile, this.hexSize);

    const roadOn = (t?: MapTile): boolean => t !== undefined && hasRoad(t);
    const roadEdges: { x: number; y: number; edge: number; stone: boolean; far?: { x: number; y: number } }[] = [];
    if (owner !== undefined && owner !== null && !isBridge && !isPort && explored) {
      for (let e = 0; e < 6; e++) {
        const n = this.tileIndex.get(axialKey(hexEdgeNeighbor(tile, e)));
        // Roads of any owner connect (a captured village keeps its ex-foreign roads).
        const connected = isVillage
          ? roadOn(n)
          : roadOn(n) ||
            (n?.settlement && n.settlement.owner !== null) ||
            (n?.building && n.building.kind === BuildingKind.PORT && n.ownedBy !== null);
        if (!connected) continue;
        const seg = hexEdge(tile, e, this.hexSize);
        // A port or bridge cell draws no road itself: the strip runs on through the
        // shared edge to its centre (a stone bridge is a road by itself).
        const joint = n && ((n.bridge && !n.bridge.half) || n.building?.kind === BuildingKind.PORT);
        const np = joint ? hexToPixel(n, this.hexSize) : null;
        roadEdges.push({
          x: (seg.ax + seg.bx) / 2,
          y: edgeMidY(seg),
          edge: e,
          // A village cell continues the road that reaches it.
          stone: isStoneRoad(isVillage ? n! : tile),
          far: np && n ? { x: np.x, y: np.y - tileElevation(n, this.hexSize) } : undefined,
        });
      }
    }

    const waterEdges: { x: number; y: number; edge: number }[] = [];
    if (explored && this.waterRouteNeighbors.has(axialKey(tile))) {
      const route = this.waterRouteNeighbors.get(axialKey(tile))!;
      for (let e = 0; e < 6; e++) {
        if (!route.includes(axialKey(hexEdgeNeighbor(tile, e)))) continue;
        const seg = hexEdge(tile, e, this.hexSize);
        waterEdges.push({ x: (seg.ax + seg.bx) / 2, y: edgeMidY(seg), edge: e });
      }
    }

    if (roadEdges.length === 0 && waterEdges.length === 0) {
      if (tv.roadGraphics) {
        tv.el.removeChild(tv.roadGraphics);
        tv.roadGraphics.destroy();
        tv.roadGraphics = null;
      }
      return;
    }
    if (!tv.roadGraphics) {
      tv.roadGraphics = new Graphics();
      tv.el.addChild(tv.roadGraphics);
    }
    // Above the village sprite (3) on plain road cells, below it on a village cell.
    tv.roadGraphics.zIndex = isVillage ? 2.8 : 6;
    const g = tv.roadGraphics;
    g.clear();
    const cy = p.y - tileElevation(tile, this.hexSize);
    // Roads render like the village borders: a 4px-wide strip from the hex
    // edge midpoint to the tile centre, filled with the repeating dots texture
    // tinted to the road colour.
    const dots = this.ensureDotsTileTexture();
    const drawStrip = (ex: number, ey: number, edge: number, color: number, halfW = ROAD_HALF_WIDTH): void => {
      const outline = roadStripOutline(ex, ey, p.x, cy, halfW, { q: tile.q, r: tile.r, edge });
      drawOutline(outline, color);
    };
    const drawOutline = (outline: number[], color: number): void => {
      if (dots) g.poly(outline).fill({ texture: dots, color, textureSpace: 'global' });
      else g.poly(outline).fill(color);
    };
    for (const e of roadEdges) {
      const from = e.far ?? e;
      if (e.stone) drawStrip(from.x, from.y, e.edge, THEME.map.stoneRoad, STONE_ROAD_HALF_WIDTH);
      else drawStrip(from.x, from.y, e.edge, THEME.map.road);
    }
    for (const e of waterEdges) drawStrip(e.x, e.y, e.edge, THEME.map.waterRoad);
  }

  private farmTileTexture(look: FarmLook): TileTexture {
    switch (look) {
      case FarmLook.IDLE:
        // Pre-baked black and white.
        return this.textures.farmIdleTexture;
      case FarmLook.RICH:
        return this.textures.farmAgronomyTexture;
      default:
        return this.textures.farmTexture;
    }
  }

  /** Sprite texture of a non-port building. */
  private buildingTexture(tile: MapTile, players: Player[]): TileTexture {
    const b = tile.building!;
    const tx = this.textures;
    switch (b.kind) {
      case BuildingKind.SAWMILL:
        return tx.sawmillTexture;
      case BuildingKind.FARM:
        return this.farmTileTexture(this.farmsHeldIdle.has(axialKey(tile)) ? FarmLook.IDLE : farmLook(this.map!, tile, players));
      case BuildingKind.GRANARY:
        return tx.granaryTextures[granaryFarmCount(this.map!, tile)]!;
      case BuildingKind.TEMPLE:
        return tx.templeTextures[b.level as 1 | 2 | 3 | 4];
      case BuildingKind.FOREST_TEMPLE:
        return tx.forestTempleTextures[b.level as 1 | 2 | 3 | 4];
      case BuildingKind.UNIVERSITY:
        return tx.universityTexture ?? tx.mineTexture;
      case BuildingKind.TOWER:
        return tx.towerTexture ?? tx.mineTexture;
      default:
        return tx.mineTexture;
    }
  }

  private portTileTexture(tile: MapTile): TileTexture {
    if (tile.ownedBy === null) return { texture: this.textures.freePortTexture, anchorY: 0.5 };
    const dir = portDirection(this.map!, tile);
    return this.textures.portTextures[dir ?? PortDirection.E];
  }

  private syncSprite(
    tv: TileView,
    kind: 'villageSprite' | 'wallSprite' | 'buildingSprite' | 'bridgeSprite' | 'bonusSprite' | 'bottleSprite' | 'unitSprite' | 'trapSprite',
    texture: Texture | null,
    x: number,
    y: number,
    anchorY = 0.5,
  ): void {
    const zIndex = kind === 'unitSprite' ? 7 : kind === 'buildingSprite' || kind === 'bridgeSprite' ? 5 : kind === 'trapSprite' ? 6 : kind === 'wallSprite' ? 4 : kind === 'bonusSprite' || kind === 'bottleSprite' ? 8 : 3;
    const current = tv[kind];
    if (texture && !current) {
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5, anchorY);
      // The bonus diamond is baked BONUS_BAKE_SCALE times larger than its on-map size.
      sprite.scale.set(kind === 'bonusSprite' ? this.spriteScale / BONUS_BAKE_SCALE : this.spriteScale);
      sprite.position.set(x, y);
      sprite.zIndex = zIndex;
      tv.el.addChild(sprite);
      tv[kind] = sprite;
    } else if (texture && current) {
      if (current.texture !== texture) {
        current.texture = texture;
        current.anchor.set(0.5, anchorY);
      }
      current.position.set(x, y);
    } else if (current) {
      tv.el.removeChild(current);
      current.destroy();
      tv[kind] = null;
    }
  }

  /** The storm or drought texture over an explored tile inside one: the same
   *  tile frame as the terrain art, anchored on the middle of the top face. It is
   *  removed again when the weather ends or leaves the tile. */
  private syncWeatherOverlay(tv: TileView, tile: MapTile, explored: boolean, x: number, y: number): void {
    const type = explored && this.map ? weatherOverlayAt(this.map, tile) : null;
    const texture = type ? (this.textures.weatherOverlays?.[type] ?? null) : null;
    if (!texture) {
      if (tv.weatherOverlay) {
        tv.el.removeChild(tv.weatherOverlay);
        tv.weatherOverlay.destroy();
        tv.weatherOverlay = null;
      }
      return;
    }
    if (!tv.weatherOverlay || tv.weatherOverlay.destroyed) {
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5, IMAGE_HEX_CENTER_Y / IMAGE_H);
      sprite.scale.set((Math.sqrt(3) * this.hexSize) / IMAGE_HEX_W);
      // Above the terrain and the territory border, under villages, buildings and units.
      sprite.zIndex = 2.5;
      sprite.eventMode = 'none';
      tv.el.addChild(sprite);
      tv.weatherOverlay = sprite;
    } else if (tv.weatherOverlay.texture !== texture) {
      tv.weatherOverlay.texture = texture;
    }
    tv.weatherOverlay.position.set(x, y);
  }

  /** Tiles whose fire trail waits for their new terrain texture (a burnt-down forest still draws as a forest until the rebake). */
  private fireTrailHeld = new Set<string>();

  holdFireTrail(tiles: Axial[]): void {
    for (const t of tiles) this.fireTrailHeld.add(axialKey(t));
  }

  releaseFireTrail(): void {
    this.fireTrailHeld.clear();
  }

  /** The fire-trail art over the terrain (under fog, territory and everything built); gone once the tile is built on. */
  private syncFireTrail(tv: TileView, tile: MapTile, explored: boolean, x: number, y: number): void {
    const texture = explored && tile.fireTrail && !tile.building && !this.fireTrailHeld.has(axialKey(tile)) ? (this.textures.fireTrailTexture ?? null) : null;
    if (!texture) {
      if (tv.fireTrailSprite) {
        tv.el.removeChild(tv.fireTrailSprite);
        tv.fireTrailSprite.destroy();
        tv.fireTrailSprite = null;
      }
      return;
    }
    if (!tv.fireTrailSprite || tv.fireTrailSprite.destroyed) {
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5, IMAGE_HEX_CENTER_Y / IMAGE_H);
      sprite.scale.set((Math.sqrt(3) * this.hexSize) / IMAGE_HEX_W);
      sprite.zIndex = 0.5;
      sprite.eventMode = 'none';
      tv.el.addChild(sprite);
      tv.fireTrailSprite = sprite;
    }
    tv.fireTrailSprite.position.set(x, y);
  }

  private drawTileTerritory(g: Graphics, tile: MapTile, players: Player[], explored: boolean): void {
    g.clear();
    if (!explored || tile.ownedBy === null) return;
    const owner = tile.ownedBy;
    const tribe = tribeById(players[owner]!.tribe)!;
    const color = territoryColor(tribe, this.knownOwners.has(owner));
    const dots = this.ensureDotsTileTexture();
    const p = hexToPixel(tile, this.hexSize);
    const elev = tileElevation(tile, this.hexSize);
    const cx = p.x;
    const cy = p.y - elev;
    const insetFor = (x: number): number => (Math.abs(x - cx) < 0.5 ? 6 : 8);
    for (let e = 0; e < 6; e++) {
      const neighbor = this.tileIndex.get(axialKey(hexEdgeNeighbor(tile, e)));
      if (neighbor && neighbor.ownedBy === owner) continue;
      const seg = hexEdge(tile, e, this.hexSize);
      const ax = seg.ax;
      const ay = seg.ay - elev;
      const bx = seg.bx;
      const by = seg.by - elev;
      const axIn = ax - ((ax - cx) / (Math.hypot(ax - cx, ay - cy) || 1)) * insetFor(ax);
      const ayIn = ay - ((ay - cy) / (Math.hypot(ax - cx, ay - cy) || 1)) * insetFor(ax);
      const bxIn = bx - ((bx - cx) / (Math.hypot(bx - cx, by - cy) || 1)) * insetFor(bx);
      const byIn = by - ((by - cy) / (Math.hypot(bx - cx, by - cy) || 1)) * insetFor(bx);
      // Village-border tiles: a repeating dots texture at its original size and
      // aspect, tinted to the tribe color (falls back to the solid color while
      // the atlas is unavailable). `textureSpace: 'global'` maps 1 texture
      // pixel to 1 local unit, so the pattern tiles without stretching.
      const quad = [ax, ay, bx, by, bxIn, byIn, axIn, ayIn];
      if (dots) g.poly(quad).fill({ texture: dots, color, textureSpace: 'global' });
      else g.poly(quad).fill(color);
    }
  }

  /** Repeat-wrapping `dots-32` checkerboard used for village-border tiles and
   *  roads, tinted per tribe, at a quarter of the atlas size (the dots render
   *  2x smaller). Painted directly so the dots stay crisp; the atlas frame is
   *  only used as a gate (available art). Null until the atlas is loaded (or in
   *  headless environments). */
  private ensureDotsTileTexture(): Texture | null {
    if (this.dotsTileTexture) return this.dotsTileTexture;
    const frame = icons32FrameTexture('dots-32');
    if (!frame) return null;
    try {
      const resource = (frame.source as { resource?: unknown }).resource;
      const rect = frame.frame;
      if (!resource || !rect || rect.width <= 0 || typeof document === 'undefined') return null;
      const scale = 0.25;
      const w = Math.max(1, Math.round(rect.width * scale));
      const h = Math.max(1, Math.round(rect.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      // Paint the `dots-32` checkerboard in single-pixel steps at the target
      // resolution instead of downscaling the atlas frame through the browser:
      // canvas drawImage smoothing (imageSmoothingEnabled) is not honoured
      // everywhere, and a downscale turns a hard checkerboard into soft gray
      // fringe. Nearest-pixel painting keeps the border dots crisp.
      const half = Math.max(1, Math.round(8 * scale));
      ctx.fillStyle = '#ffffff';
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if ((Math.floor(x / half) + Math.floor(y / half)) % 2 === 0) ctx.fillRect(x, y, 1, 1);
        }
      }
      const source = new ImageSource({ resource: canvas, addressMode: 'repeat' });
      this.dotsTileTexture = new Texture({ source });
    } catch {
      return null;
    }
    return this.dotsTileTexture;
  }

  private drawHighlights(
    map: GameMap,
    selection: Selection | null,
    reachableKeys: Set<string>,
    attackableKeys: Set<string>,
    reachableColor: number,
    localPlayerIndex: number,
    tutorialMarkerKeys: Set<string> = new Set<string>(),
    localTurn = true,
    placementKeys?: Set<string>,
    pickedKey?: string,
  ): void {
    this.tutorialMarkerParts = [];
    this.attackPulseParts = [];
    this.movePulseParts = [];
    const selectedKey = selection ? axialKey(selection) : '';
    // When the reachable/attackable key set changes (new selection), reset the
    // marker reveal times so the new set appears from the start.
    const markerKeys = [...reachableKeys.values()].sort().join(',') + '|' + [...attackableKeys.values()].sort().join(',') + '|' + selectedKey;
    if (markerKeys !== this.markerRevealSig) {
      this.markerRevealSig = markerKeys;
      this.markerRevealTimes.clear();
    }
    const dotRadius = this.hexSize * 0.16;
    const markerTileKeys = new Set<string>([...reachableKeys, ...attackableKeys]);
    if (selectedKey) markerTileKeys.add(selectedKey);
    for (const tile of this.tilesForKeys(markerTileKeys)) {
      const key = axialKey(tile);
      // A cell picked with the keyboard gets the yellow placement marker instead of its move/attack one.
      if (placementKeys?.has(key) && key !== selectedKey) continue;
      const y = hexToPixel(tile, this.hexSize).y - tileElevation(tile, this.hexSize);
      if (reachableKeys.has(key) && key !== selectedKey) {
        const p = hexToPixel(tile, this.hexSize);
        const dot = this.pool.takeGraphics();
        this.drawMarkerShape(dot, p.x, y, dotRadius, reachableColor);
        this.markerLayer.addChild(dot);
        this.highlights.push(dot);
        this.movePulseParts.push({ g: dot, x: p.x, y, base: dotRadius, color: reachableColor });
        this.revealMarker(key, dot);
        continue;
      }
      if (key !== selectedKey && !attackableKeys.has(key)) continue;
      const corners = hexCorners(tile, this.hexSize).map((c) => ({
        x: c.x,
        y: c.y - tileElevation(tile, this.hexSize)
      }));
      const isSelected = key === selectedKey;
      if (isSelected) {
        if (localTurn && isExploredFor(tile, localPlayerIndex)) {
          this.addStaticSelectedBorder(key, corners);
        }
        continue;
      }
      // Attackable targets: a pulsing red circle at the hex centre.
      const p = hexToPixel(tile, this.hexSize);
      const attackDot = this.pool.takeGraphics();
      this.attackPulseParts.push({ g: attackDot, x: p.x, y, base: dotRadius });
      this.revealMarker(key, attackDot);
      this.markerLayer.addChild(attackDot);
      this.highlights.push(attackDot);
      // A village unit is drawn by its overlay mirror, which sits above the
      // marker layer: draw the marker again in the overlay right above the
      // mirror so it is never covered by the unit, and hide the layer copy.
      if (this.mirroredKeys.has(key)) {
        attackDot.visible = false;
        this.addAttackProxy(key, p.x, y, dotRadius);
      }
    }
    this.startAttackPulse();
    this.startMovePulse();
    this.ensureMarkerRevealTick();
    // Last, so the tutorial border lies above the black selection border.
    for (const tile of this.tilesForKeys(tutorialMarkerKeys)) {
      const corners = hexCorners(tile, this.hexSize).map((c) => ({
        x: c.x,
        y: c.y - tileElevation(tile, this.hexSize),
      }));
      const parts = this.addPulseBorder(axialKey(tile), corners, THEME.highlight);
      for (const p of parts) this.tutorialMarkerParts.push(p);
      // On the selected hex the border bounces together with the black one.
      if (axialKey(tile) === selectedKey) {
        this.selectedBorderParts.push(...parts.map((p) => ({ g: p.g, baseY: p.g.position.y })));
      }
    }
    this.startTutorialPulse();
    if (placementKeys) {
      for (const tile of this.tilesForKeys(placementKeys)) {
        const p = hexToPixel(tile, this.hexSize);
        const y = p.y - tileElevation(tile, this.hexSize);
        const dot = this.pool.takeGraphics();
        const key = axialKey(tile);
        // With a keyboard cursor on one of the cells, the others are dimmed so the cursor stands out.
        const dimmed = pickedKey !== undefined && key !== pickedKey;
        this.drawMarkerShape(dot, p.x, y, this.hexSize * 0.16, PICK_MARKER_COLOR);
        dot.alpha = dimmed ? UNPICKED_MARKER_ALPHA : 1;
        this.markerLayer.addChild(dot);
        this.highlights.push(dot);
        // A unit mirrored above the marker layer would cover it: draw it again above the mirror.
        if (this.mirroredKeys.has(axialKey(tile))) {
          dot.visible = false;
          this.addAttackProxy(key, p.x, y, this.hexSize * 0.16, PICK_MARKER_COLOR);
        }
      }
    }
  }

  /** Draws the ground marker a move/attack target sits on: a filled hexagon
   *  with a 2x-large unfilled hexagon outline, both aligned to the tile hex
   *  ground plane. Only the centre colour differs between marker kinds, so
   *  this is the single source of truth for their look. */
  private drawMarkerShape(g: Graphics, x: number, y: number, radius: number, color: number): void {
    g.clear();
    const hex = (r: number): number[] => {
      const points: number[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        points.push(x + r * Math.cos(angle), y + r * Math.sin(angle) * MARKER_Y_SCALE);
      }
      return points;
    };
    g.poly(hex(radius))
      .fill({ color, alpha: 0.8 })
      .stroke({ width: 2, color, alpha: 0.8, alignment: 0 });
    g.poly(hex(radius * 2))
      .stroke({ width: 4, color, alpha: 0.8, alignment: 0 });
  }

  private startMovePulse(): void {
    for (const part of this.movePulseParts) {
      this.drawMarkerShape(part.g, part.x, part.y, part.base, part.color);
    }
  }

  private startAttackPulse(): void {
    for (const part of this.attackPulseParts) {
      this.drawMarkerShape(part.g, part.x, part.y, part.base, THEME.map.selected);
    }
  }

  /** Draws a permanent black border around the selected hex: 6px, 50% alpha,
   *  aligned outside the hex outline. No animation — the border is static and
   *  rebuilds with the markers on every update. Returns nothing (pure draw). */
  private addStaticSelectedBorder(
    key: string,
    corners: { x: number; y: number }[],
  ): void {
    this.reorderSelectedTile(key);
    const split = splitHexBorder(corners);
    const topPart = this.pool.takeGraphics();
    const bottomPart = this.pool.takeGraphics();
    topPart.zIndex = 2;
    this.tileViews.get(key)!.el.addChild(topPart);
    this.strokePolyline(topPart, split.top, SELECTED_BORDER_WIDTH, SELECTED_BORDER_COLOR, SELECTED_BORDER_ALPHA);
    this.strokePolyline(bottomPart, split.bottom, SELECTED_BORDER_WIDTH, SELECTED_BORDER_COLOR, SELECTED_BORDER_ALPHA);
    this.container.addChild(bottomPart);
    this.highlights.push(topPart, bottomPart);
    this.selectedBorderParts = [
      { g: topPart, baseY: topPart.position.y },
      { g: bottomPart, baseY: bottomPart.position.y },
    ];
  }

  /** Draws a pulsing hex border (structure identical to the selected-tile
   *  border) with the given color, returning the top/bottom parts so a caller
   *  can animate them (used by the tutorial highlighting). */
  private addPulseBorder(
    key: string,
    corners: { x: number; y: number }[],
    color: number,
  ): { g: Graphics; points: { x: number; y: number }[] }[] {
    this.reorderSelectedTile(key);
    const split = splitHexBorder(corners);
    const topPart = this.pool.takeGraphics();
    const bottomPart = this.pool.takeGraphics();
    topPart.zIndex = 2;
    this.tileViews.get(key)!.el.addChild(topPart);
    this.strokePolyline(bottomPart, split.bottom, 4, color, 1);
    this.container.addChild(bottomPart);
    this.highlights.push(topPart, bottomPart);
    return [
      { g: topPart, points: split.top },
      { g: bottomPart, points: split.bottom },
    ];
  }

  private strokePolyline(
    g: Graphics,
    points: { x: number; y: number }[],
    width: number,
    color: number,
    alpha = 1,
    alignment = 0,
  ): void {
    g.clear();
    const first = points[0]!;
    g.moveTo(first.x, first.y);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i]!.x, points[i]!.y);
    g.stroke({ width, color, alpha, alignment });
  }

  private reorderSelectedTile(key: string): void {
    const tv = this.tileViews.get(key);
    if (!tv) return;
    const el = tv.el;
    const siblings = this.container.children;
    const idx = siblings.indexOf(el);
    if (idx === -1) return;
    const own = el.children[0];
    if (!own) return;
    const y = (own as Sprite).position.y;
    let insertAt = idx;
    while (insertAt + 1 < siblings.length) {
      const next = siblings[insertAt + 1] as Container;
      const first = next.children[0];
      // Overlay graphics (selection / attack border halves) are not tile views
      // and carry no children: they stay on top of every tile.
      if (!first) break;
      const nextY = (first as Sprite).position.y;
      if (nextY > y) break;
      insertAt++;
    }
    if (insertAt === idx) return;
    this.container.removeChild(el);
    this.container.addChildAt(el, insertAt);
  }

  setHpOverride(unitId: string, hp: number | null): void {
    if (hp === null) this.hpOverrides.delete(unitId);
    else this.hpOverrides.set(unitId, hp);
  }

  clearHpOverrides(): void {
    this.hpOverrides.clear();
  }

  /** Temporarily render a different unit (or no unit) on specific tiles. Used
   * by the event presenter to stage pre-attack positions while combat animates;
   * the sim map itself is never mutated. Call with null/empty to stop staging. */
  setBuildingOverrides(overrides: Map<string, Building | null> | null): void {
    this.buildingOverrides = overrides ? new Map(overrides) : new Map();
  }

  /** Draws regular roads of these owners on the given tiles, whatever the sim says; null or empty stops it. */
  setRoadOverrides(overrides: Map<string, number> | null): void {
    this.roadOverrides = overrides ? new Map(overrides) : new Map();
  }

  /** Keeps the farms drawn gray right now gray until `releaseHeldFarms` (winter ends: they turn green with the ice wave). */
  holdIdleFarms(): void {
    for (const [key, tv] of this.tileViews) {
      if (tv.signature.split('|').includes(FarmLook.IDLE)) this.farmsHeldIdle.add(key);
    }
  }

  /** Turns held farms green: those on rows up to `throughRow`, or all without it. */
  releaseHeldFarms(throughRow?: number): void {
    for (const key of [...this.farmsHeldIdle]) {
      const tv = this.tileViews.get(key);
      const tile = this.tileIndex.get(key);
      if (throughRow !== undefined && tile && tile.r > throughRow) continue;
      this.farmsHeldIdle.delete(key);
      if (tv) tv.signature = '';
      if (tv?.buildingSprite && !tv.buildingSprite.destroyed) {
        tv.buildingSprite.texture = this.textures.farmTexture.texture;
      }
    }
  }

  setUnitOverrides(overrides: Map<string, Unit | null> | null): void {
    this.unitOverrides = overrides ? new Map(overrides) : new Map();
  }

  /** Animates the unit sprite on `fromKey` for `ms` while both tiles are held
   *  busy. `setup` gets the sprite and both tiles and returns the per-frame
   *  step (progress 0..1), or null to skip the animation. */
  private animateUnitSprite(
    fromKey: string,
    toKey: string,
    ms: number,
    setup: (sprite: Sprite, fromTile: MapTile, toTile: MapTile) => ((t: number) => void) | null,
  ): Promise<void> {
    return new Promise((resolve) => {
      const sprite = this.tileViews.get(fromKey)?.unitSprite ?? null;
      const fromTile = this.tileIndex.get(fromKey);
      const toTile = this.tileIndex.get(toKey);
      if (!this.map || !sprite || sprite.destroyed || !fromTile || !toTile) {
        resolve();
        return;
      }
      const step = setup(sprite, fromTile, toTile);
      if (!step) {
        resolve();
        return;
      }
      this.shipBusy.add(fromKey);
      this.shipBusy.add(toKey);
      const done = (): void => {
        this.shipBusy.delete(fromKey);
        this.shipBusy.delete(toKey);
        resolve();
      };
      const start = performance.now();
      const fn = (): void => {
        if (sprite.destroyed) {
          this.app.ticker.remove(fn);
          done();
          return;
        }
        const t = Math.min(1, (performance.now() - start) / ms);
        step(t);
        this.syncGlowSprite(fromKey);
        if (t >= 1) {
          this.app.ticker.remove(fn);
          done();
        }
      };
      this.app.ticker.add(fn);
    });
  }

  lungeUnit(fromKey: string, toKey: string, worldOffset: number): Promise<void> {
    return this.animateUnitSprite(fromKey, toKey, 160, (sprite, fromTile, toTile) => {
      const a = hexToPixel(fromTile, this.hexSize);
      const b = hexToPixel(toTile, this.hexSize);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ox = (dx / len) * worldOffset;
      const oy = (dy / len) * worldOffset;
      const baseX = sprite.position.x;
      const baseY = sprite.position.y;
      return (t) => {
        const k = Math.sin(t * Math.PI);
        sprite.position.set(baseX + ox * k, baseY + oy * k);
      };
    });
  }

  slideUnit(fromKey: string, toKey: string, ms: number): Promise<void> {
    return this.animateUnitSprite(fromKey, toKey, ms, (sprite, _fromTile, toTile) => {
      const b = hexToPixel(toTile, this.hexSize);
      const toY = b.y - tileElevation(toTile, this.hexSize);
      const startX = sprite.position.x;
      const startY = sprite.position.y;
      return (t) => sprite.position.set(startX + (b.x - startX) * t, startY + (toY - startY) * t);
    });
  }

  /** The next selection of cell (q, r) is the game's own (e.g. keeping the attacker selected after it
   *  moved onto the killed unit's cell): it skips the selection hop. */
  skipNextSelectionHop(q: number, r: number): void {
    this.skipHopKey = axialKey({ q, r });
  }

  /** Rubber-ball hop of the unit standing on (q, r); plays again on every call. */
  bounceUnit(q: number, r: number): void {
    if (!this.map) return;
    const key = axialKey({ q, r });
    const tv = this.tileViews.get(key);
    if (tv && this.tileIndex.get(key)?.unit) this.rubberUnit(key, tv);
  }

  /** Rubber-ball hop of a selected unit's texture on its cell: squashes, jumps, lands and settles
   *  about the sprite's anchor point (its feet). */
  private rubberUnit(key: string, tv: TileView): void {
    this.stopRubber();
    const sprite = tv.unitSprite;
    if (!sprite || sprite.destroyed || !sprite.visible) return;
    const rest = { sprite, y: sprite.position.y, sx: sprite.scale.x, sy: sprite.scale.y };
    this.rubberRest = rest;
    const lift = this.hexSize * 0.3;
    const start = performance.now();
    const fn = (): void => {
      if (sprite.destroyed) {
        this.stopRubber();
        return;
      }
      const p = Math.min(1, (performance.now() - start) / RUBBER_BOUNCE_MS);
      const pose = rubberPose(p);
      sprite.position.y = rest.y - pose.lift * lift;
      sprite.scale.set(rest.sx * pose.sx, rest.sy * pose.sy);
      this.syncGlowSprite(key);
      if (p >= 1) this.stopRubber();
    };
    this.app.ticker.add(fn);
    this.rubberRemove = () => this.app.ticker.remove(fn);
  }

  /** Ends a running rubber hop and puts the sprite back at rest. */
  private stopRubber(): void {
    this.rubberRemove?.();
    this.rubberRemove = null;
    const rest = this.rubberRest;
    this.rubberRest = null;
    if (rest && !rest.sprite.destroyed) {
      rest.sprite.position.y = rest.y;
      rest.sprite.scale.set(rest.sx, rest.sy);
    }
  }

  private updateSelectedBounce(selection: Selection | null, localPlayerIndex: number): void {
    if (!this.map) return;
    const key = selection ? axialKey(selection) : '';
    if (key === this.lastBouncedKey) return;
    this.lastBouncedKey = key;
    // Building the farm usually deselects the builder right after the render that
    // changed the granary: do not cancel its bounce just for clearing the selection.
    if (!(this.granaryBounceActive && !key)) this.stopHexBounce();
    if (!key) {
      this.skipHopKey = null;
      this.stopRubber();
      return;
    }
    const tv = this.tileViews.get(key);
    if (!tv) return;
    // A hop already started on this unit (a click calls `bounceUnit` just before the render) keeps running.
    const skipHop = this.skipHopKey === key;
    this.skipHopKey = null;
    if (!skipHop && selection!.kind === SelectionKind.UNIT && !(tv.unitSprite && this.rubberRest?.sprite === tv.unitSprite)) this.rubberUnit(key, tv);
    else if (this.rubberRest?.sprite !== tv.unitSprite) this.stopRubber();
    const sprites: Sprite[] = [];
    const delayed = new Set<Sprite>();
    // The whole selected hex moves together: terrain, village and any surface
    // texture on it (building, bridge, port, temple).
    for (const s of this.hexSurfaceSprites(tv)) sprites.push(s);
    sprites.push(...this.otherBridgeHalfSprites(selection!.q, selection!.r));
    // When the selected cell is not a village itself but belongs to a village,
    // pulse that village's whole hex as well (like a selection) so its territory
    // is linked to it. It starts a moment later so the selected cell's own pulse
    // is seen first.
    const tile = this.tileIndex.get(key);
    if (tile && !tile.settlement) {
      const claim = tile.claimedByVillage;
      if (claim) {
        const claimView = this.tileViews.get(axialKey(claim));
        if (claimView) {
          for (const s of this.hexSurfaceSprites(claimView)) {
            sprites.push(s);
            delayed.add(s);
          }
        }
      }
    }
    // Selecting own village also lifts the hexes (and units) of the units it
    // raised, so it is clear at a glance which units belong to it.
    if (tile?.settlement && tile.settlement.owner === localPlayerIndex) {
      // The villages joined to it by roads or port routes pulse a moment later too.
      for (const v of villageNetwork(this.map, tile)) {
        if (v === tile) continue;
        const networkView = this.tileViews.get(axialKey(v));
        if (!networkView) continue;
        for (const s of this.hexSurfaceSprites(networkView)) {
          sprites.push(s);
          delayed.add(s);
        }
      }
      for (const t of this.map.tiles) {
        const sv = t.unit?.spawnVillage;
        if (!t.unit || t.unit.owner !== localPlayerIndex || !sv || sv.q !== tile.q || sv.r !== tile.r) continue;
        // The selected unit itself hops with the rubber effect: the hex pulse must not move it too.
        if (t === tile && selection!.kind === SelectionKind.UNIT) continue;
        const unitView = this.tileViews.get(axialKey(t));
        if (!unitView) continue;
        const group = this.hexSurfaceSprites(unitView);
        if (unitView.unitSprite && !unitView.unitSprite.destroyed && unitView.unitSprite.visible) group.push(unitView.unitSprite);
        for (const s of group) {
          sprites.push(s);
          delayed.add(s);
        }
      }
    }
    if (sprites.length === 0) return;
    const CLAIM_DELAY_MS = 80;
    const entries: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[] = sprites.map((sprite) => ({
      obj: sprite,
      baseY: sprite.position.y,
      delay: delayed.has(sprite) ? CLAIM_DELAY_MS : 0,
    }));
    // The selected tile's border bounces with the hex itself.
    for (const part of this.selectedBorderParts) {
      if (part.g.destroyed) continue;
      entries.push({ obj: part.g, baseY: part.g.position.y, delay: 0 });
    }
    this.runHexBounce(entries);
  }

  /** Plays the selected-hex bounce on granaries whose texture just changed. */
  private bounceChangedGranaries(): void {
    if (this.granaryBounceKeys.size === 0) return;
    const entries: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[] = [];
    for (const key of this.granaryBounceKeys) {
      const tv = this.tileViews.get(key);
      if (!tv) continue;
      for (const sprite of this.hexSurfaceSprites(tv)) entries.push({ obj: sprite, baseY: sprite.position.y, delay: 0 });
    }
    this.granaryBounceKeys.clear();
    if (entries.length === 0) return;
    this.runHexBounce(entries);
    this.granaryBounceActive = true;
  }

  /** Village upgrade: the hex dips down, rises above its start, then settles back. */
  dipBounceHex(q: number, r: number): void {
    const tv = this.tileViews.get(axialKey({ q, r }));
    if (!tv) return;
    const sprites = this.hexSurfaceSprites(tv);
    if (sprites.length === 0) return;
    // The village moves further than the terrain, so it seems to jump on the hex.
    const entries = sprites.map((sprite) => ({ obj: sprite, baseY: sprite.position.y, delay: 0, ampScale: sprite === tv.villageSprite ? VILLAGE_JUMP_SCALE : 1 }));
    this.runHexBounce(entries, 300, -this.hexSize * 0.2, 1, true);
  }

  bounceHex(q: number, r: number): void {
    if (!this.map) return;
    const tv = this.tileViews.get(axialKey({ q, r }));
    if (!tv) return;
    const sprites = [...this.hexSurfaceSprites(tv), ...this.otherBridgeHalfSprites(q, r)];
    // An unexplored tile shows its fog sprite instead of its terrain.
    if (tv.fogSprite.visible && !tv.fogSprite.destroyed) sprites.push(tv.fogSprite);
    if (sprites.length === 0) return;
    this.runHexBounce(sprites.map((sprite) => ({ obj: sprite, baseY: sprite.position.y, delay: 0 })));
  }

  /** The selection glow: a steady white Sprite hugging a selected unit's
   *  silhouette, kept just behind the unit sprite and hidden otherwise. */
  private updateSelectedGlow(
    selection: Selection | null,
    hiddenUnitIds: Set<string>,
    localPlayerIndex: number,
    players: Player[],
  ): void {
    const key = selection ? axialKey(selection) : '';
    if (key !== this.glowKey) {
      this.hideGlow();
      this.glowKey = key;
    }
    const tile = this.tileIndex.get(key);
    const tv = this.tileViews.get(key);
    const unit = tile?.unit ?? null;
    const shown =
      tv !== undefined &&
      tile !== undefined &&
      selection !== null &&
      selection.kind === SelectionKind.UNIT &&
      unit !== null &&
      selection.q === tile.q &&
      selection.r === tile.r &&
      isExploredFor(tile, localPlayerIndex) &&
      !hiddenUnitIds.has(unit.id);
    const unitTileTex = shown ? this.unitTextureFor(tile, players) : null;
    const glowTex = unitTileTex ? this.textures.glowFor.get(unitTileTex.texture) : undefined;
    if (!tv || !glowTex) {
      this.hideGlow();
      return;
    }
    let glow = tv.glowSprite;
    if (!glow || glow.destroyed) {
      glow = new Sprite(glowTex.texture);
      glow.anchor.set(0.5, glowTex.anchorY);
      glow.zIndex = 6;
      tv.el.addChild(glow);
      tv.glowSprite = glow;
    } else if (glow.texture !== glowTex.texture) {
      glow.texture = glowTex.texture;
      glow.anchor.set(0.5, glowTex.anchorY);
    }
    glow.visible = tv.unitSprite?.visible ?? true;
    glow.tint = unitGlowColor(unit!, localPlayerIndex);
    this.syncGlowSprite(key);
  }

  private hideGlow(): void {
    const tv = this.glowKey ? this.tileViews.get(this.glowKey) : undefined;
    if (tv?.glowSprite) {
      tv.el.removeChild(tv.glowSprite);
      tv.glowSprite.destroy();
      tv.glowSprite = null;
    }
    this.glowKey = '';
  }

  /** Keeps a selected unit's glow sprite glued to the unit sprite while it is
   *  animated (facing flips, bounces, slides and lunges). */
  private syncGlowSprite(key: string): void {
    const tv = this.tileViews.get(key);
    const unit = tv?.unitSprite;
    const glow = tv?.glowSprite;
    if (!unit || !glow || unit.destroyed || glow.destroyed) return;
    glow.position.set(unit.position.x, unit.position.y);
    glow.scale.set(unit.scale.x, unit.scale.y);
  }

  /** The TileTexture currently decorating `tile`'s unit sprite, mirroring the
   *  lookup in `applyTile`. */
  private unitTextureFor(tile: MapTile, players: Player[]): TileTexture | null {
    const unit = tile.unit;
    if (!unit) return null;
    if (unit.type === UnitType.PIRATE) return this.textures.pirateTexture;
    const tribe = players[unit.owner]?.tribe;
    if (unit.shipLevel !== undefined && tribe !== undefined) {
      return this.textures.shipTextures[tribe]?.[unit.shipLevel] ?? null;
    }
    if (tribe !== undefined) {
      return this.textures.unitTextures[tribe]?.[unit.type] ?? null;
    }
    return null;
  }

  /** Moves the entries up and back down once (or `repeats` times). With `shake`
   *  each cycle goes up, then below the start, then back to the start. */
  private runHexBounce(
    entries: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[],
    duration = 150,
    amp = this.hexSize * 0.2,
    repeats = 1,
    shake = false,
  ): void {
    this.stopHexBounce();
    this.hexBounceSprites = entries;
    if (entries.length === 0) return;
    const start = performance.now();
    const maxDelay = entries.reduce((m, e) => Math.max(m, e.delay), 0);
    const total = duration * repeats;
    const endAt = start + total + maxDelay;
    const fn = (): void => {
      const active = this.hexBounceSprites.filter((e) => !e.obj.destroyed);
      if (active.length === 0) {
        this.stopHexBounce();
        return;
      }
      const elapsed = performance.now() - start;
      for (const e of active) {
        const local = elapsed - e.delay;
        if (local < 0) continue;
        if (local >= total) {
          e.obj.position.y = e.baseY;
          continue;
        }
        const t = (local % duration) / duration;
        const p = shake ? Math.sin(t * Math.PI * 2) : t < 0.5 ? t * 2 : 2 - t * 2;
        e.obj.position.y = e.baseY - p * amp * (e.ampScale ?? 1);
      }
      if (performance.now() >= endAt) this.stopHexBounce();
    };
    this.app.ticker.add(fn);
    this.hexBounceRemove = () => this.app.ticker.remove(fn);
  }

  /** Ripples a storm across the given water tiles outward from `origin`: each
   *  tile (and any ship standing on it) bounces with the same lift/duration as
   *  a selected hex, staged 80ms per additional hex of distance from the
   *  stormcaller so the ripple visibly travels outward. */
  stormWaterPulse(tiles: MapTile[], origin: { q: number; r: number }): void {
    const entries: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[] = [];
    for (const tile of tiles) {
      const tv = this.tileViews.get(axialKey(tile));
      if (!tv) continue;
      const sprites = this.hexSurfaceSprites(tv);
      if (tv.unitSprite && !tv.unitSprite.destroyed) sprites.push(tv.unitSprite);
      if (sprites.length === 0) continue;
      const delay = Math.max(0, hexDistance(origin, tile) - 1) * 80;
      for (const s of sprites) entries.push({ obj: s, baseY: s.position.y, delay });
    }
    spawnStormEffect(
      this.app,
      this.container,
      tiles.map((t) => ({ ...hexToPixel(t, this.hexSize), ring: hexDistance(origin, t) })),
      this.hexSize,
      { now: () => this.animNow(), isPaused: () => this.cameraBusy },
    );
    this.runHexBounce(entries);
  }

  /** Sweeps a selected-hex bounce over the given tiles (water that froze, ice
   *  that thawed) from the topmost row of the map to the bottom one, staging
   *  `rowDelayMs` per horizontal row (the first changed row starts at once).
   *  `onRowDone` runs for a row's tiles when its bounce ends. Resolves after
   *  the last row is done. */
  seasonIceWave(
    tiles: { q: number; r: number }[],
    onRowDone?: (row: { q: number; r: number }[]) => void,
    rowDelayMs = 30,
  ): Promise<void> {
    if (tiles.length === 0) return Promise.resolve();
    const rows = new Map<number, { q: number; r: number }[]>();
    for (const tile of tiles) {
      const row = rows.get(tile.r);
      if (row) row.push(tile);
      else rows.set(tile.r, [tile]);
    }
    const topRow = Math.min(...rows.keys());
    const entries: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[] = [];
    for (const tile of tiles) {
      const tv = this.tileViews.get(axialKey(tile));
      if (!tv) continue;
      const sprites = this.hexSurfaceSprites(tv);
      if (tv.unitSprite && !tv.unitSprite.destroyed) sprites.push(tv.unitSprite);
      const delay = (tile.r - topRow) * rowDelayMs;
      for (const s of sprites) entries.push({ obj: s, baseY: s.position.y, delay });
    }
    this.runHexBounce(entries, ICE_BOUNCE_MS);
    return new Promise((resolve) => {
      let left = rows.size;
      for (const [r, row] of rows) {
        setTimeout(() => {
          onRowDone?.(row);
          if (--left === 0) resolve();
        }, (r - topRow) * rowDelayMs + ICE_BOUNCE_MS);
      }
    });
  }

  /** Earthquake: every tile in `tiles` (its terrain, village, building, bridge
   *  and unit) shakes up, down and back `cycles` times, each tile starting after
   *  its own random delay. Returns the animation's length in ms. */
  shakeTiles(tiles: { q: number; r: number }[], cycles = QUAKE_SHAKE_CYCLES, cycleMs = QUAKE_SHAKE_CYCLE_MS, maxDelayMs = 100): number {
    const entries: { obj: Sprite | Graphics; baseY: number; delay: number; ampScale?: number }[] = [];
    for (const tile of tiles) {
      const tv = this.tileViews.get(axialKey(tile));
      if (!tv) continue;
      const sprites = this.hexSurfaceSprites(tv);
      if (tv.unitSprite && !tv.unitSprite.destroyed) sprites.push(tv.unitSprite);
      const delay = Math.random() * maxDelayMs;
      for (const s of sprites) entries.push({ obj: s, baseY: s.position.y, delay });
    }
    this.runHexBounce(entries, cycleMs, this.hexSize * 0.12, cycles, true);
    return entries.length > 0 ? cycleMs * cycles + maxDelayMs : 0;
  }

  /** Points the terrain sprites of `tiles` at the textures of another bake
   *  (the new season) without rebuilding the view. */
  swapTileTextures(tiles: { q: number; r: number }[], textures: Pick<TextureSet, 'tileTextures'>): void {
    for (const tile of tiles) {
      const key = axialKey(tile);
      const tv = this.tileViews.get(key);
      const tex = textures.tileTextures.get(key);
      if (!tv || !tex || tv.terrainSprite.destroyed) continue;
      tv.terrainSprite.texture = tex.texture;
      tv.terrainSprite.anchor.set(0.5, tex.anchorY);
    }
  }

  /** Points every tile's terrain and fog sprite at the live set's current
   *  terrain textures (after they were swapped in place). */
  refreshTerrainSprites(): void {
    for (const [key, tv] of this.tileViews) {
      const tex = this.textures.tileTextures.get(key);
      if (tex && !tv.terrainSprite.destroyed) {
        tv.terrainSprite.texture = tex.texture;
        tv.terrainSprite.anchor.set(0.5, tex.anchorY);
      }
      const fog = this.textures.fogTextures.get(key);
      if (fog && !tv.fogSprite.destroyed) {
        tv.fogSprite.texture = fog.texture;
        tv.fogSprite.anchor.set(0.5, fog.anchorY);
      }
    }
  }

  /** The sprites that sit on top of a hex and move with it when its tile is
   *  bounced: terrain, village, and its surface textures (sawmill/mine/port/
   *  temple building, bridge, floating bottle). */
  private hexSurfaceSprites(tv: TileView): Sprite[] {
    const out: Sprite[] = [];
    for (const s of [tv.terrainSprite, tv.villageSprite, tv.buildingSprite, tv.bridgeSprite, tv.bottleSprite]) {
      if (s && !s.destroyed) out.push(s);
    }
    return out;
  }

  /** The sprite of the other half of the stone bridge on (`q`, `r`): it moves along, so the bridge never splits. */
  private otherBridgeHalfSprites(q: number, r: number): Sprite[] {
    const tile = this.tileIndex.get(axialKey({ q, r }));
    const other = tile ? otherBridgeHalf(tile) : null;
    const sprite = other ? this.tileViews.get(axialKey(other))?.bridgeSprite : null;
    return sprite && !sprite.destroyed ? [sprite] : [];
  }

  private stopHexBounce(): void {
    this.granaryBounceActive = false;
    if (this.hexBounceRemove) {
      this.hexBounceRemove();
      this.hexBounceRemove = null;
    }
    for (const e of this.hexBounceSprites) {
      if (!e.obj.destroyed) e.obj.position.y = e.baseY;
    }
    this.hexBounceSprites = [];
  }

  private startTutorialPulse(): void {
    if (this.stopTutorialMarkers) {
      this.stopTutorialMarkers();
      this.stopTutorialMarkers = null;
    }
    const parts = this.tutorialMarkerParts;
    if (parts.length === 0) return;
    const draw = (width: number): void => {
      for (const p of parts) this.strokePolyline(p.g, p.points, width, THEME.highlight, 1);
    };
    draw(4);
    const ticker = this.app.ticker;
    const start = performance.now();
    const fn = (): void => {
      if (parts.length === 0) {
        ticker.remove(fn);
        this.stopTutorialMarkers = null;
        return;
      }
      const phase = ((performance.now() - start) % 1200) / 1200;
      draw(2 + 4 * Math.abs(Math.sin(phase * Math.PI * 2)));
    };
    ticker.add(fn);
    this.stopTutorialMarkers = () => ticker.remove(fn);
  }

  private startExclamationAnimation(): void {
    if (this.exclamationAnimRemove) return;
    const ticker = this.app.ticker;
    const start = this.animNow();
    const fn = (): void => {
      if (this.cameraBusy) return;
      if (this.exclamationBobs.length === 0) {
        ticker.remove(fn);
        this.exclamationAnimRemove = null;
        return;
      }
      const phase = ((this.animNow() - start) % 800) / 800;
      const offset = -Math.abs(Math.sin(phase * Math.PI * 2)) * 5;
      for (const bob of this.exclamationBobs) bob.position.y = offset;
    };
    ticker.add(fn);
    this.exclamationAnimRemove = () => ticker.remove(fn);
  }

  /** Permanent gentle up-down bob for ship and bonus sprites. Skipped while a ship
   * is being slid or lunged by combat/movement animations. */
  private startShipBob(): void {
    if (this.shipBobRemove || this.shipBobs.length === 0) return;
    const ticker = this.app.ticker;
    const start = this.animNow();
    const fn = (): void => {
      if (this.cameraBusy) return;
      if (this.shipBobs.length === 0) {
        ticker.remove(fn);
        this.shipBobRemove = null;
        return;
      }
      const elapsed = this.animNow() - start;
      for (const b of this.shipBobs) {
        if (b.sprite.destroyed) continue;
        if (b.ship && this.shipBusy.has(b.key)) continue;
        b.sprite.position.y = b.baseY + Math.sin((elapsed / b.periodMs) * Math.PI * 2) * b.amplitude;
        if (b.ship) this.syncGlowSprite(b.key);
      }
    };
    ticker.add(fn);
    this.shipBobRemove = () => ticker.remove(fn);
  }

  /** Bonus flash: every `BONUS_BLINK_PERIOD_MS` the marker's colours brighten like light splashing on it,
   *  and white rays burst out and fade. */
  private startBonusBlink(): void {
    if (this.bonusBlinkRemove || this.bonusBlinks.length === 0) return;
    const ticker = this.app.ticker;
    const fn = (): void => {
      // The animation clock is rewound by the paused time when the camera stops, so a flash advanced
      // meanwhile would replay: hold it while the camera moves, like the bobs.
      if (this.cameraBusy) return;
      if (this.bonusBlinks.length === 0) {
        ticker.remove(fn);
        this.bonusBlinkRemove = null;
        return;
      }
      const now = this.animNow();
      for (const b of this.bonusBlinks) {
        if (b.sprite.destroyed || b.rays.destroyed) continue;
        const t = ((now + b.offsetMs) % BONUS_BLINK_PERIOD_MS) / BONUS_BLINK_MS;
        if (t >= 1) {
          if (b.active) {
            b.active = false;
            b.sprite.filters = null;
            b.rays.clear();
          }
          continue;
        }
        b.active = true;
        const k = Math.sin(t * Math.PI);
        b.filter ??= new ColorMatrixFilter();
        b.filter.brightness(1 + (BONUS_BLINK_BRIGHTNESS - 1) * k, false);
        b.sprite.filters = [b.filter];
        // Rays follow the (bobbing) marker, grow outward and fade.
        b.rays.position.set(b.sprite.position.x, b.sprite.position.y);
        b.rays.clear();
        const reach = 14 + 20 * (1 - (1 - t) * (1 - t));
        for (let i = 0; i < BONUS_RAY_COUNT; i++) {
          const a = (i / BONUS_RAY_COUNT) * Math.PI * 2 + t * 0.5;
          const long = i % 2 === 0 ? 1 : 0.65;
          const r0 = 10;
          const r1 = r0 + reach * long;
          const w = 0.09;
          b.rays
            .poly([Math.cos(a - w) * r0, Math.sin(a - w) * r0, Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a + w) * r0, Math.sin(a + w) * r0])
            .fill({ color: 0xffffff, alpha: BONUS_RAY_ALPHA * (1 - t) });
        }
      }
    };
    ticker.add(fn);
    this.bonusBlinkRemove = () => ticker.remove(fn);
  }

  private stopBonusBlink(): void {
    this.bonusBlinkRemove?.();
    this.bonusBlinkRemove = null;
    this.bonusBlinks = [];
  }

  private stopShipBob(): void {
    if (this.shipBobRemove) {
      this.shipBobRemove();
      this.shipBobRemove = null;
    }
    this.shipBobs = [];
    this.shipBusy.clear();
  }

  spawnBonusClaim(x: number, y: number): void {
    this.fireEffects.claimSparks(x, y);
  }

  private addFireEffect(x: number, y: number): void {
    this.fireEffects.add(x, y);
  }

  private clearFireEffects(): void {
    this.fireEffects.clear();
  }

  /** World positions of the explored tornado centres. */
  private tornadoPoints(map: GameMap, localPlayerIndex: number): TornadoPoint[] {
    const byKey = tileMapByKey(map);
    const out: TornadoPoint[] = [];
    for (const event of activeWeather(map)) {
      const tile = event.type === WeatherType.TORNADO ? byKey.get(axialKey(event)) : undefined;
      if (!tile || !isExploredFor(tile, localPlayerIndex)) continue;
      const p = hexToPixel(tile, this.hexSize);
      out.push({ x: p.x, y: p.y - tileElevation(tile, this.hexSize) + this.hexSize * 0.3 - TORNADO_LIFT, debris: tile.building !== null || isForestType(tile.terrain) });
    }
    return out;
  }

  private startFireAnimation(): void {
    this.fireEffects.startTick();
  }

  /** Pauses the decorative per-frame animations (fire, spark bursts, bobs)
   *  while the camera is being moved, freeing the main thread for panning.
   *  Idempotent. */
  setCameraBusy(busy: boolean): void {
    if (this.cameraBusy === busy) return;
    this.cameraBusy = busy;
    if (busy) {
      this.busyPauseStart = performance.now();
    } else {
      this.pausedMs += performance.now() - this.busyPauseStart;
      this.busyPauseStart = 0;
    }
    this.fireEffects.setPaused(busy);
  }

  /** Animation clock with the camera-pause time excluded, so the decorative
   *  animations resume from exactly where they paused after a drag/zoom. */
  private animNow(): number {
    return performance.now() - this.pausedMs;
  }

  private releaseOverlay(): void {
    for (const mirror of this.unitMirrors) {
      mirror.onRender = null;
      mirror.parent?.removeChild(mirror);
      mirror.destroy();
    }
    this.unitMirrors = [];
    this.mirroredKeys.clear();
    for (const item of this.overlayItems) {
      item.el.parent?.removeChild(item.el);
      for (const child of item.el.children) {
        if (child instanceof Graphics) this.pool.releaseGraphics(child);
        else if (child instanceof BitmapText) this.pool.releaseText(child);
        else child.destroy();
      }
      item.el.destroy();
    }
    this.overlayItems.length = 0;
    // Drop damage badges that are not mid-animation (a fade-out keeps running
    // across this rebuild in the badge layer; a live preview's badges stay so a
    // re-render does not blink them back to alpha 0).
    this.damageBadges.dropSettled();
  }

  private clearHighlights(): void {
    this.selectedBorderParts = [];
    if (this.stopTutorialMarkers) {
      this.stopTutorialMarkers();
      this.stopTutorialMarkers = null;
    }
    this.tutorialMarkerParts = [];
    this.attackPulseParts = [];
    this.movePulseParts = [];
    this.markerRevealEls.clear();
    this.stopMarkerRevealTick();
    for (const proxy of this.attackProxies) {
      proxy.onRender = null;
      proxy.removeChildren();
      proxy.parent?.removeChild(proxy);
      proxy.destroy();
    }
    this.attackProxies = [];
    for (const g of this.highlights) {
      g.parent?.removeChild(g);
      this.pool.releaseGraphics(g);
    }
    this.highlights = [];
  }

  private unitTextureTop(unit: Unit, players: Player[]): number {
    if (unit.type === UnitType.PIRATE) {
      const tex = this.textures.pirateTexture;
      return tex.anchorY * tex.texture.height * this.spriteScale;
    }
    const tribe = players[unit.owner]?.tribe;
    const tex =
      unit.shipLevel !== undefined && tribe !== undefined
        ? this.textures.shipTextures[tribe]?.[unit.shipLevel]
        : tribe !== undefined
          ? this.textures.unitTextures[tribe]?.[unit.type]
          : undefined;
    return tex ? tex.anchorY * tex.texture.height * this.spriteScale : this.hexSize * 0.5 * this.spriteScale;
  }

  /** Screen positions for the persistent hp bars (they are not overlay items,
   *  so `applyTransform` asks us to place them alongside the damage badges). */
  syncHpBarPositions(pan: { x: number; y: number }, scale: number): void {
    this.hpLayer.syncPositions(pan, scale);
  }

  /** @private test accessor: the live hp bar entries (order of creation) plus
   *  each bar's current green/ghost fill widths. */
  hpBarEntries(): { el: Container; world: { x: number; y: number }; greenW: number; ghostW: number }[] {
    return this.hpLayer.entries();
  }

  /** Recompute the screen-edge indicators for capturable villages that are
   *  currently off-screen. Called after every camera move so the markers always
   *  point at the villages' edges and vanish as soon as a village scrolls into
   *  view. */
  repositionEdgeMarkers(viewport: Viewport): void {
    this.edgeLayer.sync(viewport);
  }

  /** An attack marker drawn inside the overlay (above the unit mirrors at
   *  zIndex -1, below hp bars at 0), following the world transform each frame. */
  private addAttackProxy(key: string, x: number, y: number, radius: number, color: number = THEME.map.selected): void {
    const holder = new Container();
    holder.zIndex = OVERLAY_Z_ATTACK_MARKER;
    const g = this.pool.takeGraphics();
    this.drawMarkerShape(g, x, y, radius, color);
    this.revealMarker(key, g);
    holder.addChild(g);
    const sync = (): void => {
      const world = this.container;
      holder.position.set(world.x, world.y);
      holder.scale.set(world.scale.x, world.scale.y);
    };
    holder.onRender = sync;
    sync();
    this.overlay.addChild(holder);
    this.attackProxies.push(holder);
    this.highlights.push(g);
  }

  /** Mirrors the units on a labelled tile and on its six neighbours: a name
   *  plate is wider than its hex and hangs below it, so it can cover the unit
   *  next to it as well as the one standing on the village. */
  private addUnitMirrorsAround(tile: MapTile): void {
    this.addUnitMirror(tile);
    for (const n of hexNeighbors(tile)) {
      const nt = this.tileIndex.get(axialKey(n));
      if (nt) this.addUnitMirror(nt);
    }
  }

  /** Draws the tile's unit again in the overlay, right above the village name
   *  label, so the unit texture is never covered by the name. */
  private addUnitMirror(tile: MapTile): void {
    if (this.mirroredKeys.has(axialKey(tile))) return;
    const source = this.tileViews.get(axialKey(tile))?.unitSprite;
    if (!tile.unit || !source || !source.visible) return;
    const mirror = new Sprite(source.texture);
    mirror.zIndex = OVERLAY_Z_UNIT_MIRROR;
    const sync = (): void => {
      if (source.destroyed) {
        mirror.visible = false;
        return;
      }
      const world = this.container;
      const s = world.scale.x;
      mirror.texture = source.texture;
      mirror.anchor.copyFrom(source.anchor);
      mirror.position.set(world.x + source.x * s, world.y + source.y * s);
      mirror.scale.set(source.scale.x * s, source.scale.y * s);
      mirror.alpha = source.alpha;
      mirror.visible = source.visible && source.parent?.visible !== false;
    };
    mirror.onRender = sync;
    sync();
    this.overlay.addChild(mirror);
    this.unitMirrors.push(mirror);
    this.mirroredKeys.add(axialKey(tile));
  }

  /** What the stock plate of a granary, sawmill or mine shows: a granary and a
   *  sawmill `held/capacity`; a mine `<stone icon> N <ore icon> M`. */
  private stockLabelParts(tile: MapTile): { text: string; icon?: string }[] {
    const b = tile.building;
    if (!b) return [];
    if (b.kind === BuildingKind.GRANARY) {
      return [{ text: `${b.food ?? 0}/${this.map ? granaryCapacity(this.map, tile) : 0}` }];
    }
    if (b.kind === BuildingKind.SAWMILL) {
      return [{ text: `${heldInBuilding(b, 'wood')}/${buildingCapacity(b, 'wood')}` }];
    }
    return [
      { icon: 'stone-32', text: String(heldInBuilding(b, 'stone')) },
      { icon: 'ore-32', text: String(heldInBuilding(b, 'ore')) },
    ];
  }

  /** The materials a granary, sawmill or mine holds, in the village name style:
   *  white text (and icons) with a 1px black drop shadow, no plate. */
  private addBuildingLabel(tile: MapTile, owner: number, world: { x: number; y: number }, players: Player[]): void {
    const tribe = players[owner] ? tribeById(players[owner]!.tribe) : undefined;
    if (!tribe) return;
    const parts = this.stockLabelParts(tile);
    if (parts.length === 0) return;
    const el = new Container();
    const iconSize = 14;
    const iconGap = 2;
    const partGap = 6;
    const items: { text: BitmapText; icon: Sprite | null; width: number }[] = parts.map((part) => {
      const text = this.pool.takeText(part.text, {
        fontSize: VILLAGE_LABEL_FONT_SIZE,
        fill: 0xffffff,
        fontFamily: GameFont.OUTLINED,
      });
      text.anchor.set(0, 0.5);
      text.zIndex = 1;
      const icon = part.icon ? makeIcon32(part.icon, iconSize) : null;
      return { text, icon, width: (icon ? iconSize + iconGap : 0) + text.width };
    });
    const contentW = items.reduce((sum, it) => sum + it.width, 0) + partGap * (items.length - 1);
    el.sortableChildren = true;
    el.zIndex = OVERLAY_Z_VILLAGE_LABEL;
    let x = -contentW / 2;
    for (const it of items) {
      if (it.icon) {
        it.icon.anchor.set(0, 0.5);
        it.icon.zIndex = 1;
        it.icon.position.set(x, 0);
        el.addChild(it.icon);
        x += iconSize + iconGap;
      }
      it.text.position.set(x, 0);
      el.addChild(it.text);
      x += it.text.width + partGap;
    }
    el.position.set(world.x, world.y);
    this.overlay.addChild(el);
    this.overlayItems.push({ el, world });
  }

  private addVillageLabel(
    tile: MapTile,
    owner: number,
    el: Container,
    world: { x: number; y: number },
    players: Player[],
  ): void {
    const map = this.map!;
    const capacity = villageCapacity(tile.settlement!.level);
    const count = unitsInVillage(map, tile);
    const tribe = tribeById(players[owner]!.tribe)!;
    const connected = this.textures.villageConnectedTexture !== null && isVillageRoadConnected(map, tile);
    const icon = connected ? new Sprite(this.textures.villageConnectedTexture!) : null;
    const iconSize = 16;
    const gap = 4;
    const plateColor = territoryColor(tribe, this.knownOwners.has(owner));
    const label = this.pool.takeText((tile.settlement!.name ?? '').trim(), {
      fontSize: VILLAGE_LABEL_FONT_SIZE,
      fill: villageLabelTextColor(this.knownOwners.has(owner)),
      fontFamily: GameFont.SEMIBOLD
    });
    label.anchor.set(0, 0.5);
    if (icon) {
      icon.anchor.set(0, 0.5);
      icon.width = iconSize;
      icon.height = iconSize;
    }
    const contentW = label.width + (icon ? iconSize + gap : 0);
    const padX = 4;
    const x0 = -contentW / 2;
    if (icon) icon.position.set(x0, 0);
    label.position.set(x0 + (icon ? iconSize + gap : 0), 0);

    const labelBg = this.pool.takeGraphics();
    labelBg.zIndex = 0;
    labelBg
      .roundRect(x0 - padX, -label.height / 2 - 1, contentW + padX * 2, label.height + 2, 2)
      .fill(plateColor);

    label.zIndex = 1;
    if (icon) {
      icon.zIndex = 1;
      el.addChild(icon);
    }
    el.sortableChildren = true;
    el.zIndex = OVERLAY_Z_VILLAGE_LABEL;
    el.addChild(labelBg);
    el.addChild(label);
    // Your own village shows its unit capacity as a row of squares under the name: filled = taken, white = free.
    if (owner === this.lastLocalIndex) {
      const slots = this.pool.takeGraphics();
      slots.zIndex = 1;
      const rowW = capacity * CAPACITY_SLOT + (capacity - 1) * CAPACITY_GAP;
      const top = label.height / 2 + 1 + CAPACITY_MARGIN;
      for (let i = 0; i < capacity; i++) {
        slots
          .rect(-rowW / 2 + i * (CAPACITY_SLOT + CAPACITY_GAP), top, CAPACITY_SLOT, CAPACITY_SLOT)
          .fill(i < count ? tribe.color : 0xffffff)
          .stroke({ width: 1, color: tribe.color, alignment: 1 });
      }
      el.addChild(slots);
    }
    if (tile.settlement!.starving) {
      // Red "S" on black left of the village plate, like a starving unit's.
      const tag = this.pool.takeText('S', {
        fontSize: VILLAGE_LABEL_FONT_SIZE,
        fill: THEME.map.damage,
        fontFamily: GameFont.SEMIBOLD,
      });
      tag.anchor.set(1, 0.5);
      const tagRight = x0 - padX - 2;
      tag.position.set(tagRight - padX, 0);
      tag.zIndex = 1;
      const tagBg = this.pool.takeGraphics();
      tagBg.zIndex = 0;
      tagBg
        .roundRect(tagRight - tag.width - padX * 2, -tag.height / 2 - 1, tag.width + padX * 2, tag.height + 2, 2)
        .fill({ color: 0x000000, alpha: 0.7 });
      el.addChild(tagBg);
      el.addChild(tag);
    }
    // The name plate and capacity row sit a little above the village centre.
    const at = { x: world.x, y: world.y - VILLAGE_LABEL_LIFT };
    el.position.set(at.x, at.y);
    this.overlay.addChild(el);
    this.overlayItems.push({ el, world: at });
  }
}
