/** What the domination victory means for one player at the moment. */
export enum DominationStake {
  NONE = 'none',
  /** One capture away from dominating. */
  CLOSE = 'close',
  /** Dominating: has to hold on. */
  LEADING = 'leading',
  /** A rival dominates: has to take a village from it. */
  THREATENED = 'threatened',
}
