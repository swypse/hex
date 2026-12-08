// Packs dist-itch/ into hex-terra-itch-<version>.zip (index.html at the zip root) for the itch.io upload.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const dir = resolve('dist-itch');
const { version } = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
const zip = resolve(`hex-terra-itch-${version}.zip`);
if (!existsSync(resolve(dir, 'index.html'))) throw new Error('dist-itch/index.html is missing: run the itch build first');

// Files that only matter for the GitHub Pages site.
for (const f of ['robots.txt', 'sitemap.xml', 'favicon/site.webmanifest']) rmSync(resolve(dir, f), { force: true });
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', zip, '.'], { cwd: dir, stdio: 'inherit' });
console.log(`itch.io package: ${zip}`);
