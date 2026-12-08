# Publishing Hex Terra on itch.io

Sources: itch.io docs ([HTML5](https://itch.io/docs/creators/html5), [payments](https://itch.io/docs/creators/payments), [quality guidelines](https://itch.io/docs/creators/quality-guidelines), [FAQ](https://itch.io/docs/creators/faq), [terms](https://itch.io/docs/legal/terms)).

## Decisions

- **Free**, no donations or paid options.
- **No multiplayer, accounts or server calls in the itch build.** GitHub Pages keeps full multiplayer; the code is unchanged, only switched off by a build flag.
- **Cheat codes stay in dev/testing builds (GitHub Pages) and are off in the itch build** (`VITE_CHEATS=off` in `.env.itch`, `CHEATS_ENABLED` in `src/util/build-flags.ts`).
- **Privacy notice on the itch page only**, not in the game.

## How the itch build works

`npm run build:itch` builds `dist-itch/` with `vite build --mode itch` and packs it into `hex-terra-itch-<version>.zip` (`index.html` at the zip root, 74 files, ~4.7 MB; itch limits: 1000 files, 500 MB, 240-char paths).

What the itch mode changes:
- `base: './'`: relative asset URLs, so the game works from any itch iframe URL (`vite.config.ts`).
- Drops the GitHub Pages SEO tags (canonical, og:*, twitter:*, search-console, manifest) from `index.html`; `tools/zipItch.mjs` removes `robots.txt`, `sitemap.xml` and `site.webmanifest` from the zip.
- `.env.itch` sets `VITE_CHEATS=off` (typing `resources`, `winwin`, `fog`, etc. does nothing) and `VITE_MULTIPLAYER=off`, read as `CHEATS_ENABLED` and `MULTIPLAYER_ENABLED` in `src/util/build-flags.ts`. When multiplayer is off:
  - the start screen has no Multiplayer button, no login/register bar and no "rejoin match" row;
  - the auth session check, result recording and `?join=` links are never started, so the game makes no requests to the relay server;
  - the menu buttons are no longer blocked while waiting for the auth server (a plain singleplayer game works offline).

Also done for itch (it affects every build): `src/storage/storage-service.ts` falls back to in-memory storage when the browser blocks `localStorage` in the itch iframe (third-party cookies off, Safari/iPad). Settings and saves then last until reload instead of throwing.

## Releasing a version

The game shows `v<version> · <commit> · itch|web|dev` (start screen, About, game screen); `+` after the commit means it was built with uncommitted changes.

1. Describe the changes under *Unreleased* in `CHANGELOG.md`.
2. Commit everything (`npm version` needs a clean tree).
3. `npm version patch|minor|major`: bumps `package.json`, stamps the changelog, commits and tags.
4. `git push --follow-tags` (deploys GitHub Pages).
5. `npm run build:itch` and upload `hex-terra-itch-<version>.zip`; paste the changelog section into an itch devlog.

## Still to do

### Before uploading
1. **Play the zip.** Unzip it, serve it from a subpath (e.g. `npx serve` on the parent folder) and play start screen, setup, a singleplayer game, tutorial, save/resume, sound, window resize. Check the browser console for 404s.
2. **Asset licenses.** Confirmed by the owner: all assets are free to use, nothing licensed. Credits on the itch page are optional.
3. **Mobile.** The viewport blocks zoom and the canvas uses `touch-action: none`. Test touch play before ticking "Mobile friendly" (leave it off if it is not playable).
4. **Fullscreen/audio.** There is no fullscreen code in the game: use itch's fullscreen button (embedded mode) or "Click to launch in fullscreen". Keep "Click to play" on (default), or browsers mute audio.
5. **Sounds.** The game plays `.m4a` (AAC 128k, `ffmpeg -i x.ogg -c:a aac -b:a 128k x.m4a`), which Chrome, Firefox and Safari/iOS all decode. Listen for a small gap at the start of short sounds (clicks); AAC adds a little silence. The `.ogg` copies in `public/sounds/` are unused and ship in the zip until deleted.

### Optional
- Multiplayer wording is conditional: the About text and the `<meta>` description/keywords drop it in the itch build (`MULTIPLAYER_ENABLED`, `itchHtml` plugin in `vite.config.ts`). Lobby strings stay in the bundle but are unreachable.
- The relay URL string stays in the bundle but is never used in the itch build.

## itch page setup (no code)
- Create the project with *Kind of project* = **HTML**; upload `hex-terra-itch-<version>.zip` and tick "This file will be played in the browser".
- Embed: viewport size (e.g. 1280x720) or click-to-launch fullscreen. Tick "Mobile friendly" only if tested.
- Pricing: **No payments**.
- Cover image and 3-5 screenshots (the docs give no exact sizes; 630x500 is the commonly used cover size, *unverified*). Genre *Strategy*, tags (turn-based, hex, 4X, strategy). Do not add tags that repeat a metadata field (e.g. singleplayer/multiplayer), synonyms, or the game or author name.
- Classification *Games*; language English (and Russian, both exist). Leave platform checkboxes empty (a web game must not tick Windows/Linux).
- **AI disclosure:** declare on the edit page if any art, sound or text is AI-generated (strictly enforced).
- Start as Draft/Restricted, test the embed, then make it Public. The first publish puts the page on Most Recent once, so have the cover, screenshots, description, classification and AI disclosure ready first.
- Screenshots must show the real game (no misleading images). Cover: if animated, no flashing.
- Language: select only English and Russian. Platforms: leave unchecked (a web game runs on none natively).
- Promote the game only on the Release announcements board (itch.io/board/10022/release-announcements), not in other projects' comments.
- Free game, no ads, no third-party logins, files uploaded directly: nothing to do for the sales, ads, login and key rules.
- Flashing imagery (guideline 19, subjective): the stormcaller lightning briefly inverts the map colors (`playLightning`, 20 ms of inversion inside a 200 ms bolt). It is short, but consider a settings toggle or softer effect if itch flags it.

## Privacy notice (paste into the itch page description)

> **Privacy**
> Hex Terra runs entirely in your browser. This version has no accounts, no online multiplayer and no analytics, and it does not send any data to the developer or to third parties.
> Game settings and saved games are kept in your browser's local storage on your own device only. Clearing your browser data removes them. If your browser blocks storage inside embedded pages, they last only until you reload the page.
> itch.io itself may collect data about your visit under its own [privacy policy](https://itch.io/docs/legal).
> Contact: swypse@gmail.com

(The statements are true for the itch build as configured; if multiplayer is ever enabled there, rewrite the notice: it would then collect email, password hash and match results.)
