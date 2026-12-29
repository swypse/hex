import { Container, BitmapText } from 'pixi.js';

import { dominationRoundsLeft } from '../../game/domination';
import { knownTribeName } from '../../game/known-tribe-name';
import { useGameStore } from '../../store/game-store';
import { type UIHost, type Widget } from '../host';
import { makeLabel } from '../../gfx/label';
import { t } from '../../i18n';
import { TURN_BAR_HEIGHT } from './layout';
import { FontSize, GameMode, Screen } from '@enums';
import { THEME } from '../../gfx/theme';

export class HudTurn implements Widget {
  private el: Container | null = null;
  private text: BitmapText | null = null;
  private host: UIHost | null = null;
  private unsub: (() => void) | null = null;
  private onResize: (() => void) | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const el = new Container();
    const fontSize = FontSize.VERY_SMALL;
    const text = makeLabel('', { fontSize, fill: THEME.white });
    text.anchor.set(0.5, 0.5);
    el.addChild(text);
    root.addChild(el);
    this.el = el;
    this.text = text;
    this.layout();
    this.update();
    this.unsub = useGameStore.subscribe(() => this.update());
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  private layout = (): void => {
    if (!this.el || !this.host) return;
    this.el.position.set(0, this.host.app.screen.height - TURN_BAR_HEIGHT);
  };

  private update(): void {
    if (!this.el || !this.text || !this.host) return;
    const s = useGameStore.getState();
    this.el.visible = s.screen === Screen.GAME;
    const local = s.players[s.localPlayerIndex];
    const current = s.players[s.currentPlayerIndex];
    // On another player's (AI or human) turn show only the waiting line —
    // no game-mode / turn-number prefix.
    if (s.watching) {
      this.text.text = t('hud.watchMode', { turn: s.turn });
    } else if (s.pausePromptHidden) {
      this.text.text = t('hud.waitingReconnect', { name: s.pausedName });
    } else if (current && local && current.index !== local.index) {
      const name = knownTribeName(s.players, s.localPlayerIndex, s.currentPlayerIndex);
      this.text.text = t('hud.waitingTurn', { name });
    } else {
      this.text.text = s.tutorial
        ? t('hud.turn.tutorial', { turn: s.turn })
        : t('hud.turn.mode', {
            mode: t(s.mode === GameMode.CAPTURE ? 'mode.capture' : 'mode.turns30'),
            turn: s.turn,
          });
      if (s.domination && !s.gameOver) {
        this.text.text += t('hud.turn.domination', {
          tribe: knownTribeName(s.players, s.localPlayerIndex, s.domination.playerIndex),
          turns: dominationRoundsLeft(s.domination),
        });
      }
    }
    const barW = this.host.app.screen.width;
    this.text.position.set(barW / 2, TURN_BAR_HEIGHT / 2 - 4);
  }

  destroy(): void {
    if (this.unsub) this.unsub();
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.unsub = null;
    this.onResize = null;
    this.el?.destroy({ children: true });
    this.el = null;
    this.text = null;
    this.host = null;
  }
}
