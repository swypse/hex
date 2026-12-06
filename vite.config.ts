import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

/** itch.io build: the page is served from an arbitrary iframe URL, so the
 *  site-hosting SEO tags (canonical, og:*, twitter:*, search-console, manifest) are dropped and multiplayer is not advertised. */
function itchHtml(): Plugin {
  return {
    name: 'itch-html',
    transformIndexHtml: (html: string) =>
      html
        .split('\n')
        .filter((line: string) => !/rel="canonical"|property="og:|name="twitter:|google-site-verification|rel="manifest"/.test(line))
        .join('\n')
        // The itch build has no multiplayer.
        .replace('singleplayer or multiplayer', 'singleplayer')
        .replace(', multiplayer,', ','),
  };
}

export default defineConfig(({ command, mode }) => ({
  // itch.io serves the game from a subpath of another host: relative URLs only.
  base: mode === 'itch' ? './' : command === 'build' ? '/hex/' : '/',
  plugins: mode === 'itch' ? [itchHtml()] : [],
  resolve: {
    alias: {
      '@enums': new URL('./src/enums/index.ts', import.meta.url).pathname,
      '@': new URL('./src', import.meta.url).pathname,
      'zustand/react': new URL('./src/util/zustand-react-stub', import.meta.url).pathname,
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,mjs}'],
    setupFiles: ['tests/browser-globals.ts', 'tests/setup.ts'],
  },
}));
