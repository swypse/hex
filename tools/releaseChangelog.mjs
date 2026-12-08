// Run by `npm version`: `--check` (preversion) refuses an empty changelog before anything changes;
// without it (version) the Unreleased notes are stamped with the new version and today's date.
import { readFileSync, writeFileSync } from 'node:fs';
import { releaseChangelog, unreleasedNotes } from './changelog.mjs';

const text = readFileSync('CHANGELOG.md', 'utf8');
if (process.argv.includes('--check')) {
  if (!unreleasedNotes(text)) {
    console.error('Nothing under "Unreleased" in CHANGELOG.md: describe the changes first.');
    process.exit(1);
  }
} else {
  const version = process.env.npm_package_version;
  if (!version) throw new Error('Run through `npm version`, not directly');
  writeFileSync('CHANGELOG.md', releaseChangelog(text, version, new Date().toISOString().slice(0, 10)));
}
