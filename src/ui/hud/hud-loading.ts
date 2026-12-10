import { Container } from 'pixi.js';
import { useGameStore } from '../../store/game-store';
import { type UIHost, type Widget } from '../host';
import { makeLoadingLabel, placeLoadingLabel } from '../kit/loading-label';
import { Screen } from '@enums';

export class HudLoading implements Widget {
  private el: Container | null = null;
  private host: UIHost | null = null;
  private unsub: (() => void) | null = null;
  private onResize: (() => void) | null = null;

  mount(host: UIHost, root: Container): void {
    this.host = host;
    const el = new Container();
    el.addChild(makeLoadingLabel());
    root.addChild(el);
    this.el = el;
    this.layout();
    this.update();
    this.unsub = useGameStore.subscribe(() => this.update());
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
  }

  private layout = (): void => {
    if (!this.el || !this.host) return;
    placeLoadingLabel(this.el, this.host.app.screen.width, this.host.app.screen.height);
  };

  private update(): void {
    if (!this.el) return;
    const s = useGameStore.getState();
    this.el.visible = s.screen === Screen.GAME && s.texturesLoading;
  }

  destroy(): void {
    if (this.unsub) this.unsub();
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.unsub = null;
    this.onResize = null;
    this.el?.destroy({ children: true });
    this.el = null;
    this.host = null;
  }
}
