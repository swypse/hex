type Ease = 'in' | 'out' | 'inOut';

/** Lift (in the animation's own unit, 0 = on the ground) and squash/stretch scales of a sprite. */
export interface Pose {
  lift: number;
  sx: number;
  sy: number;
}

/** A pose at time `t` (0-1); `ease` shapes the segment ending at the key. */
export interface PoseKey extends Pose {
  t: number;
  ease: Ease;
}

function applyEase(p: number, ease: Ease): number {
  if (ease === 'in') return p * p;
  if (ease === 'out') return 1 - (1 - p) * (1 - p);
  return p * p * (3 - 2 * p);
}

/** The pose between `keys` at `progress` (0-1). */
export function poseAt(keys: readonly PoseKey[], progress: number): Pose {
  let i = 1;
  while (i < keys.length - 1 && progress > keys[i]!.t) i += 1;
  const a = keys[i - 1]!;
  const b = keys[i]!;
  const k = applyEase(Math.min(1, Math.max(0, (progress - a.t) / (b.t - a.t))), b.ease);
  return { lift: a.lift + (b.lift - a.lift) * k, sx: a.sx + (b.sx - a.sx) * k, sy: a.sy + (b.sy - a.sy) * k };
}
