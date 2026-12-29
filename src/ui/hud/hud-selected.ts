import { Circle, Container, Rectangle } from 'pixi.js';
import { gameController } from '../../controller/game-controller';
import { DESTROY_BUILDING_COST } from '../../game/economy/buildings';
import { isExploredFor } from '../../game/map/explore';
import type { GameMap, MapTile } from '../../game/map/map-gen';
import { tileAt } from '../../game/map/tile-index';
import type { Player } from '../../game/players';
import { canOpenSkill, skillCost } from '../../game/skills';
import { ACTION_BUTTON_ICON_FILES, makeActionButtonIcon } from '../../gfx/action-button-icons';
import { makeSkillIcon, SKILL_ICON_FILES } from '../../gfx/skill-icons';
import { THEME } from '../../gfx/theme';
import { t } from '../../i18n';
import { selectedInfoClosed, setSelectedInfoClosed } from '../../storage/settings';
import { useGameStore } from '../../store/game-store';
import { type UIHost, type Widget } from '../host';
import { makeIcon } from '../kit/icon';
import { makePanel } from '../kit/panel';
import { slide } from '../kit/slide';
import { SCORE_TEXT_Y, TOOLBAR_HEIGHT, TURN_BAR_HEIGHT } from './layout';
import { selectedInfoSections } from './selected-info';
import { type InfoBlock, makeActionBlock, makeSectionBlock, PAD_X } from './selected-info-view';
import { suggestedSkillActions } from './suggested-skills';

/** Time each half of the open/close slide takes. */
const SLIDE_MS = 180;
/** Widest text column; on phones it leaves the map visible beside the panel. */
const MAX_COLUMN_W = 264;
const MAX_SCREEN_SHARE = 0.8;
const PAD_Y = 6;
const BLOCK_GAP = 6;
/** Space between the panel and the toolbar under it. */
const BOTTOM = TOOLBAR_HEIGHT + TURN_BAR_HEIGHT + 8;
/** Kept free above the panel: the season and score line. */
const TOP = SCORE_TEXT_Y + 16;
const CLOSE_SIZE = 26;
const CLOSE_ICON = 11;
const COLLAPSED_ICON = 32;

export class HudSelected implements Widget {
  private el: Container | null = null;
  private host: UIHost | null = null;
  private unsub: (() => void) | null = null;
  private onResize: (() => void) | null = null;
  private measured = 0;
  private closed = false;
  /** Stops the open/close slide in progress; null when nothing is sliding. */
  private cancelSlide: (() => void) | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const el = new Container();
    root.addChild(el);
    this.el = el;
    this.closed = selectedInfoClosed();
    this.layout();
    this.update();
    this.unsub = useGameStore.subscribe(() => this.update());
    this.onResize = () => this.update();
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
  }

  /** I toggles the selected-cell info panel between open and collapsed. */
  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyI' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const s = useGameStore.getState();
    if (s.overlay !== null || s.texturesLoading) return;
    this.setClosed(!this.closed);
  };

  /** Slides what is shown (panel or i icon) out to the left, then the other one in. */
  private setClosed(closed: boolean): void {
    const el = this.el;
    if (!el || this.cancelSlide) return;
    setSelectedInfoClosed(closed);
    if (!el.visible) {
      this.closed = closed;
      this.update();
      return;
    }
    const offscreen = (): number => -el.getLocalBounds().maxX;
    const move = (x: number): void => {
      el.position.x = x;
    };
    this.cancelSlide = slide(0, offscreen(), SLIDE_MS, move, () => {
      this.closed = closed;
      this.update();
      this.cancelSlide = slide(offscreen(), 0, SLIDE_MS, move, () => {
        this.cancelSlide = null;
      });
    });
  }

  private layout = (): void => {
    if (!this.el || !this.host) return;
    // x belongs to the open/close slide.
    this.el.position.y = this.host.app.screen.height - BOTTOM - this.measured;
  };

  private update(): void {
    if (!this.el || !this.host) return;
    const s = useGameStore.getState();
    const selection = s.selection;
    const map = gameController.getMap();
    // Hide the selected-cell info while another player is acting: it would
    // show stale local actions (attacks/builds are not available out of turn).
    if (!selection || !map || s.currentPlayerIndex !== s.localPlayerIndex) {
      this.el.visible = false;
      return;
    }
    const tile = tileAt(map, selection.q, selection.r);
    const human = s.players[s.localPlayerIndex];
    if (!tile || !human || !isExploredFor(tile, human.index)) {
      this.el.visible = false;
      return;
    }
    this.el.visible = true;
    this.el.removeChildren().forEach((c) => c.destroy({ children: true }));
    if (this.closed) this.renderCollapsed();
    else this.renderPanel(map, tile, human);
    this.layout();
  }

  private renderPanel(map: GameMap, tile: MapTile, human: Player): void {
    const el = this.el!;
    const { width: screenW, height: screenH } = this.host!.app.screen;
    const maxW = Math.max(120, Math.min(MAX_COLUMN_W, Math.floor(screenW * MAX_SCREEN_SHARE) - 2 * PAD_X));
    const { players, turn, watching } = useGameStore.getState();
    const blocks = [
      ...selectedInfoSections({ map, tile, players, human, turn, watching }).map((section) => makeSectionBlock(section, maxW)),
      ...this.actionBlocks(map, tile, human),
    ];

    // Low screens (a phone on its side) get a second column instead of a panel taller than the screen.
    const columns = splitColumns(blocks, screenH - BOTTOM - TOP - 2 * PAD_Y);
    let x = 0;
    let height = 0;
    for (const column of columns) {
      const width = Math.max(...column.map((block) => block.width));
      let y = PAD_Y;
      for (const block of column) {
        block.fit(width);
        y += gapAbove(block, y === PAD_Y);
        block.el.position.set(x, y);
        el.addChild(block.el);
        y += block.height;
      }
      x += width + 2 * PAD_X;
      height = Math.max(height, y + PAD_Y);
    }
    this.measured = height;
    el.addChildAt(makePanel(x, height, { fill: THEME.dialogBg, alpha: 1, rightRadiusOnly: true, squareTopRight: true }), 0);

    // The close button is a tab pinned to the panel's right side, level with its top.
    const close = new Container();
    const closeIcon = makeIcon('close-32', CLOSE_ICON);
    closeIcon.position.set(CLOSE_SIZE / 2, CLOSE_SIZE / 2);
    close.addChild(makePanel(CLOSE_SIZE, CLOSE_SIZE, { fill: THEME.dialogBg, alpha: 1, rightRadiusOnly: true }), closeIcon);
    close.eventMode = 'static';
    close.cursor = 'pointer';
    // Taps a little outside the tab count too: it is small for a finger.
    close.hitArea = new Rectangle(0, -8, CLOSE_SIZE + 10, CLOSE_SIZE + 18);
    close.on('pointertap', () => this.setClosed(true));
    close.position.set(x, 0);
    el.addChild(close);
  }

  /** Skills worth opening for this hex, then demolishing your own building. */
  private actionBlocks(map: GameMap, tile: MapTile, human: Player): InfoBlock[] {
    const s = useGameStore.getState();
    const blocks = suggestedSkillActions(tile, human).map(({ id, label }) => makeActionBlock({
      icon: SKILL_ICON_FILES[id] ? makeSkillIcon(SKILL_ICON_FILES[id], 32) : new Container(),
      label,
      price: skillCost(id, human.skills.length),
      disabled: s.aiActive || !canOpenSkill(human, id, map),
      highlighted: !!s.tutorial && s.tutorialHighlightSkills.includes(id),
      onTap: () => gameController.actions.openSkill(id),
    }));
    if (tile.building && tile.ownedBy === human.index) {
      blocks.push(makeActionBlock({
        icon: makeActionButtonIcon(ACTION_BUTTON_ICON_FILES['disband']!, 32),
        label: t('action.demolish'),
        price: DESTROY_BUILDING_COST,
        disabled: s.aiActive || human.resources.money < DESTROY_BUILDING_COST,
        onTap: () => gameController.actions.destroySelectedBuilding(),
      }));
    }
    return blocks;
  }

  private renderCollapsed(): void {
    if (!this.el || !this.host) return;
    this.measured = COLLAPSED_ICON;
    const holder = new Container();
    const icon = makeActionButtonIcon('action-info', COLLAPSED_ICON);
    icon.position.set(COLLAPSED_ICON / 2, COLLAPSED_ICON / 2);
    holder.addChild(icon);
    holder.eventMode = 'static';
    holder.cursor = 'pointer';
    holder.hitArea = new Circle(COLLAPSED_ICON / 2, COLLAPSED_ICON / 2, COLLAPSED_ICON / 2);
    holder.on('pointertap', () => this.setClosed(false));
    this.el.addChild(holder);
  }

  destroy(): void {
    this.cancelSlide?.();
    this.cancelSlide = null;
    if (this.unsub) this.unsub();
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.unsub = null;
    this.onResize = null;
    this.el?.destroy({ children: true });
    this.el = null;
    this.host = null;
  }
}

/** Space between a block and the one before it in its column. */
function gapAbove(block: InfoBlock, isFirst: boolean): number {
  return isFirst || block.tight ? 0 : BLOCK_GAP;
}

/** Fills columns top to bottom, starting a new one when the next block would not fit. */
function splitColumns(blocks: readonly InfoBlock[], maxH: number): InfoBlock[][] {
  const columns: InfoBlock[][] = [[]];
  let h = 0;
  for (const block of blocks) {
    const column = columns[columns.length - 1]!;
    const added = gapAbove(block, column.length === 0) + block.height;
    if (column.length > 0 && h + added > maxH) {
      columns.push([block]);
      h = block.height;
      continue;
    }
    h += added;
    column.push(block);
  }
  return columns;
}
