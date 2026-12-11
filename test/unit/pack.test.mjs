// Checks the per-browser manifests that tools/pack.mjs writes to dist/ (run `node tools/pack.mjs` first; `npm test` does).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const base = read('extension/manifest.json');
const pkg = read('package.json');
const m = (b) => read(`dist/${b}/manifest.json`);

test('package.json and manifest.json carry the same version', () => {
  assert.equal(pkg.version, base.version);
  assert.match(base.version, /^\d+\.\d+\.\d+$/);
});

test('every browser gets a zip', () => {
  for (const b of ['firefox', 'chrome', 'safari']) assert.ok(existsSync(`dist/einsteins-desk-${b}.zip`), b);
});

test('Firefox: background scripts, gecko id, data collection declared', () => {
  const f = m('firefox');
  assert.ok(f.background.scripts && !f.background.service_worker);
  assert.ok(f.browser_specific_settings.gecko.id);
  assert.deepEqual(f.browser_specific_settings.gecko.data_collection_permissions.required, ['none']);
});

test('Chrome: service worker, no Firefox-only keys or permissions', () => {
  const c = m('chrome');
  assert.ok(c.background.service_worker && !c.background.scripts);
  assert.equal(c.browser_specific_settings, undefined);
  for (const p of ['tabHide', 'menus']) assert.ok(!c.permissions.includes(p), p);
});

test('Safari: service worker, no Firefox-only keys', () => {
  const s = m('safari');
  assert.ok(s.background.service_worker && !s.background.scripts);
  assert.equal(s.browser_specific_settings, undefined);
});

test('all builds share the base version', () => {
  for (const b of ['firefox', 'chrome', 'safari']) assert.equal(m(b).version, base.version, b);
});
