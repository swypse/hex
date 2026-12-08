export const UNRELEASED = '## [Unreleased]';

/** The text between the Unreleased heading and the next release heading. */
export function unreleasedNotes(changelog) {
  const start = changelog.indexOf(UNRELEASED);
  if (start < 0) throw new Error(`CHANGELOG.md has no "${UNRELEASED}" heading`);
  return changelog.slice(start + UNRELEASED.length).split(/^## \[/m)[0].trim();
}

/** Turns the Unreleased notes into the notes of `version` and leaves an empty Unreleased above them. */
export function releaseChangelog(changelog, version, date) {
  if (!unreleasedNotes(changelog)) throw new Error('Nothing under "Unreleased" in CHANGELOG.md: describe the changes first');
  return changelog.replace(UNRELEASED, `${UNRELEASED}\n\n## [${version}] - ${date}`);
}
