import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextVersion, rollChangelog, notesFor, plainNotes } from '../../tools/version.mjs';

test('nextVersion() bumps each part', () => {
  assert.equal(nextVersion('0.1.9', 'patch'), '0.1.10');
  assert.equal(nextVersion('0.1.9', 'minor'), '0.2.0');
  assert.equal(nextVersion('0.1.9', 'major'), '1.0.0');
  assert.equal(nextVersion('0.1.9', '2.0.0'), '2.0.0');
  assert.throws(() => nextVersion('0.1.9', 'huge'));
});

const LOG = `# Changelog\n\n## [Unreleased]\n\n### Added\n- Zoom\n\n## [0.1.0] - 2026-12-01\n\n- First\n`;

test('rollChangelog() moves Unreleased under the new version', () => {
  const out = rollChangelog(LOG, '0.2.0', '2026-12-11');
  assert.match(out, /## \[Unreleased\]\n\n## \[0\.2\.0\] - 2026-12-11\n\n### Added\n- Zoom\n\n## \[0\.1\.0\]/);
  assert.equal(notesFor(out, '0.2.0'), '### Added\n- Zoom\n');
  assert.equal(notesFor(out, '0.1.0'), '- First\n');
});

test('rollChangelog() refuses an empty Unreleased or a repeated version', () => {
  const empty = rollChangelog(LOG, '0.2.0', '2026-12-11');
  assert.throws(() => rollChangelog(empty, '0.3.0', 'x'), /nothing under/);
  assert.throws(() => rollChangelog(LOG, '0.1.0', 'x'), /already has/);
});

test('the real CHANGELOG.md has an Unreleased section and the current version', () => {
  const text = readFileSync('CHANGELOG.md', 'utf8');
  const v = JSON.parse(readFileSync('extension/manifest.json', 'utf8')).version;
  assert.match(text, /^## \[Unreleased\]/m);
  assert.ok(notesFor(text, v).trim(), `CHANGELOG.md has notes for ${v}`);
});

test('plainNotes() turns a changelog section into plain text for addons.mozilla.org', () => {
  const md = '### Added\n- **Zoom.** Pinch or `Ctrl` + scroll. See [docs](https://x.example).\n\n### Fixed\n- A bug\n';
  assert.equal(plainNotes(md), 'Added:\n• Zoom. Pinch or Ctrl + scroll. See docs (https://x.example).\n\nFixed:\n• A bug');
});
