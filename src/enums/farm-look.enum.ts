/** Which art a farm is drawn with, by the food it yields right now. */
export enum FarmLook {
  /** Yields nothing (winter, fire): black and white. */
  IDLE = 'idle',
  NORMAL = 'normal',
  /** Yields more than usual thanks to Agronomy: more and longer rows. */
  RICH = 'rich',
}
