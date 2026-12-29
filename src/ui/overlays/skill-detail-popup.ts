import type { Application, Container } from 'pixi.js';
import { t } from '../../i18n';
import { gameController } from '../../controller/game-controller';
import { canOpenSkill, hasSkill, SKILLS, skillCost } from '../../game/skills';
import { type Player } from '../../game/players';
import { makeLabel } from '../../gfx/label';
import { THEME } from '../../gfx/theme';
import { Button } from '../kit/button';
import { makeIcon } from '../kit/icon';
import { KeyHints } from '../kit/key-hints';
import { Popup } from '../kit/popup';
import { makeRichLabel } from '../kit/rich-label';
import { makeSkillMedallion } from '../kit/skill-medallion';
import { isTouchDevice } from '../kit/touch';
import { FontSize, type SkillId } from '@enums';

const MEDALLION_SIZE = 72;
/** Room around the medallion for its stroke. */
const MEDALLION_PAD = 8;
const COLUMN_GAP = 12;
const ROW_GAP = 12;
/** Gap below the card to the key-hint line. */
const HINT_GAP = 14;

export interface SkillDetail {
  popup: Popup;
  /** Opens the skill and closes the popup (Enter); null when it can't be opened. */
  open: (() => void) | null;
}

/** Shows a skill's popup in `parent`: medallion, description, price and the open button. Escape and Enter are up to the caller. */
export function showSkillDetail(app: Application, parent: Container, id: SkillId, human: Player, onClose: () => void): SkillDetail {
  const info = SKILLS[id];
  const opened = hasSkill(human, id);
  const canOpen = canOpenSkill(human, id, gameController.getMap());
  const open = (): void => {
    gameController.actions.openSkill(id);
    onClose();
  };

  const buttons: Button[] = [];
  if (!opened) buttons.push(new Button({ label: t('ui.open'), disabled: !canOpen, onClick: open }));
  buttons.push(new Button({ label: opened ? t('common.ok') : t('common.close'), onClick: onClose }));
  const popup = new Popup({ app, title: info.name, buttons, onClose, closeOnBackdrop: true, closeOnEscape: false });

  // A row: the medallion at the left, the description with the status / cost under it at the right.
  const content = popup.content;
  const medallion = makeSkillMedallion({ skill: id, opened, size: MEDALLION_SIZE, app });
  medallion.position.set(MEDALLION_PAD + MEDALLION_SIZE / 2, MEDALLION_PAD + MEDALLION_SIZE / 2);
  content.addChild(medallion);
  const textX = MEDALLION_SIZE + MEDALLION_PAD * 2 + COLUMN_GAP;
  const textW = popup.contentWidth - textX;
  const desc = makeRichLabel(info.description, { fontSize: FontSize.SMALL, fill: THEME.textMuted, width: textW });
  desc.position.set(textX, 0);
  content.addChild(desc);
  const y = desc.height + ROW_GAP;
  if (opened) {
    const state = makeLabel(t('skill.opened'), { fontSize: FontSize.SMALL, fill: THEME.text, wordWrap: true, wordWrapWidth: textW });
    state.position.set(textX, y);
    content.addChild(state);
  } else {
    const label = makeLabel(t('skill.costLabel'), { fontSize: FontSize.SMALL, fill: THEME.text });
    label.position.set(textX, y);
    const coin = makeIcon('gold-32', 18);
    coin.anchor.set(0, 0.5);
    coin.position.set(textX + label.width + 6, y + label.height / 2);
    const price = makeLabel(String(skillCost(id, human.skills.length)), { fontSize: FontSize.SMALL, fill: THEME.text });
    price.position.set(coin.x + 22, y);
    content.addChild(label, coin, price);
  }

  parent.addChild(popup.el);
  popup.finish();
  if (!isTouchDevice()) {
    const hint = new KeyHints([
      ...(opened ? [] : [{ key: 'Enter', label: t('ui.open') }]),
      { key: 'Esc', label: t('common.keyClose') },
    ]);
    hint.position.set((app.screen.width - hint.width) / 2, popup.cardEl.y + popup.height / 2 + HINT_GAP);
    popup.el.addChild(hint);
  }
  return { popup, open: canOpen ? open : null };
}
