import { gameController } from '@/controller/game-controller';
import { clampAiCount, maxAiFor } from '@/game/lobby-limits';
import { type Tribe, tribeById, TRIBES } from '@/game/tribes';
import { t } from '@/i18n';
import { buildJoinLink, consumePendingJoin } from '@/net/join-link';
import { playerName, setPlayerName } from '@/storage/settings';
import { useGameStore } from '@/store/game-store';
import { ConnectionState, FontSize, GameMode, LobbyRole, LobbyView, Screen, GameFont } from '@enums';
import { Container } from 'pixi.js';
import { type ScreenController, type UIHost } from '../host';
import { Button } from '../kit/button';
import { ButtonGroup } from '../kit/button-group';
import { makeLabel } from '../../gfx/label';
import { BLOCK_GAP, TITLE_TO_CONTENT } from '../kit/screen-layout';
import { TextInputOverlay } from '../kit/text-input-overlay';
import { positionTribes, TRIBE_GAP, TRIBE_ROW_STEP, TRIBE_STARS_HEIGHT } from '../kit/tribe-layout';
import { makeTribeOption } from '../kit/tribe-option';
import { useResultsStore } from '../../results/results-store';
import { isTouchDevice } from '../kit/touch';
import { ScreenScroll } from '../kit/vertical-scroll';
import { THEME } from '../../gfx/theme';



const HOST_NAV_ITEMS = 6;
// Tribe option circle radius (matches makeTribeOption), used to place the
// tribe row below its heading like the setup screen.
const RADIUS = 28;
const CREATE_ROOM_FOCUS = HOST_NAV_ITEMS - 2;

export class LobbyScreen implements ScreenController {
  private root: Container | null = null;
  private host: UIHost | null = null;
  private scroller: ScreenScroll | null = null;
  private view: LobbyView = LobbyView.MENU;
  private mode: GameMode = GameMode.CAPTURE;
  private humans = 2;
  private aiCount = 1;
  private tribe: Tribe = TRIBES[0]!.id;
  private name = playerName();
  private code = '';
  private focus = 0;
  private menuIndex = 0;
  private menuButtons: Button[] = [];
  private inputs: TextInputOverlay[] = [];
  private createBtn: Button | null = null;
  private joinBtn: Button | null = null;
  private unsub: (() => void) | null = null;
  private unsubResults: (() => void) | null = null;
  private onResize: (() => void) | null = null;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private lastWidth = 0;

  mount(host: UIHost): void {
    this.host = host;
    this.root = new Container();
    host.screenLayer.addChild(this.root);
    // Arriving via a share link ?join=<code> opens the join screen prefilled.
    const joinCode = consumePendingJoin();
    if (joinCode) {
      this.view = LobbyView.JOIN;
      this.code = joinCode;
    }
    this.render();
    this.unsub = useGameStore.subscribe(() => this.render());
    this.unsubResults = useResultsStore.subscribe(() => this.render());
    this.lastWidth = host.app.screen.width;
    this.onResize = () => {
      const width = this.host?.app.screen.width ?? this.lastWidth;
      if (width === this.lastWidth) return;
      this.lastWidth = width;
      this.render();
    };
    window.addEventListener('resize', this.onResize);
    this.onKeyDown = (e) => this.handleKey(e);
    window.addEventListener('keydown', this.onKeyDown);
  }

  private render(): void {
    if (!this.root || !this.host) return;
    this.scroller?.destroy();
    this.scroller = null;
    for (const i of this.inputs) i.destroy();
    this.inputs = [];
    this.createBtn = null;
    this.joinBtn = null;
    this.menuButtons = [];
    while (this.root.children.length > 0) {
      this.root.removeChildAt(0).destroy({ children: true });
    }
    this.scroller = new ScreenScroll(this.host.app, this.root);
    const s = useGameStore.getState();
    if (this.view === LobbyView.MENU && !s.lobby) this.renderMenu();
    else if (this.view === LobbyView.HOST && !s.lobby) this.renderHost();
    else if (this.view === LobbyView.JOIN && !s.lobby) this.renderJoin();
    else this.renderRoom();
    this.scroller.resize();
    this.scroller.refresh();
  }

  private get viewContent(): Container {
    return this.scroller?.content ?? this.root!;
  }

  private title(text: string): void {
    const t = makeLabel(text, { font: GameFont.SEMIBOLD, fontSize: FontSize.BIG, fill: THEME.white });
    t.anchor.set(0.5, 0.5);
    t.position.set(this.host!.app.screen.width / 2, 48);
    this.viewContent.addChild(t);
  }

  private renderMenu(): void {
    this.title(t('lobby.title'));
    const cx = this.host!.app.screen.width / 2;
    const hostBtn = new Button({
      label: t('lobby.hostGame'), width: 240, onClick: () => {
        this.view = LobbyView.HOST;
        this.render();
      }
    });
    const joinBtn = new Button({
      label: t('lobby.joinGame'), width: 240, onClick: () => {
        this.view = LobbyView.JOIN;
        this.render();
      }
    });
    const back = new Button({
      label: t('common.back'),
      width: 240,
      onClick: () => useGameStore.getState().setScreen(Screen.START)
    });
    hostBtn.position.set(cx - 120, 160);
    joinBtn.position.set(cx - 120, 230);
    back.position.set(cx - 120, 300);
    this.menuButtons = [hostBtn, joinBtn, back];
    this.menuIndex = Math.min(this.menuIndex, this.menuButtons.length - 1);
    this.updateMenuSelection();
    this.viewContent.addChild(hostBtn, joinBtn, back);

    const hint = makeLabel(t('lobby.menuHint'), { fontSize: FontSize.VERY_SMALL, fill: THEME.textDim });
    hint.visible = !isTouchDevice();
    hint.anchor.set(0.5, 0.5);
    hint.position.set(cx, 360);
    this.viewContent.addChild(hint);
  }

  private updateMenuSelection(): void {
    this.menuButtons.forEach((b, i) => {
      b.selected = i === this.menuIndex;
    });
  }

  private updateCreate(): void {
    if (this.createBtn) {
      this.createBtn.disabled = !(this.name.trim().length > 0 && this.humans + this.aiCount >= 2);
    }
  }

  private createRoom(): void {
    if (this.name.trim().length > 0 && this.humans + this.aiCount >= 2) {
      gameController.hostGame({
        mode: this.mode,
        totalPlayers: this.humans + this.aiCount,
        aiCount: this.aiCount,
        name: this.name.trim(),
        tribe: this.tribe
      });
    }
  }

  private handleKey(e: KeyboardEvent): void {
    if (useGameStore.getState().lobby) return;
    if (this.view === LobbyView.MENU) {
      this.handleMenuKey(e);
      return;
    }
    if (this.view !== LobbyView.HOST) return;
    // Ignore keys while the name field is being edited.
    if (document.activeElement instanceof HTMLInputElement) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.focus = (this.focus - 1 + HOST_NAV_ITEMS) % HOST_NAV_ITEMS;
      this.render();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.focus = (this.focus + 1) % HOST_NAV_ITEMS;
      this.render();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.changeGroup(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (this.focus === HOST_NAV_ITEMS - 1) {
        this.view = LobbyView.MENU;
        this.render();
      } else {
        this.createRoom();
      }
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      this.view = LobbyView.MENU;
      this.render();
    }
  }

  private handleMenuKey(e: KeyboardEvent): void {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.menuIndex = (this.menuIndex - 1 + this.menuButtons.length) % this.menuButtons.length;
      this.updateMenuSelection();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.menuIndex = (this.menuIndex + 1) % this.menuButtons.length;
      this.updateMenuSelection();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.menuButtons[this.menuIndex]?.trigger();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      useGameStore.getState().setScreen(Screen.START);
    }
  }

  private changeGroup(dir: number): void {
    if (this.focus >= CREATE_ROOM_FOCUS) return;
    if (this.focus === 0) {
      const i = TRIBES.findIndex((t) => t.id === this.tribe);
      this.tribe = TRIBES[(i + dir + TRIBES.length) % TRIBES.length]!.id;
    } else if (this.focus === 1) {
      const opts = [2, 3, 4, 5, 6, 7];
      const i = opts.indexOf(this.humans);
      this.humans = opts[(i + dir + opts.length) % opts.length]!;
      this.aiCount = clampAiCount(this.aiCount, this.humans);
    } else if (this.focus === 2) {
      const aiChoices = maxAiFor(this.humans) + 1;
      const opts = Array.from({ length: aiChoices }, (_, i) => i);
      const i = opts.indexOf(this.aiCount);
      this.aiCount = opts[(i + dir + opts.length) % opts.length]!;
    } else if (this.focus === 3) {
      const opts: GameMode[] = [GameMode.CAPTURE, GameMode.TURNS30];
      const i = opts.indexOf(this.mode);
      this.mode = opts[(i + dir + opts.length) % opts.length]!;
    }
    this.render();
  }

  private groupLabel(text: string, group: number): ReturnType<typeof makeLabel> {
    const label = makeLabel(text, { fontSize: FontSize.NORMAL, fill: this.focus === group ? THEME.white : THEME.textDim });
    label.anchor.set(0.5, 0.5);
    return label;
  }

  private renderHost(): void {
    const cx = this.host!.app.screen.width / 2;
    this.title(t('lobby.hostGame'));

    const nameInput = new TextInputOverlay({
      x: cx - 100, y: 110, width: 200, height: 34, value: this.name,
      onChange: (v) => {
        this.name = v;
        setPlayerName(v);
        this.updateCreate();
      },
    });
    this.inputs.push(nameInput);
    this.viewContent.addChild(nameInput.container);

    // Tribe block top, matching the setup screen's heading-to-content rhythm.
    const tribeLabel = this.groupLabel(t('common.chooseTribe'), 0);
    tribeLabel.position.set(cx, 170);
    this.viewContent.addChild(tribeLabel);
    const tribeOpts: Container[] = [];
    let tribeLabelH = 14;
    TRIBES.forEach((tr) => {
      const opt = makeTribeOption(tr.name, `${tr.code}-icon.png`, () => {
        this.tribe = tr.id;
        this.render();
      }, tr.id === this.tribe, tr.color, useResultsStore.getState().starsFor(tr.id), { app: this.host!.app });
      tribeOpts.push(opt.el);
      if (opt.labelHeight > tribeLabelH) tribeLabelH = opt.labelHeight;
      this.viewContent.addChild(opt.el);
    });
    const tribeRows = positionTribes(cx, 170 + TITLE_TO_CONTENT + RADIUS, tribeOpts, TRIBE_GAP * 2);
    // Block bottom = last tribe row's bottom (circle + label column).
    const tribeOptionLabelH = tribeLabelH;
    const tribeBottom = 170 + TITLE_TO_CONTENT + RADIUS + (tribeRows - 1) * TRIBE_ROW_STEP + RADIUS + 34 + tribeOptionLabelH;
    const titleHalf = tribeLabel.height / 2;

    // Human players block.
    const humansHeading = tribeBottom + BLOCK_GAP + titleHalf;
    const humansLabel = this.groupLabel(t('lobby.humans'), 1);
    humansLabel.position.set(cx, humansHeading);
    this.viewContent.addChild(humansLabel);
    const humanOpts = [2, 3, 4, 5, 6, 7];
    const humansGroup = new ButtonGroup({
      items: humanOpts.map((n) => ({
        label: String(n),
        onClick: () => {
          this.humans = n;
          this.aiCount = clampAiCount(this.aiCount, n);
          this.render();
        },
      })),
    });
    const humansTop = humansHeading + TITLE_TO_CONTENT;
    humansGroup.position.set(cx - humansGroup.groupWidth / 2, humansTop);
    humansGroup.buttons.forEach((b, i) => {
      b.selected = humanOpts[i] === this.humans;
    });
    this.viewContent.addChild(humansGroup);
    const humansBottom = humansTop + humansGroup.buttonHeight;

    // AI opponents block.
    const aiHeading = humansBottom + BLOCK_GAP + titleHalf;
    const aiLabel = this.groupLabel(t('lobby.ai'), 2);
    aiLabel.position.set(cx, aiHeading);
    this.viewContent.addChild(aiLabel);
    const aiChoices = maxAiFor(this.humans) + 1;
    const aiOpts = Array.from({ length: aiChoices }, (_, i) => i);
    const aiGroup = new ButtonGroup({
      items: aiOpts.map((n) => ({
        label: String(n),
        onClick: () => {
          this.aiCount = n;
          this.render();
        },
      })),
    });
    const aiTop = aiHeading + TITLE_TO_CONTENT;
    aiGroup.position.set(cx - aiGroup.groupWidth / 2, aiTop);
    aiGroup.buttons.forEach((b, i) => {
      b.selected = aiOpts[i] === this.aiCount;
    });
    this.viewContent.addChild(aiGroup);
    const aiBottom = aiTop + aiGroup.buttonHeight;

    const total = makeLabel(
      t('lobby.total', { total: this.humans + this.aiCount, humans: this.humans, ai: this.aiCount }),
      { fontSize: FontSize.SMALL, fill: THEME.text },
    );
    total.anchor.set(0.5, 0.5);
    const totalTop = aiBottom + BLOCK_GAP;
    total.position.set(cx, totalTop);
    this.viewContent.addChild(total);

    // Mode block.
    const modeHeading = totalTop + total.height + BLOCK_GAP + titleHalf;
    const modeLabel = this.groupLabel(t('common.mode'), 3);
    modeLabel.position.set(cx, modeHeading);
    this.viewContent.addChild(modeLabel);
    const modeOpts: GameMode[] = [GameMode.CAPTURE, GameMode.TURNS30];
    const modeGroup = new ButtonGroup({
      items: ([GameMode.CAPTURE, GameMode.TURNS30] as GameMode[]).map((m) => ({
        label: t(m === GameMode.CAPTURE ? 'mode.capture' : 'mode.turns30'),
        onClick: () => {
          this.mode = m;
          this.render();
        },
      })),
    });
    const modeTop = modeHeading + TITLE_TO_CONTENT;
    modeGroup.position.set(cx - modeGroup.groupWidth / 2, modeTop);
    modeGroup.buttons.forEach((b, i) => {
      b.selected = modeOpts[i] === this.mode;
    });
    this.viewContent.addChild(modeGroup);
    const modeBottom = modeTop + modeGroup.buttonHeight;

    this.createBtn = new Button({
      label: t('lobby.createRoom'),
      width: 240,
      selected: this.focus === CREATE_ROOM_FOCUS,
      onClick: () => this.createRoom()
    });
    const back = new Button({
      label: t('common.back'),
      width: 96,
      fontSize: FontSize.SMALL,
      selected: this.focus === HOST_NAV_ITEMS - 1,
      onClick: () => {
        this.view = LobbyView.MENU;
        this.render();
      }
    });
    const startTop = modeBottom + 30;
    this.createBtn.position.set(cx - 120, startTop);
    back.position.set(cx - 48, startTop + this.createBtn.height + 16);
    this.viewContent.addChild(this.createBtn, back);
    this.updateCreate();

    const hint = makeLabel(t('lobby.hostHint'), { fontSize: FontSize.VERY_SMALL, fill: THEME.textDim });
    hint.visible = !isTouchDevice();
    hint.anchor.set(0.5, 0.5);
    hint.position.set(cx, startTop + this.createBtn.height + 16 + back.height + 16);
    this.viewContent.addChild(hint);
  }

  private updateJoin(): void {
    if (this.joinBtn) {
      this.joinBtn.disabled = !(this.code.trim().length === 6 && this.name.trim().length > 0);
    }
  }

  private renderJoin(): void {
    const cx = this.host!.app.screen.width / 2;
    const s = useGameStore.getState();
    this.title(t('lobby.joinGame'));
    let y = 130;

    const codeInput = new TextInputOverlay({
      x: cx - 100, y, width: 200, height: 34, value: this.code,
      transform: (v) => v.toUpperCase(),
      onChange: (v) => {
        this.code = v;
        this.updateJoin();
      },
    });
    this.inputs.push(codeInput);
    this.viewContent.addChild(codeInput.container);
    y += 60;

    const nameInput = new TextInputOverlay({
      x: cx - 100, y, width: 200, height: 34, value: this.name,
      onChange: (v) => {
        this.name = v;
        setPlayerName(v);
        this.updateJoin();
      },
    });
    this.inputs.push(nameInput);
    this.viewContent.addChild(nameInput.container);
    y += 60;

    this.joinBtn = new Button({
      label: t('lobby.join'),
      width: 200,
      onClick: () => gameController.joinGame(this.code.trim(), this.name.trim())
    });
    this.joinBtn.position.set(cx - 100, y);
    this.viewContent.addChild(this.joinBtn);
    this.updateJoin();
    y += 60;

    if (s.connection === ConnectionState.CONNECTING) {
      const c = makeLabel(t('lobby.connecting'), { fontSize: FontSize.NORMAL, fill: THEME.text });
      c.anchor.set(0.5, 0.5);
      c.position.set(cx, y);
      this.viewContent.addChild(c);
      y += 30;
    } else if (s.connection === ConnectionState.ERROR) {
      const e = makeLabel(t('lobby.connectionFailed'), { fontSize: FontSize.NORMAL, fill: THEME.status.errorText });
      e.anchor.set(0.5, 0.5);
      e.position.set(cx, y);
      this.viewContent.addChild(e);
      y += 30;
    }

    const back = new Button({
      label: t('common.back'), width: 200, onClick: () => {
        this.view = LobbyView.MENU;
        this.render();
      }
    });
    back.position.set(cx - 100, y);
    this.viewContent.addChild(back);
  }

  private renderRoom(): void {
    const s = useGameStore.getState();
    const lobby = s.lobby!;
    const cx = this.host!.app.screen.width / 2;
    const isHost = lobby.role === LobbyRole.HOST;
    const joined = lobby.players;
    const humanSlots = Math.max(1, lobby.totalPlayers - lobby.aiCount);
    const canStart = joined.length === humanSlots && joined.every((p) => p.ready && p.tribeId !== null);
    const me = joined.find((p) => p.peerId === s.myPeerId);
    const myPeerId = isHost ? (joined.find((p) => p.isHost)?.peerId ?? '') : s.myPeerId;

    this.title(isHost ? t('lobby.yourRoom') : t('lobby.room'));
    const code = makeLabel(t('lobby.code', { code: lobby.code }), { fontSize: FontSize.NORMAL, fill: THEME.white });
    code.anchor.set(0.5, 0.5);
    let copyBtn: Button | null = null;
    copyBtn = new Button({
      label: t('lobby.copy'),
      width: 80,
      onClick: () => {
        void navigator.clipboard.writeText(lobby.code).catch(() => {
        });
        copyBtn?.setLabel(t('lobby.copied'));
        setTimeout(() => {
          if (copyBtn && !copyBtn.destroyed) copyBtn.setLabel('Copy');
        }, 1500);
      },
    });
    const rowW = code.width + 8 + copyBtn.width;
    code.position.set(cx - rowW / 2 + code.width / 2, 90);
    copyBtn.position.set(cx - rowW / 2 + code.width + 8, 90 - copyBtn.height / 2);
    this.viewContent.addChild(code, copyBtn);

    let joinLinkBtn: Button | null = null;
    if (isHost) {
      joinLinkBtn = new Button({
        label: t('lobby.copyLink'),
        width: 240,
        onClick: () => {
          void navigator.clipboard.writeText(buildJoinLink(lobby.code)).catch(() => {
          });
          joinLinkBtn?.setLabel(t('lobby.copied'));
          setTimeout(() => {
            if (joinLinkBtn && !joinLinkBtn.destroyed) joinLinkBtn.setLabel('Copy join link');
          }, 1500);
        },
      });
      joinLinkBtn.position.set(cx - 120, 128);
      this.viewContent.addChild(joinLinkBtn);
    }

    let y = isHost ? 190 : 150;
    for (const p of joined) {
      const tribeName = p.tribeId !== null ? (tribeById(p.tribeId)?.name ?? '') : '';
      const row = makeLabel(
        `${p.name || '...'}${tribeName ? ` - ${tribeName}` : ''}${p.isHost ? ' ' + t('lobby.hostMarker') : ''}${p.ready ? ' ' + t('lobby.readyMarker') : ''}`,
        { fontSize: FontSize.NORMAL, fill: THEME.text },
      );
      row.anchor.set(0.5, 0.5);
      row.position.set(cx, y);
      this.viewContent.addChild(row);
      y += 34;
    }
    y += 20;

    const tribeLabel = makeLabel(t('common.chooseTribe'), { font: GameFont.SEMIBOLD, fontSize: FontSize.BIG, fill: THEME.white });
    tribeLabel.anchor.set(0.5, 0.5);
    tribeLabel.position.set(cx, y);
    this.viewContent.addChild(tribeLabel);
    y += 54;
    const hostTribeId = joined.find((p) => p.isHost)?.tribeId ?? -1;
    const ownTribeId = isHost ? hostTribeId : (me?.tribeId ?? -1);
    // Joining players lock their choice once ready. Tribe circles are laid out
    // exactly like the single-player "Choose your tribe" picker; tribes already
    // taken by another player are shown dimmed instead of being removed.
    const ownLocked = !isHost && (me?.ready ?? false);
    const tribeOpts: Container[] = [];
    TRIBES.forEach((t) => {
      const takenByOther = joined.some((p) => p.peerId !== myPeerId && p.tribeId === t.id);
      const pickable = !ownLocked && !takenByOther;
      const opt = makeTribeOption(t.name, `${t.code}-icon.png`, () => {
        if (!pickable) return;
        if (isHost) gameController.pickHostTribe(t.id);
        else gameController.pickClientTribe(t.id);
      }, t.id === ownTribeId, t.color, useResultsStore.getState().starsFor(t.id), { app: this.host!.app });
      if (!pickable) {
        opt.el.eventMode = 'none';
        opt.el.alpha = 0.45;
      }
      tribeOpts.push(opt.el);
      this.viewContent.addChild(opt.el);
    });
    const tribeRows = positionTribes(cx, y, tribeOpts, TRIBE_GAP * 2);
    y += 70 + TRIBE_STARS_HEIGHT + (tribeRows - 1) * TRIBE_ROW_STEP;

    if (isHost) {
      if (s.connection === ConnectionState.ERROR) {
        const errMsg = makeLabel(s.connectionMessage || t('lobby.connectionError'), { fontSize: FontSize.SMALL, fill: THEME.status.errorText });
        errMsg.anchor.set(0.5, 0.5);
        errMsg.position.set(cx, y);
        this.viewContent.addChild(errMsg);
        const back = new Button({
          label: t('common.back'), width: 150, onClick: () => {
            gameController.cancelLobby();
            this.view = LobbyView.MENU;
            this.render();
          }
        });
        back.position.set(cx - 75, y + 34);
        this.viewContent.addChild(back);
        return;
      }
      if (s.connection === ConnectionState.CONNECTING) {
        const setup = makeLabel(t('lobby.setupRoom'), { fontSize: FontSize.SMALL, fill: THEME.textMuted });
        setup.anchor.set(0.5, 0.5);
        setup.position.set(cx, y);
        this.viewContent.addChild(setup);
        return;
      }
      const start = new Button({
        label: t('lobby.startGame'), width: 240, disabled: !canStart, onClick: () => {
          void gameController.startHostGame();
        }
      });
      start.position.set(cx - 120, y);
      this.viewContent.addChild(start);
      y += 60;
      if (!canStart) {
        const wait = makeLabel(t('lobby.waitingAll'), { fontSize: FontSize.SMALL, fill: THEME.textDim });
        wait.anchor.set(0.5, 0.5);
        wait.position.set(cx, y);
        this.viewContent.addChild(wait);
      }
    } else {
      if (s.connection === ConnectionState.ERROR) {
        const errMsg = makeLabel(s.connectionMessage || t('lobby.errMsg'), { fontSize: FontSize.SMALL, fill: THEME.status.errorText });
        errMsg.anchor.set(0.5, 0.5);
        errMsg.position.set(cx, y);
        this.viewContent.addChild(errMsg);
        y += 30;
        const retryName = me?.name ?? this.name;
        const retry = new Button({
          label: t('lobby.tryAgain'),
          width: 150,
          onClick: () => gameController.joinGame(lobby.code, retryName)
        });
        retry.position.set(cx - 165, y);
        this.viewContent.addChild(retry);
        const back = new Button({
          label: t('common.back'), width: 150, onClick: () => {
            gameController.cancelLobby();
            this.view = LobbyView.JOIN;
            this.render();
          }
        });
        back.position.set(cx + 15, y);
        this.viewContent.addChild(back);
        return;
      }
      const isReady = me?.ready ?? false;
      const ready = new Button({
        label: isReady ? t('lobby.readyBtnOn') : t('lobby.readyBtn'),
        width: 240,
        disabled: !me || me.tribeId === null || isReady,
        onClick: () => gameController.readyUp()
      });
      ready.position.set(cx - 120, y);
      this.viewContent.addChild(ready);
      y += 60;
      if (isReady) {
        const wait = makeLabel(t('lobby.waitStart'), { fontSize: FontSize.SMALL, fill: THEME.textDim });
        wait.anchor.set(0.5, 0.5);
        wait.position.set(cx, y);
        this.viewContent.addChild(wait);
        y += 24;
      } else if (me && me.tribeId === null) {
        const hint = makeLabel(t('lobby.pickTribeHint'), { fontSize: FontSize.SMALL, fill: THEME.textDim });
        hint.anchor.set(0.5, 0.5);
        hint.position.set(cx, y);
        this.viewContent.addChild(hint);
        y += 24;
      }
      if (s.connection === ConnectionState.CONNECTING) {
        const connecting = makeLabel(t('lobby.connecting'), { fontSize: FontSize.SMALL, fill: THEME.textMuted });
        connecting.anchor.set(0.5, 0.5);
        connecting.position.set(cx, y);
        this.viewContent.addChild(connecting);
        y += 30;
        const cancel = new Button({
          label: t('common.cancel'), width: 150, onClick: () => {
            gameController.cancelLobby();
            this.view = LobbyView.JOIN;
            this.render();
          }
        });
        cancel.position.set(cx - 75, y);
        this.viewContent.addChild(cancel);
      }
    }
  }

  destroy(): void {
    if (this.unsub) this.unsub();
    this.unsubResults?.();
    this.unsubResults = null;
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    if (this.onKeyDown) window.removeEventListener('keydown', this.onKeyDown);
    this.unsub = null;
    this.onResize = null;
    this.onKeyDown = null;
    for (const i of this.inputs) i.destroy();
    this.inputs = [];
    this.scroller?.destroy();
    this.scroller = null;
    this.root?.destroy({ children: true });
    this.root = null;
    this.host = null;
  }
}
