import { Screen } from '@enums';
import { useGameStore } from '../store/game-store';
import { whenIdle } from '../util/time-slice';

/** Resolves in an idle period on the start screen. Background preparation waits with this:
 *  in a game each of its steps would be a dropped frame. */
export async function startScreenIdle(idle: () => Promise<void> = whenIdle): Promise<void> {
  await idle();
  while (useGameStore.getState().screen !== Screen.START) {
    await new Promise<void>((resolve) => {
      const unsubscribe = useGameStore.subscribe((state) => {
        if (state.screen !== Screen.START) return;
        unsubscribe();
        resolve();
      });
    });
    await idle();
  }
}
