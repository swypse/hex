import { type Pose, type PoseKey, poseAt } from './pose-keys';

/** Duration of a fall from above with its bounces. */
export const DROP_BOUNCE_MS = 1300;
/** Progress (0-1) at which the falling sprite first touches the ground. */
export const DROP_LANDED = 0.36;

/** Lift is in hexes. */
const KEYS: readonly PoseKey[] = [
  { t: 0, lift: 8, sx: 0.94, sy: 1.08, ease: 'in' },
  { t: DROP_LANDED, lift: 0, sx: 0.92, sy: 1.12, ease: 'in' },
  { t: 0.43, lift: 0, sx: 1.2, sy: 0.74, ease: 'out' },
  { t: 0.57, lift: 0.7, sx: 0.95, sy: 1.07, ease: 'out' },
  { t: 0.7, lift: 0, sx: 1, sy: 1, ease: 'in' },
  { t: 0.75, lift: 0, sx: 1.1, sy: 0.88, ease: 'out' },
  { t: 0.83, lift: 0.22, sx: 0.98, sy: 1.03, ease: 'out' },
  { t: 0.91, lift: 0, sx: 1, sy: 1, ease: 'in' },
  { t: 0.95, lift: 0, sx: 1.04, sy: 0.95, ease: 'out' },
  { t: 1, lift: 0, sx: 1, sy: 1, ease: 'inOut' },
];

/** Lift (hexes) and squash/stretch scales at `progress` (0-1) of a drop: fall, squash, two smaller and smaller bounces, settle. */
export function dropPose(progress: number): Pose {
  return poseAt(KEYS, progress);
}
