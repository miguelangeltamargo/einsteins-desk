import { test } from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
const { isZen, zenVersion, zenDrawsHidden, tuckMode, ZEN_CSS } = await import('../../extension/zen.js');

// What runtime.getBrowserInfo() really returns (checked in Zen 1.26b, Firefox, older Zen).
const ZEN_126 = { name: 'Firefox', vendor: 'Mozilla', version: '162.0', buildID: '20261210081844', zen: { version: '1.26b' } };
const FIREFOX = { name: 'Firefox', vendor: 'Mozilla', version: '146.0', buildID: '1' };
const ZEN_OLD = { name: 'Zen', vendor: 'Zen', version: '1.17b' };

test('Zen 1.26b says "Firefox" but is still Zen', () => {
  assert.equal(isZen(ZEN_126), true);
  assert.equal(zenVersion(ZEN_126), '1.26b');
  assert.equal(isZen(ZEN_OLD), true);
  assert.equal(isZen(FIREFOX), false);
  assert.equal(isZen(null), false);
  assert.equal(zenVersion(FIREFOX), '');
});

test('only Zen 1.26b gets the userChrome.css tip', () => {
  assert.equal(zenDrawsHidden(ZEN_126), true);
  assert.equal(zenDrawsHidden({ ...ZEN_126, zen: { version: '1.26.1b' } }), false);
  assert.equal(zenDrawsHidden(ZEN_OLD), false);
  assert.equal(zenDrawsHidden(FIREFOX), false);
  assert.match(ZEN_CSS, /\.tabbrowser-tab\[hidden\]\s*\{\s*display:\s*none !important;/);
});

test('tab bar: hide where we can, a folder where we can\'t, nothing in Safari', () => {
  const ff = { hide: true, group: true }, chrome = { hide: false, group: true }, safari = { hide: false, group: false };
  assert.equal(tuckMode('auto', ff), 'hide');
  assert.equal(tuckMode('hide', ff), 'hide');
  assert.equal(tuckMode('folder', ff), 'folder');
  assert.equal(tuckMode('auto', chrome), 'folder');
  assert.equal(tuckMode('hide', chrome), 'folder');
  assert.equal(tuckMode('auto', safari), 'none');
  assert.equal(tuckMode('folder', { hide: true, group: false }), 'hide'); // no tab groups: hiding is all there is
});
