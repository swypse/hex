import type { BitmapText, Container } from 'pixi.js';
import { FontSize } from '@enums';
import { makeLabel } from '../../gfx/label';
import { t } from '../../i18n';
import { TOOLBAR_HEIGHT } from '../hud/layout';
import { THEME } from '../../gfx/theme';

/** The centred "Loading..." text; place it with `placeLoadingLabel`. */
export function makeLoadingLabel(): BitmapText {
  return makeLabel(t('loading.text'), { fontSize: FontSize.BIG, fill: THEME.white, anchor: [0.5, 0.5] });
}

/** Centres it above the toolbar: every loading screen must agree, or the text jumps. */
export function placeLoadingLabel(node: Container, screenW: number, screenH: number): void {
  node.position.set(screenW / 2, (screenH - TOOLBAR_HEIGHT) / 2);
}
