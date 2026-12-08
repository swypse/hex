import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const APP_VERSION: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

/** Short commit of the sources being built, with `+` when there are uncommitted changes. */
function appCommit(): string {
  try {
    const git = (args: string): string => execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return git('rev-parse --short HEAD') + (git('status --porcelain') ? '+' : '');
  } catch {
    return 'nogit';
  }
}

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
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __APP_COMMIT__: JSON.stringify(appCommit()),
    __APP_CHANNEL__: JSON.stringify(mode === 'itch' ? 'itch' : command === 'build' ? 'web' : 'dev'),
  },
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
