import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClientMessageType, ConnectionState, GameMode, HostMessageType, JoinRefusal, NetMode, PauseReason, Screen } from '@enums';
import { gameController } from '../src/controller/game-controller';
import { DISCONNECT_GRACE_MS, type NetworkController } from '../src/controller/network-controller';
import { buildPlayers } from '../src/game/players';
import { Simulator } from '../src/game/simulator';
import { Tribe } from '../src/game/tribes';
import type { ClientMessage } from '../src/net/peer-session';
import { activeMatchStore } from '../src/storage/active-match';
import { useGameStore } from '../src/store/game-store';
import { OverlayManager } from '../src/ui/overlays/overlay-manager';
import { SeededRandom } from '../src/util/random';
import { makeTestMap } from './helpers/test-map';

const controller = gameController as unknown as { getNetwork(): NetworkController; sim: Simulator | null };
const net = (): NetworkController => controller.getNetwork();
const join = (peerId: string, name: string, token?: string): void =>
  (net() as unknown as { onHostData(id: string, msg: ClientMessage): void }).onHostData(peerId, { type: ClientMessageType.JOIN, name, token });

function sessionMock() {
  const mock = { broadcast: vi.fn(), sendTo: vi.fn(), send: vi.fn(), setInGame: vi.fn(), close: vi.fn() };
  return { mock, session: mock as never };
}

function seat(peerId: string, online: boolean, token?: string) {
  return { peerId, name: 'G', token, tribeId: Tribe.Warriors, playerIndex: 1, ready: true, online };
}

function runningGame(entry: ReturnType<typeof seat>) {
  const players = buildPlayers(Tribe.Cats, 1, new SeededRandom(1));
  players[1]!.name = 'G';
  players[1]!.isHuman = true;
  controller.sim = new Simulator(makeTestMap(), players, GameMode.CAPTURE, { rng: () => 0.5 });
  const { mock, session } = sessionMock();
  net().hostSession = session;
  net().hostStarted = true;
  net().hostPlayers = [entry];
  useGameStore.setState({ screen: Screen.GAME, netMode: NetMode.HOST, players });
  return mock;
}

function openRoom(totalPlayers: number) {
  const { mock, session } = sessionMock();
  net().hostSession = session;
  net().hostStarted = false;
  net().hostConfig = { mode: GameMode.CAPTURE, totalPlayers, aiCount: 0 };
  return mock;
}

const refusal = (reason: JoinRefusal) => ({ type: HostMessageType.ERROR, reason });

describe('leaving and joining a multiplayer match', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    net().hostSession = null;
    net().clientSession = null;
    net().cancelLobby();
    controller.sim = null;
    useGameStore.setState({ screen: Screen.START, players: [], playersOnline: [], paused: null, pausedName: '', gameOver: false });
    vi.useRealTimers();
  });

  describe('leaving closes the connection', () => {
    it.each([[Screen.GAME, Screen.START], [Screen.GAME, Screen.SETUP], [Screen.LOBBY, Screen.START]])('client: %s -> %s', (from, to) => {
      const { mock, session } = sessionMock();
      useGameStore.setState({ screen: from, netMode: NetMode.CLIENT });
      net().clientSession = session;
      useGameStore.getState().setScreen(to);
      expect(mock.close).toHaveBeenCalled();
      expect(net().clientSession).toBeNull();
      expect(useGameStore.getState().netMode).toBe(NetMode.SINGLE);
    });

    it('host: game -> start', () => {
      const mock = runningGame(seat('p1', true));
      useGameStore.getState().setScreen(Screen.START);
      expect(mock.close).toHaveBeenCalled();
      expect(net().hostSession).toBeNull();
    });

    it('keeps the connection when the lobby turns into the game', () => {
      const { mock, session } = sessionMock();
      useGameStore.setState({ screen: Screen.LOBBY, netMode: NetMode.CLIENT });
      net().clientSession = session;
      useGameStore.getState().setScreen(Screen.GAME);
      expect(mock.close).not.toHaveBeenCalled();
    });
  });

  describe('host lost', () => {
    it('tells the client after the grace window', () => {
      useGameStore.setState({ screen: Screen.GAME, netMode: NetMode.CLIENT });
      net().noteConnectionLost();
      expect(useGameStore.getState().paused).toBeNull();
      vi.advanceTimersByTime(DISCONNECT_GRACE_MS);
      expect(useGameStore.getState().paused).toBe(PauseReason.DISCONNECT);
    });

    it('stays quiet once the game is over', () => {
      useGameStore.setState({ screen: Screen.GAME, netMode: NetMode.CLIENT, gameOver: true });
      net().noteConnectionLost();
      vi.advanceTimersByTime(DISCONNECT_GRACE_MS);
      expect(useGameStore.getState().paused).toBeNull();
    });
  });

  describe('Wait in the disconnect dialog', () => {
    const dialogShown = (): boolean =>
      (OverlayManager.prototype as unknown as { active(): Set<string> }).active.call({}).has('disconnect');

    it('hides the dialog, keeps the pause, and a map tap brings it back', async () => {
      runningGame(seat('p1', false));
      useGameStore.getState().setPaused(PauseReason.DISCONNECT, 'G');
      expect(dialogShown()).toBe(true);
      net().waitForDisconnected();
      expect(dialogShown()).toBe(false);
      expect(useGameStore.getState().paused).toBe(PauseReason.DISCONNECT);
      const withApp = gameController as unknown as { app: unknown };
      const app = withApp.app;
      withApp.app = {};
      await gameController.handleMapClick(0, 0);
      withApp.app = app;
      expect(dialogShown()).toBe(true);
    });

    it('shows the dialog again on the next disconnect', () => {
      runningGame(seat('p1', false));
      useGameStore.getState().setPaused(PauseReason.DISCONNECT, 'G');
      net().waitForDisconnected();
      useGameStore.getState().setPaused(null);
      useGameStore.getState().setPaused(PauseReason.DISCONNECT, 'G');
      expect(dialogShown()).toBe(true);
    });
  });

  describe('taking a seat in a running game', () => {
    it('refuses the name of an online player', () => {
      const mock = runningGame(seat('p1', true, 'secret'));
      join('p2', 'G', 'other');
      expect(net().hostPlayers[0]!.peerId).toBe('p1');
      expect(mock.sendTo).toHaveBeenCalledWith('p2', refusal(JoinRefusal.GAME_RUNNING));
    });

    it('lets the owner back in while the old connection still looks online', () => {
      runningGame(seat('p1', true, 'secret'));
      join('p2', 'G', 'secret');
      expect(net().hostPlayers).toHaveLength(1);
      expect(net().hostPlayers[0]!.peerId).toBe('p2');
    });

    it('lets a player back into an offline seat by name', () => {
      runningGame(seat('p1', false, 'secret'));
      join('p2', 'G', 'new device');
      expect(net().hostPlayers[0]).toMatchObject({ peerId: 'p2', online: true, token: 'new device' });
    });

    it('refuses an unknown name', () => {
      const mock = runningGame(seat('p1', true));
      join('p2', 'Stranger');
      expect(mock.sendTo).toHaveBeenCalledWith('p2', refusal(JoinRefusal.GAME_RUNNING));
    });
  });

  describe('joining a room', () => {
    it('refuses a player when every human slot is taken', () => {
      const mock = openRoom(2);
      join('p1', 'A', 'a');
      join('p2', 'B', 'b');
      expect(net().hostPlayers.map((p) => p.peerId)).toEqual(['p1']);
      expect(mock.sendTo).toHaveBeenCalledWith('p2', refusal(JoinRefusal.ROOM_FULL));
    });

    it('gives a full room slot back to its owner after a reload', () => {
      openRoom(2);
      join('p1', 'A', 'a');
      join('p2', 'A', 'a');
      expect(net().hostPlayers.map((p) => p.peerId)).toEqual(['p2']);
    });

    it('a refused client disconnects, sees why and is not offered a rejoin', () => {
      const { mock, session } = sessionMock();
      activeMatchStore.save('ABC234', 'B', '', 'b');
      useGameStore.setState({ screen: Screen.LOBBY, netMode: NetMode.CLIENT });
      net().clientSession = session;
      net().onHostMessage({ type: HostMessageType.ERROR, reason: JoinRefusal.ROOM_FULL });
      expect(mock.close).toHaveBeenCalled();
      expect(useGameStore.getState().connection).toBe(ConnectionState.ERROR);
      expect(useGameStore.getState().connectionMessage).toBe('This room is full.');
      expect(activeMatchStore.loadFresh()).toBeNull();
    });
  });
});
