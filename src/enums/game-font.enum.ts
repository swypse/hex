/** Bitmap font families the game's labels use. */
export enum GameFont {
  /** Everything that is not a heading or a map label. */
  REGULAR = 'Roboto Regular',
  /** Headings and map labels. */
  SEMIBOLD = 'Roboto Condensed Semibold',
  /** `SEMIBOLD` with a black outline, for map labels. Only exists as a sized bake. */
  OUTLINED = 'Roboto Outlined',
}
