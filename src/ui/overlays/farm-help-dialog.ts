import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { gameController } from '../../controller/game-controller';
import { BUILDING_NAMES } from '../../game/economy/buildings';
import { buildingHelpLines, buildingHelpTitle, FARM_HELP_SKILLS, universityBuildLines } from '../../game/help-texts';
import { type GameMap, type MapTile } from '../../game/map/map-gen';
import { tileAt } from '../../game/map/tile-index';
import { type Player } from '../../game/players';
import { canOpenSkill, hasSkill, SKILLS, skillCost } from '../../game/skills';
import { makeActionButtonIcon } from '../../gfx/action-button-icons';
import { BODY_LINE_HEIGHT, makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { useGameStore } from '../../store/game-store';
import { type UIHost } from '../host';
import { Button } from '../kit/button';
import { Popup } from '../kit/popup';
import { makeRichLabel } from '../kit/rich-label';
import { makeSkillMedallion } from '../kit/skill-medallion';
import { PopupDialog } from './popup-dialog';
import { showSkillDetail, type SkillDetail } from './skill-detail-popup';
import { BuildingKind, FontSize, GameFont, type SkillId } from '@enums';

const LINE_GAP = 6;
const SECTION_GAP = 14;
const DIVIDER_ALPHA = 0.15;
const MEDALLION_SIZE = 56;
/** Room above a medallion for its price badge. */
const BADGE_ROOM = 8;
const NAME_GAP = 8;
const ICON_SIZE = 56;
const ICON_GAP = 12;
const MAX_HEIGHT_SHARE = 0.9;

function selectedTile(): MapTile | undefined {
  const map = gameController.getMap();
  const selection = useGameStore.getState().selection;
  return map && selection ? tileAt(map, selection.q, selection.r) : undefined;
}

export function isFarmSelected(): boolean {
  return selectedTile()?.building?.kind === BuildingKind.FARM;
}

function localPlayer(): Player | undefined {
  const s = useGameStore.getState();
  return s.players[s.localPlayerIndex];
}

/** Farm help: what it gives, the skills behind it and how to build the university Agronomy needs. */
export class FarmHelpDialog extends PopupDialog {
  private host: UIHost | null = null;
  private root: Container | null = null;
  private detail: { id: SkillId; view: SkillDetail } | null = null;
  private unsub: (() => void) | null = null;
  /** What the skill row shows now: a store change that alters it redraws the body. */
  private skillState = '';

  mount(host: UIHost, root: Container): void {
    const tile = selectedTile();
    const close = (): void => useGameStore.getState().setOverlay(null);
    if (!tile) {
      close();
      return;
    }
    this.host = host;
    this.root = root;
    const popup = new Popup({
      app: host.app,
      title: buildingHelpTitle(tile),
      buttons: [new Button({ label: t('common.close'), onClick: close })],
      maxHeightShare: MAX_HEIGHT_SHARE,
      scrollbar: true,
      // Escape closes the skill popup on top first.
      onClose: () => (this.detail ? this.closeSkill() : close()),
    });
    this.popup = popup;
    this.skillState = this.readSkillState();
    this.renderBody(popup);
    this.present(root, popup);
    this.unsub = useGameStore.subscribe(() => this.refresh());
    window.addEventListener('keydown', this.onKeyDown);
  }

  hide(onDone: () => void): void {
    this.closeSkill();
    super.hide(onDone);
  }

  destroy(): void {
    this.unsub?.();
    this.unsub = null;
    window.removeEventListener('keydown', this.onKeyDown);
    this.closeSkill();
    super.destroy();
    this.host = null;
    this.root = null;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' || e.repeat || !this.detail) return;
    e.preventDefault();
    this.detail.view.open?.();
  };

  private readSkillState(): string {
    const human = localPlayer();
    if (!human) return '';
    const map = gameController.getMap();
    return FARM_HELP_SKILLS.map((id) => `${hasSkill(human, id)}:${canOpenSkill(human, id, map)}:${skillCost(id, human.skills.length)}`).join();
  }

  private refresh(): void {
    const state = this.readSkillState();
    if (!this.popup || state === this.skillState) return;
    this.skillState = state;
    this.renderBody(this.popup);
    this.popup.reflow();
    if (this.detail) this.showSkill(this.detail.id);
  }

  private showSkill(id: SkillId): void {
    this.closeSkill();
    const human = localPlayer();
    if (!this.host || !this.root || !human) return;
    this.detail = { id, view: showSkillDetail(this.host.app, this.root, id, human, () => this.closeSkill()) };
  }

  private closeSkill(): void {
    const detail = this.detail;
    this.detail = null;
    detail?.view.popup.destroy();
  }

  private renderBody(popup: Popup): void {
    const map = gameController.getMap();
    const tile = selectedTile();
    if (!map || !tile) return;
    const { content, contentWidth: width } = popup;
    content.removeChildren().forEach((c) => c.destroy({ children: true }));
    let y = this.addLines(content, buildingHelpLines(map, tile), 0, 0, width);
    const human = localPlayer();
    if (human) {
      y = this.addDivider(content, y, width);
      y = this.addSkills(content, y, width, human, map);
    }
    y = this.addDivider(content, y, width);
    this.addUniversity(content, y, width);
  }

  /** Adds wrapped lines with resource icons; returns the y below them. */
  private addLines(content: Container, lines: string[], x: number, y: number, width: number): number {
    for (const line of lines) {
      const label = makeRichLabel(line, { fontSize: FontSize.SMALL, fill: THEME.text, width, lineHeight: BODY_LINE_HEIGHT });
      label.position.set(x, y);
      content.addChild(label);
      y += label.height + LINE_GAP;
    }
    return y;
  }

  private addDivider(content: Container, y: number, width: number): number {
    const top = y + SECTION_GAP - LINE_GAP;
    content.addChild(new Graphics().rect(0, top, width, 1).fill({ color: THEME.white, alpha: DIVIDER_ALPHA }));
    return top + SECTION_GAP;
  }

  /** The skill medallions in a row; one that can be opened now shows its popup on tap. */
  private addSkills(content: Container, y: number, width: number, human: Player, map: GameMap): number {
    const column = width / FARM_HELP_SKILLS.length;
    let bottom = y;
    FARM_HELP_SKILLS.forEach((id, i) => {
      const opened = hasSkill(human, id);
      const canOpen = canOpenSkill(human, id, map);
      const item = new Container();
      item.label = `skill:${id}`;
      item.addChild(makeSkillMedallion({
        skill: id,
        opened,
        reachable: canOpen,
        priceText: opened ? undefined : String(skillCost(id, human.skills.length)),
        size: MEDALLION_SIZE,
        app: this.host?.app,
      }));
      const name = makeLabel(SKILLS[id].name, { fontSize: FontSize.VERY_SMALL, fill: opened || canOpen ? THEME.text : THEME.textMuted });
      name.anchor.set(0.5, 0);
      name.position.set(0, MEDALLION_SIZE / 2 + NAME_GAP);
      item.addChild(name);
      item.position.set(column * (i + 0.5), y + BADGE_ROOM + MEDALLION_SIZE / 2);
      if (canOpen) {
        item.eventMode = 'static';
        item.cursor = 'pointer';
        item.on('pointertap', () => {
          if (!this.popup?.wasDragged) this.showSkill(id);
        });
      }
      content.addChild(item);
      bottom = Math.max(bottom, item.y + name.y + name.height);
    });
    return bottom + LINE_GAP;
  }

  private addUniversity(content: Container, y: number, width: number): void {
    const icon = makeActionButtonIcon(BuildingKind.UNIVERSITY, ICON_SIZE);
    icon.anchor.set(0.5);
    icon.position.set(ICON_SIZE / 2, y + ICON_SIZE / 2);
    const x = ICON_SIZE + ICON_GAP;
    const title = makeLabel(BUILDING_NAMES[BuildingKind.UNIVERSITY], { font: GameFont.SEMIBOLD, fontSize: FontSize.NORMAL, fill: THEME.white });
    title.position.set(x, y);
    content.addChild(icon, title);
    this.addLines(content, universityBuildLines(), x, y + title.height + LINE_GAP, width - x);
  }
}
