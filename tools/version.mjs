// Version and changelog helper for releases. No dependencies.
//   node tools/version.mjs current              print the version in extension/manifest.json
//   node tools/version.mjs bump patch|minor|major|1.2.3
//        set the version in manifest.json, package.json and package-lock.json, and turn the
//        "## [Unreleased]" part of CHANGELOG.md into "## [1.2.3] - YYYY-MM-DD"
//   node tools/version.mjs notes [1.2.3]        print that version's CHANGELOG.md section (release notes)
//   node tools/version.mjs amo-metadata [1.2.3] print the JSON web-ext sign --amo-metadata takes: that version's
//                                               notes as plain text, shown on addons.mozilla.org as "Release notes"
// The manifest is the source of truth: stores read the version from there.
import { readFileSync, writeFileSync } from 'node:fs';

const MANIFEST = 'extension/manifest.json', PKG = 'package.json', LOCK = 'package-lock.json', LOG = 'CHANGELOG.md';
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const writeJson = (p, j) => writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

export function nextVersion(cur, how) {
  if (SEMVER.test(how)) return how;
  const [, a, b, c] = cur.match(SEMVER).map(Number);
  if (how === 'major') return `${a + 1}.0.0`;
  if (how === 'minor') return `${a}.${b + 1}.0`;
  if (how === 'patch') return `${a}.${b}.${c + 1}`;
  throw new Error(`Bump must be patch, minor, major or x.y.z, not "${how}"`);
}

// Moves the Unreleased notes under a new version heading and leaves an empty Unreleased on top.
export function rollChangelog(text, version, date) {
  const m = text.match(/^## \[Unreleased\][^\n]*\n([\s\S]*?)(?=^## \[|(?![\s\S]))/m);
  if (!m) throw new Error('CHANGELOG.md has no "## [Unreleased]" section');
  if (!m[1].trim()) throw new Error('CHANGELOG.md: nothing under "## [Unreleased]". Add what changed first.');
  if (new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\]`, 'm').test(text)) throw new Error(`CHANGELOG.md already has ${version}`);
  return text.replace(m[0], `## [Unreleased]\n\n## [${version}] - ${date}\n${m[1].replace(/^\n*/, '\n').replace(/\n*$/, '\n\n')}`);
}

export function notesFor(text, version) {
  const head = new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\][^\\n]*\\n([\\s\\S]*?)(?=^## \\[|(?![\\s\\S]))`, 'm');
  const m = text.match(head);
  if (!m) throw new Error(`CHANGELOG.md has no section for ${version}`);
  return m[1].trim() + '\n';
}

// AMO shows release notes as plain text, so drop the Markdown but keep the bullets and group names.
export function plainNotes(md) {
  return md
    .replace(/^#{1,6}\s+(.+)$/gm, '$1:')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^- /gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 3000); // AMO limit is generous; keep it readable
}

function main([cmd, arg]) {
  const manifest = readJson(MANIFEST);
  if (cmd === 'current') return console.log(manifest.version);
  if (cmd === 'notes') return process.stdout.write(notesFor(readFileSync(LOG, 'utf8'), arg || manifest.version));
  if (cmd === 'amo-metadata') {
    const notes = plainNotes(notesFor(readFileSync(LOG, 'utf8'), arg || manifest.version));
    return console.log(JSON.stringify({ version: { release_notes: { 'en-US': notes } } }, null, 2));
  }
  if (cmd === 'bump') {
    const v = nextVersion(manifest.version, arg || 'patch');
    const date = new Date().toISOString().slice(0, 10);
    const log = rollChangelog(readFileSync(LOG, 'utf8'), v, date); // first, so a bad changelog changes nothing
    manifest.version = v; writeJson(MANIFEST, manifest);
    const pkg = readJson(PKG); pkg.version = v; writeJson(PKG, pkg);
    const lock = readJson(LOCK); lock.version = v; if (lock.packages?.['']) lock.packages[''].version = v; writeJson(LOCK, lock);
    writeFileSync(LOG, log);
    return console.log(v);
  }
  console.error('usage: node tools/version.mjs current | bump patch|minor|major|x.y.z | notes [x.y.z] | amo-metadata [x.y.z]');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
