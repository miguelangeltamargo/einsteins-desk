import { test } from 'node:test';
import assert from 'node:assert/strict';
import './setup.mjs';
const { esc } = await import('../../extension/env.js');

test('esc() escapes every HTML special character', () => {
  assert.equal(esc(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
});

test('esc() turns null and undefined into empty text', () => {
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(42), '42');
});
