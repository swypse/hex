/** Elastic easing from 0 to 1 for u in [0, 1]: shoots past the end, then swings around it and settles. */
export function elasticOut(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 1 + 2 ** (-10 * u) * Math.sin((u * 10 - 0.75) * ((2 * Math.PI) / 3));
}
