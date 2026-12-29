import { type Pose, type PoseKey, poseAt } from './pose-keys';

/** Duration of one rubber-ball hop. */
export const RUBBER_BOUNCE_MS = 450;

/** Lift: 0 = on the ground, 1 = peak. */
const KEYS: readonly PoseKey[] = [
  { t: 0, lift: 0, sx: 1, sy: 1, ease: 'inOut' },
  { t: 0.14, lift: 0, sx: 1.12, sy: 0.84, ease: 'inOut' },
  { t: 0.4, lift: 1, sx: 0.92, sy: 1.1, ease: 'out' },
  { t: 0.64, lift: 0, sx: 1, sy: 1, ease: 'in' },
  { t: 0.76, lift: 0, sx: 1.12, sy: 0.84, ease: 'out' },
  { t: 0.9, lift: 0, sx: 0.96, sy: 1.05, ease: 'inOut' },
  { t: 1, lift: 0, sx: 1, sy: 1, ease: 'inOut' },
];

/** Lift (0-1) and squash/stretch scales at `progress` (0-1) of a rubber-ball hop: squash, jump, land, squash, settle. */
export function rubberPose(progress: number): Pose {
  return poseAt(KEYS, progress);
}
