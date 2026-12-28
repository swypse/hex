import { t } from '../../i18n';
import type { Container } from 'pixi.js';
import { gameController } from '../../controller/game-controller';
import { hasSkill } from '../../game/skills';
import { networkStock } from '../../game/economy/stock';
import { UNIT_TYPES, UNIT_TYPE_NAMES } from '../../game/units/units';
import { BASE_UNIT_TYPES, TRIBE_SPECIAL_UNIT, TRIBES } from '../../game/tribes';
import type { Player } from '../../game/players';
import { useGameStore } from '../../store/game-store';
import { type UIHost } from '../host';
import { Button } from '../kit/button';
import { makeUnitRow, UNIT_ROW_H, type UnitCostPart } from '../kit/unit-row';
import { makeLabel } from '../../gfx/label';
import { Popup } from '../kit/popup';
import { PopupDialog } from './popup-dialog';
import { FontSize, type UnitType } from '@enums';
import { UNIT_SKILL } from '../../game/units/unit-skills';
import { tileAt } from '../../game/map/tile-index';
import { THEME } from '../../gfx/theme';

const ROW_GAP = 5;
const COL_GAP = 6;
const COL_W = 270;
/** Narrowest row that still holds the longest name and price. */
const MIN_COL_W = 240;
const POPUP_PAD = 40;
const MAX_HEIGHT_SHARE = 0.9;
/** Card height around the list: title, divider and paddings. */
const CARD_CHROME = 80;

/** The special unit types (one per tribe). */
const SPECIAL_TYPES = Object.values(TRIBE_SPECIAL_UNIT) as UnitType[];

function isSpecialType(type: UnitType): boolean {
  return SPECIAL_TYPES.includes(type);
}

function tribeCodeFor(type: UnitType): string {
  return TRIBES.find((tr) => TRIBE_SPECIAL_UNIT[tr.id] === type)?.code ?? 'cats';
}

/** The 7 base playable units every tribe can spawn. */
const BASE_PLAYABLE = BASE_UNIT_TYPES;

/** Types shown in the spawn popup for a player: the 7 base units plus that
 *  player's tribe special unit. */
export function spawnableTypesFor(player: Player): Exclude<UnitType, 'pirate'>[] {
  const special = TRIBE_SPECIAL_UNIT[player.tribe] as Exclude<UnitType, 'pirate'>;
  return [...BASE_PLAYABLE, ...(BASE_PLAYABLE.includes(special) ? [] : [special])];
}

const ARROW_STEPS: Record<string, { dx: number; dy: number }> = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
};

export class SpawnDialog extends PopupDialog {
  /** List index chosen with the keyboard. */
  private selected = 0;
  private showingReasons = false;
  private cols = 1;

  mount(host: UIHost, root: Container): void {
    const s = useGameStore.getState();
    const map = gameController.getMap();
    const selection = s.selection;
    if (!map || !selection) return;
    const village = tileAt(map, selection.q, selection.r);
    const player = s.players[s.localPlayerIndex];
    if (!village || !village.settlement || !player) return;

    // A low, wide screen (a phone on its side) gets a second column instead of scrolling.
    const { width: screenW, height: screenH } = host.app.screen;
    const listH = spawnableTypesFor(player).length * (UNIT_ROW_H + ROW_GAP) - ROW_GAP;
    const low = listH > screenH * MAX_HEIGHT_SHARE - CARD_CHROME;
    this.cols = low && screenW * 0.9 - POPUP_PAD >= 2 * MIN_COL_W + COL_GAP ? 2 : 1;
    const popup = new Popup({
      app: host.app,
      title: t('spawn.title'),
      width: POPUP_PAD + this.cols * COL_W + (this.cols - 1) * COL_GAP,
      maxHeightShare: MAX_HEIGHT_SHARE,
      scrollbar: true,
      onClose: () => useGameStore.getState().setOverlay(null),
    });
    root.addChild(popup.el);
    this.popup = popup;
    this.selected = Math.max(0, this.types().findIndex((type) => this.reasons(type).length === 0));
    this.drawList();
    popup.finish();
    window.addEventListener('keydown', this.onKeyDown);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    super.destroy();
  }

  /** Arrows move the selection over the list, Enter spawns the selected unit (or explains why it can't). */
  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (this.showingReasons) {
        this.drawList();
        return;
      }
      const type = this.types()[this.selected];
      if (!type) return;
      if (this.reasons(type).length > 0) this.drawReasons(type);
      else gameController.actions.spawnSelectedVillage(type);
      return;
    }
    const step = ARROW_STEPS[e.key];
    if (!step || this.showingReasons) return;
    e.preventDefault();
    const col = this.selected % this.cols + step.dx;
    const next = this.selected + step.dx + step.dy * this.cols;
    if (col < 0 || col >= this.cols || next < 0 || next >= this.types().length) return;
    this.selected = next;
    this.drawList();
  };

  private types(): Exclude<UnitType, 'pirate'>[] {
    const s = useGameStore.getState();
    const player = s.players[s.localPlayerIndex];
    if (!player) return BASE_PLAYABLE;
    return spawnableTypesFor(player);
  }

  /** Wood and ore come from the spawning village's network. */
  private stock(): { wood: number; ore: number } {
    const map = gameController.getMap();
    const sel = useGameStore.getState().selection;
    const village = map && sel ? tileAt(map, sel.q, sel.r) : undefined;
    return map && village?.settlement ? networkStock(map, village) : { wood: 0, ore: 0 };
  }

  private cost(type: UnitType, player: Player): UnitCostPart[] {
    const info = UNIT_TYPES[type];
    const stock = this.stock();
    return [
      { icon: 'gold-32', amount: info.price, missing: player.resources.money < info.price },
      { icon: 'wood-32', amount: info.priceWood, missing: stock.wood < info.priceWood },
      { icon: 'ore-32', amount: info.priceOre, missing: stock.ore < info.priceOre },
    ].filter((part) => part.amount > 0);
  }

  private reasons(type: UnitType): string[] {
    const s = useGameStore.getState();
    const player = s.players[s.localPlayerIndex];
    const info = UNIT_TYPES[type];
    const out: string[] = [];
    if (!player) return out;
    if (TRIBE_SPECIAL_UNIT[player.tribe] !== type && isSpecialType(type)) {
      out.push(t('spawn.reasonTribe', { tribe: t(`tribe.${tribeCodeFor(type)}`) }));
    }
    if (player.resources.money < info.price) out.push(t('spawn.reasonMoney', {
      need: info.price,
      have: player.resources.money
    }));
    const stock = this.stock();
    if (info.priceWood > 0 && stock.wood < info.priceWood) out.push(t('spawn.reasonWood', {
      need: info.priceWood,
      have: stock.wood
    }));
    if (info.priceOre > 0 && stock.ore < info.priceOre) out.push(t('spawn.reasonOre', {
      need: info.priceOre,
      have: stock.ore
    }));
    const skill = UNIT_SKILL[type];
    if (skill && !hasSkill(player, skill)) out.push(t('spawn.reasonSkill', { skill: t(`skill.${skill}.name`) }));
    return out;
  }

  private clearContent(): void {
    if (!this.popup) return;
    for (const child of this.popup.content.removeChildren()) child.destroy({ children: true });
    this.popup.setButtons([]);
  }

  private drawList(): void {
    const popup = this.popup;
    const s = useGameStore.getState();
    const player = s.players[s.localPlayerIndex];
    if (!popup || !player) return;
    this.clearContent();
    this.showingReasons = false;
    const width = (popup.contentWidth - (this.cols - 1) * COL_GAP) / this.cols;
    const rowY = (i: number): number => Math.floor(i / this.cols) * (UNIT_ROW_H + ROW_GAP);
    this.types().forEach((type, i) => {
      const skill = UNIT_SKILL[type];
      const row = makeUnitRow({
        tribe: player.tribe,
        type,
        width,
        cost: this.cost(type, player),
        locked: skill && !hasSkill(player, skill) ? t('spawn.needsSkill', { skill: t(`skill.${skill}.name`) }) : undefined,
        highlighted: i === this.selected,
        onClick: () => {
          if (popup.wasDragged) return;
          if (this.reasons(type).length > 0) this.drawReasons(type);
          else gameController.actions.spawnSelectedVillage(type);
        },
      });
      row.position.set((i % this.cols) * (width + COL_GAP), rowY(i));
      popup.content.addChild(row);
    });
    popup.reflow();
    popup.reveal(rowY(this.selected), rowY(this.selected) + UNIT_ROW_H);
  }

  private drawReasons(type: UnitType): void {
    if (!this.popup) return;
    this.clearContent();
    this.showingReasons = true;
    const content = this.popup.content;
    const lines = this.reasons(type);
    const name = makeLabel(t('spawn.cannot', { unit: UNIT_TYPE_NAMES[type] }), {
      fontSize: FontSize.SMALL,
      fill: THEME.white,
    });
    name.position.set(0, 0);
    content.addChild(name);
    let y = name.height + 8;
    for (const line of lines) {
      const t = makeLabel(line, {
        fontSize: FontSize.SMALL,
        fill: THEME.textMuted,
        wordWrap: true,
        wordWrapWidth: this.popup.contentWidth
      });
      t.position.set(0, y);
      y += t.height + 6;
      content.addChild(t);
    }
    const back = new Button({ label: t('common.back'), width: 120, onClick: () => this.drawList() });
    this.popup.setButtons([back]);
    this.popup.reflow();
  }
}
