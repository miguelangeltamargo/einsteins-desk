import { test } from 'node:test';
import assert from 'node:assert/strict';
const { focusWords, localFocus, mergeObvious, niceName } = await import('../../extension/focus.js');

const sheets = [
  { id: 1, t: 'TypeScript handbook', d: 'typescriptlang.org', text: '' },
  { id: 2, t: 'Rust ownership explained', d: 'rust-lang.org', text: '' },
  { id: 3, t: 'Flights to Lisbon', d: 'google.com', text: 'cheap flights lisbon portugal' },
  { id: 4, t: 'Hotels in Lisbon', d: 'booking.com', text: '' },
  { id: 5, t: 'Hacker News', d: 'news.ycombinator.com', text: 'a post about rust' },
];

test('focus words drop filler and meet across word endings', () => {
  assert.deepEqual(focusWords('Planning my trip to Lisbon'), ['trip', 'lisbon']);
  assert.ok(focusWords('flights').includes('flight'));
  assert.deepEqual(focusWords('the and of'), []);
  assert.deepEqual(focusWords('Q1 2027 roadmap'), ['q1', '2027', 'roadmap']);
});

test('without AI, title and site matches are kept; page-text-only matches are "maybe"', () => {
  const r = localFocus('trip to lisbon', sheets);
  const kept = r.picks.filter((p) => p.keep).map((p) => p.id).sort();
  assert.deepEqual(kept, [3, 4]);
  const rust = localFocus('rust', sheets);
  assert.deepEqual(rust.picks.filter((p) => p.keep).map((p) => p.id), [2]);
  assert.ok(rust.picks.some((p) => p.id === 5 && !p.keep)); // only in its page text
  assert.equal(r.name, 'Trip to lisbon');
});

test('ticks you gave are kept, unticks are left out on the next try', () => {
  const r = localFocus('lisbon', sheets, { no: [4], yes: [1] });
  assert.ok(!r.picks.some((p) => p.id === 4));
  assert.ok(r.picks.find((p) => p.id === 1)?.keep);
});

test('nothing matches: no picks, no crash', () => {
  assert.deepEqual(localFocus('astronomy', sheets).picks, []);
  assert.deepEqual(localFocus('', sheets).picks, []);
});

test('obvious word matches the model skipped come back unticked', () => {
  const ai = { name: 'Lisbon', picks: [{ id: 3, score: 0.9, keep: true }] };
  const m = mergeObvious(ai, localFocus('lisbon', sheets));
  assert.deepEqual(m.picks.map((p) => [p.id, p.keep]), [[3, true], [4, false]]);
});

test('stack names are short and start with a capital', () => {
  assert.equal(niceName('  planning   my trip '), 'Planning my trip');
  assert.equal(niceName('x'.repeat(80)).length, 40);
});

test('cleanTopicName drops echoed prompt text and junk', async () => {
  const { cleanTopicName } = await import('../../extension/focus.js');
  assert.equal(cleanTopicName('2 to 4 words'), '');
  assert.equal(cleanTopicName('"2-4 words"'), '');
  assert.equal(cleanTopicName('Group 3'), '');
  assert.equal(cleanTopicName(''), '');
  assert.equal(cleanTopicName(null), '');
  assert.equal(cleanTopicName('123'), '');
  assert.equal(cleanTopicName('a very long rambling name that goes on and on forever'), '');
});

test('cleanTopicName tidies good names and refuses ones already used', async () => {
  const { cleanTopicName } = await import('../../extension/focus.js');
  assert.equal(cleanTopicName('  "lisbon trip planning". '), 'Lisbon trip planning');
  assert.equal(cleanTopicName('[2] Rust async errors'), 'Rust async errors');
  assert.equal(cleanTopicName('Rust async errors', ['rust async errors']), '');
  assert.equal(cleanTopicName('Word games'), 'Word games');
});
