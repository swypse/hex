import { Application } from 'pixi.js';
import { gameController } from './controller/game-controller';
import { installResultRecorder } from './controller/result-recorder';
import { useAuthStore } from './auth/auth-store';
import { initErrorReporter } from './error-reporter';
import { readJoinCode, setPendingJoin } from './net/join-link';
import { preventCanvasContextMenu } from './prevent-canvas-context-menu';
import { installRenderGate, markDirty } from './gfx/render-gate';
import { sfx } from './sound/sfx';
import { initNavigation, useGameStore } from './store/game-store';
import { THEME } from './gfx/theme';
import { preloadStartupWork } from './controller/startup-preload';
import { ScreenManager } from './ui/screen-manager';
import { preferredCanvasFormat, preventBrowserZoom } from './util';
import { loadFonts } from './util/load-fonts';
import { isTouchDevice } from './ui/kit/touch';
import { Screen } from '@enums';
import { MULTIPLAYER_ENABLED } from './util/build-flags';

/** Phones: cap the render resolution (dpr 3 = 9x the pixels) and the frame rate. */
const MOBILE_MAX_RESOLUTION = 2;
const MOBILE_MAX_FPS = 60;

async function boot(): Promise<void> {
  preventBrowserZoom();
  await loadFonts();
  sfx.preload();
  const app = new Application();
  const format = preferredCanvasFormat();
  const mobile = isTouchDevice();
  const dpr = window.devicePixelRatio || 1;
  await app.init({
    resizeTo: window,
    background: THEME.bg,
    antialias: !mobile,
    resolution: mobile ? Math.min(dpr, MOBILE_MAX_RESOLUTION) : dpr,
    autoDensity: true,
    preference: ['webgpu', 'webgl'],
    // The game uses Tab itself: Pixi's accessibility layer must not claim it.
    accessibilityOptions: { activateOnTab: false },
    ...(format ? { format } : {}),
  });
  if (mobile) app.ticker.maxFPS = MOBILE_MAX_FPS;
  // Pixi resizes a frame after the window event, but screens lay out during it:
  // resize first (this listener is added before theirs), or they read the old size.
  window.addEventListener('resize', () => {
    app.resize();
    markDirty();
  });
  document.getElementById('root')!.appendChild(app.canvas);
  // Global error/unhandled-rejection reporting + in-game notice.
  initErrorReporter(app);
  // Skip `renderer.render` while the scene is static; frames run on demand via
  // `markDirty` (interactions, camera, animations).
  installRenderGate(app);
  // Any store change (HUD value, message, overlay, selection…) needs one frame.
  useGameStore.subscribe(() => markDirty());
  // Long-press (mobile) and right-click (desktop) on the canvas would otherwise
  // open the browser's "Save image as…" context menu.
  preventCanvasContextMenu(app.canvas);
  // Mobile browsers drop the WebGL context while the tab is backgrounded, which
  // blanks every generateTexture() sprite. Pixi restores its own GL state, so
  // rebuild the generated textures once the context is usable again.
  app.canvas.addEventListener('webglcontextlost', () => {
    gameController.noteContextLost();
  });
  app.canvas.addEventListener('webglcontextrestored', () => {
    void gameController.recoverFromContextLoss();
  });
  // WebGPU has no webglcontextlost/-restored events. A lost device is replaced by
  // Pixi (which re-uploads image-backed textures), but every generateTexture()
  // sprite stays blank, so watch the device and rebuild once the new one is up.
  console.info('[gfx] renderer:', app.renderer.name);
  if (app.renderer.name === 'webgpu') {
    const watchDevice = (): void => {
      const device = (app.renderer as unknown as { gpu?: { device?: { lost: Promise<{ reason?: string }> } } }).gpu?.device;
      void device?.lost.then((info) => {
        if (info?.reason !== 'destroyed') gameController.noteGpuDeviceLost();
      });
    };
    app.renderer.runners.contextChange.add({
      // Added after init, so every call is a new device replacing a lost one.
      contextChange: () => {
        watchDevice();
        gameController.noteGpuDeviceRestored();
      },
    });
    watchDevice();
  }
  // Some mobile browsers (notably iOS Safari) drop the context during a long
  // background without reliably firing `webglcontextrestored` on return. Rebuild
  // the generated textures whenever the page becomes visible and the context
  // was lost. Recovery is idempotent and refuses to run twice.
  const recoverOnForeground = (): void => {
    if (document.visibilityState === 'visible') gameController.recoverOnForeground();
  };
  document.addEventListener('visibilitychange', recoverOnForeground);
  window.addEventListener('pageshow', recoverOnForeground);
  // A ?join=<code> link opens straight into the multiplayer join screen.
  const joinCode = MULTIPLAYER_ENABLED ? readJoinCode() : null;
  if (joinCode) {
    setPendingJoin(joinCode);
    useGameStore.getState().setScreen(Screen.LOBBY);
  }
  new ScreenManager(app);
  initNavigation();
  // Restore the session even when the app opens straight on a later screen.
  if (MULTIPLAYER_ENABLED) {
    void useAuthStore.getState().restore();
    installResultRecorder();
  }
  // The start screen is up: use its idle time to prepare what a game needs.
  void preloadStartupWork((source) => app.renderer.texture.initSource(source));
}

void boot();
