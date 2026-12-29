import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BitmapText, Container } from 'pixi.js';
import { BuildingKind, GameMode, OverlayKind, SelectionKind, SkillId } from '@enums';
import { FarmHelpDialog, isFarmSelected } from '../src/ui/overlays/farm-help-dialog';
import { gameController } from '../src/controller/game-controller';
import { useGameStore } from '../src/store/game-store';
import { type UIHost } from '../src/ui/host';
import { Simulator } from '../src/game/simulator';
import { buildPlayers, type Player } from '../src/game/players';
import { Tribe } from '../src/game/tribes';
import { SeededRandom } from '../src/util/random';
import { makeTestMap, tileAt } from './helpers/test-map';

function walk(c: Container): Container[] {
  return c.children.flatMap((ch) => [ch as Container, ...walk(ch as Container)]);
}

describe('FarmHelpDialog', () => {
  const keys = new Set<(e: { key: string; preventDefault: () => void }) => void>();
  let root: Container;
  let dialog: FarmHelpDialog;
  let players: Player[];

  const texts = (): string[] => walk(root).filter((c) => c instanceof BitmapText).map((c) => (c as BitmapText).text);
  const skill = (id: SkillId): Container => walk(root).find((c) => c.label === `skill:${id}`)!;
  const press = (key: string): void => [...keys].forEach((cb) => cb({ key, preventDefault: () => {} }));

  beforeEach(() => {
    keys.clear();
    const win = window as unknown as { addEventListener: unknown; removeEventListener: unknown };
    win.addEventListener = (type: string, cb: never) => void (type === 'keydown' && keys.add(cb));
    win.removeEventListener = (_: string, cb: never) => void keys.delete(cb);
    const map = makeTestMap(1);
    tileAt(map, 0, 0)!.building = { kind: BuildingKind.FARM, level: 1 };
    players = buildPlayers(Tribe.Cats, 1, new SeededRandom(1));
    players[0]!.skills = [SkillId.AGRICULTURE];
    players[0]!.resources.money = 1000;
    (gameController as unknown as { sim: Simulator | null }).sim = new Simulator(map, players, GameMode.CAPTURE);
    useGameStore.setState({ selection: { kind: SelectionKind.TILE, q: 0, r: 0 }, players, localPlayerIndex: 0, overlay: { kind: OverlayKind.BUILDING_HELP } });
    root = new Container();
    dialog = new FarmHelpDialog();
    dialog.mount({ app: { screen: { width: 800, height: 900 } } } as unknown as UIHost, root);
  });

  afterEach(() => {
    dialog.destroy();
    (gameController as unknown as { sim: Simulator | null }).sim = null;
    useGameStore.setState({ overlay: null, selection: null, players: [] });
    vi.restoreAllMocks();
  });

  it('draws resources as icons and describes the university', () => {
    expect(isFarmSelected()).toBe(true);
    const all = texts();
    expect(all).toContain('University');
    expect(all.join(' ')).not.toMatch(/\[|\bfood\b|\bmoney\b|\bwood\b/i);
  });

  it('makes only a skill that can be opened now clickable', () => {
    expect(skill(SkillId.GRANARY).eventMode).toBe('static');
    expect(skill(SkillId.SCIENCE).eventMode).toBe('static');
    expect(skill(SkillId.AGRICULTURE).eventMode).not.toBe('static');
    // Agronomy needs a university.
    expect(skill(SkillId.AGRONOMY).eventMode).not.toBe('static');
  });

  it('opens the skill popup on tap; Escape closes it before the help', () => {
    skill(SkillId.SCIENCE).emit('pointertap', {} as never);
    expect(root.children).toHaveLength(2);
    press('Escape');
    expect(root.children).toHaveLength(1);
    expect(useGameStore.getState().overlay).not.toBeNull();
    press('Escape');
    expect(useGameStore.getState().overlay).toBeNull();
  });

  it('opens the skill from the popup and redraws the medallion', () => {
    const openSkill = vi.spyOn(gameController.actions, 'openSkill').mockImplementation((id) => {
      useGameStore.setState({ players: players.map((p, i) => (i === 0 ? { ...p, skills: [...p.skills, id] } : p)) });
    });
    skill(SkillId.SCIENCE).emit('pointertap', {} as never);
    press('Enter');
    expect(openSkill).toHaveBeenCalledWith(SkillId.SCIENCE);
    expect(root.children).toHaveLength(1);
    expect(skill(SkillId.SCIENCE).eventMode).not.toBe('static');
  });
});
