import { test } from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
const { DEFAULTS, withDefaults } = await import('../../extension/settings.js');

test('AI is off by default, so a fresh install makes no network requests', () => {
  assert.equal(DEFAULTS.aiOn, false);
  assert.equal(DEFAULTS.aiSearch, false);
  assert.equal(DEFAULTS.aiHistory, false);
  assert.equal(DEFAULTS.aiKeyId, '');
  assert.equal(DEFAULTS.aiKeySecret, '');
  assert.equal(DEFAULTS.aiToken, '');
  assert.equal(DEFAULTS.aiEmail, '');
});

test('withDefaults() fills in missing settings', () => {
  assert.deepEqual(withDefaults(undefined), DEFAULTS);
  assert.equal(withDefaults({ matSize: 5 }).matSize, 5);
  assert.equal(withDefaults({ matSize: 5 }).trail, DEFAULTS.trail);
});

test('withDefaults() moves old setting names to the new ones', () => {
  const s = withDefaults({ peek: false, peekCount: 4 });
  assert.equal(s.matOnlyTabs, false);
  assert.equal(s.matSize, 4);
  assert.ok(!('peek' in s) && !('peekCount' in s));
});

test('withDefaults() keeps the new name when both are saved', () => {
  assert.equal(withDefaults({ peekCount: 4, matSize: 9 }).matSize, 9);
});
