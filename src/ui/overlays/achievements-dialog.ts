import { t } from '../../i18n';
import { Container } from 'pixi.js';
import { ACHIEVEMENTS, achievementProgress, type AchievementInfo } from '../../game/achievements';
import { useGameStore } from '../../store/game-store';
import { gameController } from '../../controller/game-controller';
import { type UIHost } from '../host';
import { Button } from '../kit/button';
import { makeLabel } from '../../gfx/label';
import { makeAchievementChip } from '../kit/tribe-chip';
import { Popup } from '../kit/popup';
import { FontSize, GameFont } from '@enums';
import { THEME } from '../../gfx/theme';

const ROW_ICON = 64;
const ICON_LABEL_GAP = 18;
const ROW_GAP = 18;
/** Room for "+200 pts" at the right edge. */
const SCORE_WIDTH = 80;
const DETAIL_ICON = 64;
const DETAIL_GAP = 14;
const PROGRESS_GAP = 2;
const OPENED_BORDER_COLOR = THEME.brand;
const OPENED_BORDER_WIDTH = 4;
const CHIP_BG = THEME.chipBg;

export class AchievementsDialog {
  private popup: Popup | null = null;
  private detail: Popup | null = null;
  private host: UIHost | null = null;
  private root: Container | null = null;

  private close(): void {
    useGameStore.getState().setOverlay(null);
  }

  mount(host: UIHost, root: Container): void {
    this.host = host;
    this.root = root;
    const s = useGameStore.getState();
    const local = s.players[s.localPlayerIndex];
    if (!local) {
      this.close();
      return;
    }
    const opened = new Set(local.achievements ?? []);

    const close = new Button({ label: t('common.close'), onClick: () => this.close() });
    const popup = new Popup({
      app: host.app,
      title: t('ach.dialog-title'),
      scrollbar: true,
      buttons: [close],
      onClose: () => this.close(),
    });
    const cw = popup.contentWidth;
    const listW = cw - OPENED_BORDER_WIDTH * 2;
    const labelW = Math.max(80, listW - ROW_ICON - ICON_LABEL_GAP - SCORE_WIDTH);

    const list = new Container();
    let y = 0;
    const ordered = [
      ...ACHIEVEMENTS.filter((a) => opened.has(a.id)),
      ...ACHIEVEMENTS.filter((a) => !opened.has(a.id)),
    ];
    for (const a of ordered) {
      const row = new Container();
      const chip = makeAchievementChip(a.icon, ROW_ICON, {
        app: host.app,
        bgColor: CHIP_BG,
        border: opened.has(a.id) ? { width: OPENED_BORDER_WIDTH, color: OPENED_BORDER_COLOR } : undefined,
      });
      const name = makeLabel(t(a.nameKey), {
        font: GameFont.SEMIBOLD,
        fontSize: FontSize.SMALL,
        fill: opened.has(a.id) ? THEME.white : THEME.textDim,
        wordWrap: true,
        wordWrapWidth: labelW,
      });
      // Unopened achievements show how far along the player is, under the name.
      const prog = opened.has(a.id) ? null : achievementProgress(gameController.getMap(), local, a.id);
      const progress = prog
        ? makeLabel(t(a.progressKey, { current: prog.current, target: prog.target }), {
          fontSize: FontSize.VERY_SMALL,
          fill: THEME.textMuted,
          wordWrap: true,
          wordWrapWidth: labelW,
        })
        : null;
      const textH = name.height + (progress ? PROGRESS_GAP + progress.height : 0);
      const rowH = Math.max(ROW_ICON, textH);
      name.position.set(ROW_ICON + ICON_LABEL_GAP, (rowH - textH) / 2);
      if (progress) progress.position.set(ROW_ICON + ICON_LABEL_GAP, (rowH - textH) / 2 + name.height + PROGRESS_GAP);
      chip.position.set(ROW_ICON / 2, rowH / 2);
      const score = makeLabel(`+${t('stats.pts', { score: a.points })}`, {
        fontSize: FontSize.SMALL,
        fill: opened.has(a.id) ? THEME.highlight : THEME.textDim,
      });
      score.anchor.set(1, 0.5);
      score.position.set(listW, rowH / 2);
      row.addChild(chip, name, score);
      if (progress) row.addChild(progress);
      row.eventMode = 'static';
      row.cursor = 'pointer';
      row.on('pointertap', () => this.openDetail(a));
      row.position.set(0, y);
      list.addChild(row);
      y += rowH + ROW_GAP;
    }
    list.position.set(OPENED_BORDER_WIDTH, OPENED_BORDER_WIDTH);
    popup.content.addChild(list);

    root.addChild(popup.el);
    this.popup = popup;
    popup.finish();
  }

  private openDetail(a: AchievementInfo): void {
    if (!this.host || !this.root) return;
    this.closeDetail();
    const local = useGameStore.getState().players[useGameStore.getState().localPlayerIndex];
    const opened = new Set(local?.achievements ?? []);
    const close = new Button({ label: t('common.close'), onClick: () => this.closeDetail() });
    const popup = new Popup({
      app: this.host.app,
      title: t(a.nameKey),
      buttons: [close],
      width: 360,
      onClose: () => this.closeDetail(),
    });
    const cw = popup.contentWidth;
    const chip = makeAchievementChip(a.icon, DETAIL_ICON, {
      app: this.host.app,
      bgColor: CHIP_BG,
      border: opened.has(a.id) ? { width: OPENED_BORDER_WIDTH, color: OPENED_BORDER_COLOR } : undefined,
    });
    chip.position.set(cw / 2, DETAIL_ICON / 2);
    popup.content.addChild(chip);
    const desc = makeLabel(t(a.descKey), {
      fontSize: FontSize.SMALL,
      fill: THEME.text,
      wordWrap: true,
      wordWrapWidth: cw,
    });
    desc.position.set(0, DETAIL_ICON + DETAIL_GAP);
    popup.content.addChild(desc);
    const score = makeLabel(t('ach.scoreLine', { points: a.points }), {
      fontSize: FontSize.SMALL,
      fill: THEME.highlight,
      wordWrap: true,
      wordWrapWidth: cw,
    });
    score.position.set(0, DETAIL_ICON + DETAIL_GAP + desc.height + 10);
    popup.content.addChild(score);
    this.root.addChild(popup.el);
    this.detail = popup;
    popup.finish();
  }

  private closeDetail(): void {
    this.detail?.destroy();
    this.detail = null;
  }

  hide(onDone: () => void): void {
    if (this.popup) this.popup.animateOut(onDone);
    else onDone();
  }

  destroy(): void {
    this.closeDetail();
    this.popup?.destroy();
    this.popup = null;
    this.root = null;
    this.host = null;
  }
}
