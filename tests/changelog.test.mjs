import { describe, expect, it } from 'vitest';
import { releaseChangelog, unreleasedNotes } from '../tools/changelog.mjs';

const LOG = '# Changelog\n\n## [Unreleased]\n\n- new thing\n\n## [0.1.0] - 2026-01-01\n\n- first\n';

describe('changelog release', () => {
  it('reads only the unreleased notes', () => {
    expect(unreleasedNotes(LOG)).toBe('- new thing');
  });

  it('stamps the unreleased notes with the version and leaves an empty Unreleased', () => {
    const out = releaseChangelog(LOG, '0.2.0', '2026-12-08');
    expect(out).toContain('## [Unreleased]\n\n## [0.2.0] - 2026-12-08\n\n- new thing');
    expect(unreleasedNotes(out)).toBe('');
  });

  it('refuses to release without notes', () => {
    expect(() => releaseChangelog('## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n', '0.2.0', '2026-12-08')).toThrow(/Nothing under/);
  });
});
