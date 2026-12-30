import { gameController } from '@/controller/game-controller';
import { type Tribe, TRIBES } from '@/game/tribes';
import { t } from '@/i18n';
import { loadSettings } from '@/storage/settings';
import { useGameStore } from '@/store/game-store';
import { AuthStatus, AiDifficulty, ButtonStyle, FontSize, GameMode, Screen, TextStyle, GameFont } from '@enums';
import { BitmapText, Container, Graphics } from 'pixi.js';
import { type ScreenController, type UIHost } from '../host';
import { Button } from '../kit/button';
import { KeyHints, placeKeyHints } from '../kit/key-hints';
import { ButtonGroup } from '../kit/button-group';
import { makeLabel } from '../../gfx/label';
import { makeStyledLabel } from '../../gfx/text-styles';
import { BLOCK_GAP, TITLE_TO_CONTENT } from '../kit/screen-layout';
import { THEME } from '../../gfx/theme';
import { TRIBE_GAP, tribeSlots } from '../kit/tribe-layout';
import { MULTIPLAYER_ENABLED } from '../../util/build-flags';
import { makeTribeOption, type TribeOption } from '../kit/tribe-option';
import { useAuthStore } from '../../auth/auth-store';
import { useResultsStore } from '../../results/results-store';
import { markDirty } from '../../gfx/render-gate';
import { isTouchDevice } from '../kit/touch';
import { ScreenScroll } from '../kit/vertical-scroll';
import { DOMINATION_LEAD, DOMINATION_ROUNDS } from '../../game/domination';
import { quickCaptureTurnsCount, threeStarCaptureScore, TURNS30_LIMIT } from '../../game/game-mode';
import { clamp } from '../../util/math';

const ENEMY_OPTIONS = [1, 2, 3, 4, 5, 6];
const MODE_OPTIONS: GameMode[] = [GameMode.CAPTURE, GameMode.TURNS30];
const DIFFICULTY_OPTIONS: AiDifficulty[] = [AiDifficulty.EASY, AiDifficulty.NORMAL, AiDifficulty.HARD];
// Keyboard rows: tribe, mode, enemies, difficulty, start, back.
const SELECTOR_COUNT = 6;
const TRIBE_ROW = 0;
const MODE_ROW = 1;
const ENEMIES_ROW = 2;
const DIFFICULTY_ROW = 3;
const START_ROW = 4;
const BACK_ROW = 5;
const RADIUS = 28;
/** Tribe grid: 4 tribes per row, wide gaps, large stars and a games line. */
const GRID_COLUMNS = 4;
const GRID_GAP = TRIBE_GAP * 3;
/** Narrower horizontal gap between tribe icons on small screens. */
const SMALL_SCREEN_WIDTH = 600;
const SMALL_GRID_GAP = TRIBE_GAP * 1.5;
/** Room under the enemies selector for the quick-capture hint. */
const HINT_H = 22;
/** Height of the key hints bar with its margins. */
const KEY_HINTS_ROOM = 60;
/** Gap between a selector and the text under it. */
const HINT_TOP = 12;
const GRID_ROW_PAD = 20;
/** Vertical margin above and below the tribe icons block. */
const GRID_MARGIN_Y = 24;
const GRID_OPTION_EXTRAS = { starSize: 20, nameSize: FontSize.NORMAL, plainSelection: true } as const;
// Vertical gap between the tribe grid and the description below it.
const DESC_GAP = 20;


/** Stars and games come from the server's results: only logged-in users have them (never in builds without a server, itch.io). */
function hasResults(): boolean {
  return MULTIPLAYER_ENABLED && useAuthStore.getState().status === AuthStatus.AUTHENTICATED;
}

/** Room kept free under the column: the key hints bar where there is one. */
function bottomRoom(): number {
  return isTouchDevice() ? 16 : KEY_HINTS_ROOM;
}

/** How to win in `mode`. */
function modeDescription(mode: GameMode): string {
  return mode === GameMode.CAPTURE
    ? t('mode.desc.capture', { lead: DOMINATION_LEAD, turns: DOMINATION_ROUNDS })
    : t('mode.desc.turns30', { turns: TURNS30_LIMIT });
}

/** A centred, wrapped label with `texts[selected]`, and the height of the tallest of the texts. */
function makeDescription(texts: string[], selected: number, fontSize: FontSize, wordWrapWidth: number): { label: BitmapText; height: number } {
  const labels = texts.map((text) => makeLabel(text, { fontSize, fill: THEME.textMuted, wordWrap: true, wordWrapWidth, align: 'center', anchor: [0.5, 0] }));
  const height = Math.max(...labels.map((l) => l.height));
  const label = labels[Math.max(0, selected)]!;
  for (const l of labels) if (l !== label) l.destroy();
  return { label, height };
}

export class SetupScreen implements ScreenController {
  private root: Container | null = null;
  private host: UIHost | null = null;
  private scroll: ScreenScroll | null = null;
  private selector = START_ROW;
  private tribe: Tribe = TRIBES[0]!.id;
  private enemies = 3;
  private difficulty: AiDifficulty = loadSettings().aiDifficulty;
  private tribeTitle: BitmapText | null = null;
  private enemiesTitle: BitmapText | null = null;
  private modeTitle: BitmapText | null = null;
  private quickHint: BitmapText | null = null;
  private tribeItems: TribeOption[] = [];
  private unsubResults: (() => void) | null = null;
  private unsubAuth: (() => void) | null = null;
  /** Whether the tribe icons were built with stars and games. */
  private showsResults = false;
  private tribeDesc: BitmapText | null = null;
  private tribeDescH = 0;
  private modeDesc: BitmapText | null = null;
  private modeDescH = 0;
  private enemyGroup: ButtonGroup | null = null;
  private modeGroup: ButtonGroup | null = null;
  private difficultyGroup: ButtonGroup | null = null;
  private startBtn: Button | null = null;
  private backBtn: Button | null = null;
  private hints: KeyHints | null = null;

  mount(host: UIHost): void {
    this.host = host;
    this.root = new Container();
    host.screenLayer.addChild(this.root);
    this.scroll = new ScreenScroll(host.app, this.root, { bottomPad: bottomRoom() });

    this.tribeTitle = makeStyledLabel(t('common.chooseTribe'), TextStyle.H1);
    this.tribeTitle.anchor.set(0.5, 0.5);
    this.enemiesTitle = makeLabel(t('setup.enemies'), { font: GameFont.SEMIBOLD, fontSize: FontSize.NORMAL, fill: THEME.white });
    this.enemiesTitle.anchor.set(0.5, 0.5);
    this.quickHint = makeLabel('', { fontSize: FontSize.SMALL, fill: THEME.textDim });
    this.quickHint.anchor.set(0.5, 0.5);
    this.modeTitle = makeLabel(t('common.mode'), { font: GameFont.SEMIBOLD, fontSize: FontSize.NORMAL, fill: THEME.white });
    this.modeTitle.anchor.set(0.5, 0.5);

    this.buildTribes();
    this.unsubAuth = useAuthStore.subscribe(() => {
      if (this.showsResults === hasResults()) return;
      this.buildTribes();
      this.refresh();
      markDirty();
    });

    // Bests may arrive after the screen opened (session restore, login).
    this.unsubResults = useResultsStore.subscribe(() => {
      this.refreshTribeStats();
    });

    this.enemyGroup = new ButtonGroup({
      items: ENEMY_OPTIONS.map((n) => ({
        label: String(n),
        onClick: () => {
          this.enemies = n;
          this.refresh();
        },
      })),
    });
    this.scroll!.content.addChild(this.enemyGroup);

    this.modeGroup = new ButtonGroup({
      items: MODE_OPTIONS.map((m) => ({
        label: m === GameMode.CAPTURE ? t('mode.capture') : t('mode.turns30'),
        onClick: () => {
          useGameStore.getState().setMode(m);
          this.refresh();
        },
      })),
    });
    this.scroll!.content.addChild(this.modeGroup);

    this.difficultyGroup = new ButtonGroup({
      items: DIFFICULTY_OPTIONS.map((d) => ({
        label: t(d === AiDifficulty.EASY ? 'difficulty.easy' : d === AiDifficulty.NORMAL ? 'difficulty.normal' : 'difficulty.hard'),
        onClick: () => {
          this.difficulty = d;
          this.refresh();
        },
      })),
    });
    this.scroll!.content.addChild(this.difficultyGroup);

    this.startBtn = new Button({
      label: t('setup.start'),
      fontSize: FontSize.BIG,
      paddingX: 48,
      paddingY: 14,
      onClick: () => this.start(),
    });
    this.hints = new KeyHints([
      { key: '↑↓', label: t('common.keySelect') },
      { key: '←→', label: t('common.keyChange') },
      { key: 'Enter', label: t('common.keyConfirm') },
      { key: 'Backspace', label: t('common.keyBack') },
    ]);
    this.hints.visible = !isTouchDevice();
    this.root.addChild(this.hints);

    this.backBtn = new Button({
      label: t('common.back'),
      style: ButtonStyle.TEXT,
      fontSize: FontSize.SMALL,
      onClick: () => this.back(),
    });

    this.scroll!.content.addChild(
      this.tribeTitle,
      this.enemiesTitle,
      this.quickHint,
      this.modeTitle,
      this.startBtn,
      this.backBtn,
    );
    this.refresh();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onResize);
  }

  /** (Re)creates the tribe icons; stars and games need an account to come from. */
  private buildTribes(): void {
    for (const old of this.tribeItems) old.el.destroy({ children: true });
    this.showsResults = hasResults();
    this.tribeItems = TRIBES.map((tr) => {
      const opt = makeTribeOption(
        tr.name,
        `${tr.code}-icon.png`,
        () => {
          this.setTribe(tr.id);
          opt.bounce();
          this.selector = TRIBE_ROW;
          this.refresh();
        },
        tr.id === this.tribe,
        tr.color,
        null,
        { ...GRID_OPTION_EXTRAS, showGames: this.showsResults, hideStars: !this.showsResults, app: this.host!.app },
      );
      this.scroll!.content.addChild(opt.el);
      return opt;
    });
    this.refreshTribeStats();
  }

  private onResize = (): void => {
    this.layout();
  };

  private back(): void {
    useGameStore.getState().setScreen(Screen.START);
  }

  private start(): void {
    gameController.startGame(this.tribe, this.enemies, useGameStore.getState().mode, this.difficulty);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      this.back();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.change(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      this.selector = (this.selector + (e.key === 'ArrowUp' ? -1 : 1) + SELECTOR_COUNT) % SELECTOR_COUNT;
      this.refresh();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (this.selector === BACK_ROW) this.back();
      else this.start();
    }
  };

  /** Sets the selected tribe and cross-fades the screen background to its tint
   *  when it actually changed (no-op when re-selecting the same tribe). */
  private setTribe(id: Tribe): void {
    if (id === this.tribe) return;
    this.tribe = id;
  }

  private cycleMode(dir: number): void {
    const i = MODE_OPTIONS.indexOf(useGameStore.getState().mode);
    useGameStore.getState().setMode(MODE_OPTIONS[(i + dir + MODE_OPTIONS.length) % MODE_OPTIONS.length]!);
    this.refresh();
  }

  /** Stars and games of every tribe in the selected mode. */
  private refreshTribeStats(): void {
    if (!this.showsResults) return;
    const results = useResultsStore.getState();
    const mode = useGameStore.getState().mode;
    TRIBES.forEach((tr, i) => {
      // Unplayed tribes show empty stars.
      this.tribeItems[i]?.setStars(results.starsFor(tr.id, mode) ?? 0);
      this.tribeItems[i]?.setGames(results.gamesFor(tr.id, mode));
    });
    markDirty();
  }

  private change(dir: number): void {
    if (this.selector === TRIBE_ROW) {
      const i = TRIBES.findIndex((t) => t.id === this.tribe);
      const next = (i + dir + TRIBES.length) % TRIBES.length;
      this.setTribe(TRIBES[next]!.id);
      this.tribeItems[next]?.bounce();
    } else if (this.selector === MODE_ROW) {
      this.cycleMode(dir);
      return;
    } else if (this.selector === ENEMIES_ROW) {
      const i = ENEMY_OPTIONS.indexOf(this.enemies);
      this.enemies = ENEMY_OPTIONS[(i + dir + ENEMY_OPTIONS.length) % ENEMY_OPTIONS.length]!;
    } else if (this.selector === DIFFICULTY_ROW) {
      const i = DIFFICULTY_OPTIONS.indexOf(this.difficulty);
      this.difficulty = DIFFICULTY_OPTIONS[(i + dir + DIFFICULTY_OPTIONS.length) % DIFFICULTY_OPTIONS.length]!;
    } else {
      return;
    }
    this.refresh();
  }

  /** Rebuilds the descriptions of the selected tribe and mode, wrapped to the
   *  width of the icon row (`wrapW`). Each block keeps the height of its longest
   *  text so switching never shifts the blocks below. */
  private refreshDescriptions(wrapW: number): void {
    this.tribeDesc?.destroy();
    this.modeDesc?.destroy();
    const tribe = makeDescription(TRIBES.map((tr) => t(`tribe.desc.${tr.code}`)), TRIBES.findIndex((tr) => tr.id === this.tribe), FontSize.NORMAL, wrapW);
    const mode = makeDescription(MODE_OPTIONS.map(modeDescription), MODE_OPTIONS.indexOf(useGameStore.getState().mode), FontSize.SMALL, wrapW);
    this.tribeDesc = tribe.label;
    this.tribeDescH = tribe.height;
    this.modeDesc = mode.label;
    this.modeDescH = mode.height;
    this.scroll!.content.addChild(tribe.label, mode.label);
  }

  private refresh(): void {
    if (!this.root) return;
    const tribeIndex = TRIBES.findIndex((t) => t.id === this.tribe);
    const enemiesIndex = ENEMY_OPTIONS.indexOf(this.enemies);
    const modeIndex = MODE_OPTIONS.indexOf(useGameStore.getState().mode);
    const difficultyIndex = DIFFICULTY_OPTIONS.indexOf(this.difficulty);
    this.tribeItems.forEach((opt, i) => opt.setSelected(i === tribeIndex));
    this.enemyGroup?.buttons.forEach((b, i) => {
      b.selected = i === enemiesIndex;
    });
    this.modeGroup?.buttons.forEach((b, i) => {
      b.selected = i === modeIndex;
    });
    this.difficultyGroup?.buttons.forEach((b, i) => {
      b.selected = i === difficultyIndex;
    });
    this.backBtn!.selected = this.selector === BACK_ROW;
    this.startBtn!.selected = this.selector === START_ROW;
    this.modeTitle!.style.fill = this.selector === MODE_ROW ? THEME.white : THEME.textDim;
    this.enemiesTitle!.style.fill = this.selector === ENEMIES_ROW ? THEME.white : THEME.textDim;
    // Capture mode: the 3-star turn budget grows with the player count (enemies + you).
    const capture = useGameStore.getState().mode === GameMode.CAPTURE;
    this.quickHint!.visible = capture;
    const seats = this.enemies + 1;
    this.quickHint!.text = t('setup.quickCapture', { turns: quickCaptureTurnsCount(seats), score: threeStarCaptureScore(seats) });
    this.refreshTribeStats();
    this.layout();
  }

  private layout(): void {
    if (!this.root || !this.host) return;
    this.layoutContent();
    if (this.hints) {
      const { width, height } = this.host.app.screen;
      placeKeyHints(this.hints, height);
      this.hints.x = (width - this.hints.width) / 2;
    }
    this.scroll?.resize();
    this.scroll?.refresh();
  }

  /** Vertically centres a column of `contentH` and returns the y mapper. */
  private columnTop(contentH: number): number {
    const h = this.host!.app.screen.height;
    return clamp((h - contentH) / 2, 16, Math.max(16, h - contentH - bottomRoom()));
  }

  private layoutContent(): void {
    const w = this.host!.app.screen.width;
    const cx = w / 2;
    const titleH = this.tribeTitle!.height || 30;
    const titleHalf = (this.enemiesTitle?.height || 30) / 2;
    // Names wrap onto two lines for some tribes: size rows by the tallest.
    const labelH = Math.max(16, ...this.tribeItems.map((o) => o.labelHeight));
    // Distance from a circle's centre to the bottom of its caption block.
    const optionDrop = 34 + labelH;
    const rowStep = optionDrop + RADIUS + GRID_ROW_PAD;
    const gap = w < SMALL_SCREEN_WIDTH ? SMALL_GRID_GAP : GRID_GAP;
    const grid = tribeSlots(this.tribeItems.length, gap, GRID_COLUMNS, rowStep);
    const buttonH = this.enemyGroup?.buttonHeight ?? 36;
    const startH = this.startBtn?.height ?? 0;
    const backH = this.backBtn?.boxHeight ?? 0;

    // The first (widest) row, from the left edge of its first icon to the right edge of its last.
    this.refreshDescriptions((RADIUS - grid.slots[0]!.x) * 2);

    const buttonDrop = TITLE_TO_CONTENT + buttonH;
    // All y positions are relative to the title centre.
    const gridTop = TITLE_TO_CONTENT + GRID_MARGIN_Y + RADIUS;
    const gridBottom = gridTop + (grid.rows - 1) * rowStep + optionDrop;
    const descTop = gridBottom + DESC_GAP;
    const cy1 = descTop + this.tribeDescH + BLOCK_GAP + titleHalf;
    const modeDescTop = cy1 + buttonDrop + HINT_TOP;
    const cy2 = modeDescTop + this.modeDescH + BLOCK_GAP + titleHalf;
    // The difficulty buttons have no title: `cy3` is their top.
    const cy3 = cy2 + buttonDrop + HINT_TOP + HINT_H + BLOCK_GAP;
    const startTop = cy3 + buttonH + 30;
    const backTop = startTop + startH + 16;
    const end = backTop + backH;
    // The column starts half a title above the title centre.
    const top = this.columnTop(end + titleH / 2);
    const y = (rel: number): number => rel + titleH / 2 + top;

    this.tribeTitle!.position.set(cx, y(0));
    this.tribeItems.forEach((item, i) => {
      const s = grid.slots[i]!;
      item.el.position.set(cx + s.x, y(gridTop) + s.y);
    });
    this.tribeDesc?.position.set(cx, y(descTop));
    this.modeDesc?.position.set(cx, y(modeDescTop));
    const place = (title: BitmapText | null, group: ButtonGroup | null, cy: number): void => {
      title?.position.set(cx, y(cy));
      group?.position.set(cx - group.groupWidth / 2, y(cy) + TITLE_TO_CONTENT);
    };
    place(this.modeTitle, this.modeGroup, cy1);
    place(this.enemiesTitle, this.enemyGroup, cy2);
    this.quickHint?.position.set(cx, y(cy2) + buttonDrop + HINT_TOP + HINT_H / 2);
    this.difficultyGroup?.position.set(cx - this.difficultyGroup.groupWidth / 2, y(cy3));
    this.startBtn!.position.set(cx - this.startBtn!.width / 2, y(startTop));
    this.backBtn!.position.set(cx - this.backBtn!.boxWidth / 2, y(backTop));
  }

  destroy(): void {
    this.unsubResults?.();
    this.unsubResults = null;
    this.unsubAuth?.();
    this.unsubAuth = null;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onResize);
    this.scroll?.destroy();
    this.scroll = null;
    this.root?.destroy({ children: true });
    this.root = null;
    this.host = null;
    this.tribeItems = [];
    this.tribeDesc?.destroy();
    this.tribeDesc = null;
    this.modeDesc?.destroy();
    this.modeDesc = null;
    this.enemyGroup = null;
    this.modeGroup = null;
    this.difficultyGroup = null;
    this.tribeTitle = null;
    this.enemiesTitle = null;
    this.modeTitle = null;
    this.quickHint = null;
    this.startBtn = null;
    this.backBtn = null;
    this.hints = null;
  }
}
