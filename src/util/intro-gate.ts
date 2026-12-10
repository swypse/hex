/** Lets heavy background work wait for the start screen's intro animation, so it does not stutter. */
let finish: () => void = () => {};
const finished = new Promise<void>((resolve) => {
  finish = resolve;
});

export function finishIntro(): void {
  finish();
}

/** Resolves when the intro is over, or after `timeoutMs` when none is played. */
export function introFinished(timeoutMs: number): Promise<void> {
  return Promise.race([finished, new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))]);
}
