/** The terrain strip of the start screen, back row first. Kept as data so the screen always looks the same.
 *  A cell is biome (G grassland, R rainforest, T taiga, U tundra, D desert, W water), kind (l land,
 *  f forest, m mountain, w water) and elevation step (0-4). Odd rows sit half a hex to the right. */
export const START_TERRAIN_ROWS: readonly string[] = [
  'Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0',
  'Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0 Ww0',
  'Df3 Gm4 Gl2 Ww0 Rf1 Rf1 Ww0 Tf1 Ww0 Tf2 Ww0 Ww0 Uf2 Dl2 Ww0 Dm2 Gl1 Gl1 Gf2 Rf2 Rl3 Ww0 Tl3 Tf3 Ww0 Ww0 Uf2 Ul1 Dm2 Df1 Dl1 Gf2 Gf2 Ww0 Ww0 Rm3 Rl2 Tf1 Tf1 Tf1 Uf1 Uf1 Ul2 Dl2 Dm4 Df3 Gf3 Gl3 Gl3 Rf2 Rl2 Ww0 Tf2 Tl2 Tm3 Uf3 Ww0 Ul3 Dl2 Df2 Dl1 Gf1 Gl1 Gf1',
  'Df3 Gf2 Gl2 Gl2 Rf2 Rl2 Rm3 Tl2 Tl3 Tl3 Ul3 Uf2 Uf2 Dl1 Dm2 Df1 Gm2 Gm2 Gm3 Rl2 Rm4 Rm4 Tf3 Tl2 Tm3 Uf2 Uf2 Ul2 Dl2 Dl2 Df3 Gf3 Gf3 Gl3 Rl3 Rm3 Rm2 Tm2 Tm2 Tf1 Uf1 Um3 Um3 Df2 Df2 Df2 Gl2 Gl1 Gf1 Rf1 Rl1 Rm3 Tl2 Tl3 Tl3 Ul3 Uf3 Uf3 Dm4 Dl2 Dm2 Gm2 Gm2 Gm3',
  'Gf1 Gm2 Gm2 Rm2 Rm3 Rf2 Tm4 Tl3 Tf3 Um4 Um4 Uf2 Df2 Dm2 Dl1 Gl1 Gf2 Gf2 Rm4 Rm4 Rf2 Tm3 Tl1 Tm2 Um2 Ul1 Uf1 Dm2 Df2 Dm4 Gf3 Gl3 Gl3 Rl3 Rm3 Rf2 Tm3 Tl2 Tf2 Ul2 Uf3 Um4 Dl3 Dl3 Dl2 Gl2 Gl1 Gl1 Rm2 Rf1 Rf1 Tm3 Tm3 Tf3 Um4 Ul2 Ul2 Df2 Dl1 Dl1 Gl2 Gf2 Gm4 Rm4',
  'Gm2 Gm2 Gl1 Rl1 Rl2 Rf2 Tl3 Tl3 Tm3 Ul2 Ul2 Ul1 Dl1 Df2 Dm3 Gl3 Gf3 Gl3 Rl3 Rf3 Rf3 Tl2 Tl1 Tm2 Um2 Um2 Ul2 Dl2 Dm3 Dl2 Gl2 Gl2 Gf1 Rf1 Rm2 Rm2 Tl1 Tl2 Tf2 Ul3 Uf3 Ul3 Dl3 Dm4 Dm3 Gf2 Gm3 Gf2 Rm3 Rf2 Rm4 Tl3 Tf3 Tf2 Uf2 Ul1 Uf1 Dl1 Df1 Df1 Gf1 Gm3 Gf2 Rm4',
];
