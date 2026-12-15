import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { store } from './setup.mjs';
const { serverUrl, chat, webSearch } = await import('../../extension/ai.js');

test('serverUrl() adds https for public hosts and http only for local ones', () => {
  assert.equal(serverUrl('ai.example.com'), 'https://ai.example.com');
  assert.equal(serverUrl('ai.example.com/'), 'https://ai.example.com');
  assert.equal(serverUrl('localhost:11434'), 'http://localhost:11434');
  assert.equal(serverUrl('192.168.1.20:11434'), 'http://192.168.1.20:11434');
  assert.equal(serverUrl('10.0.0.5'), 'http://10.0.0.5');
  assert.equal(serverUrl('172.20.0.1'), 'http://172.20.0.1');
  assert.equal(serverUrl('172.40.0.1'), 'https://172.40.0.1');
  assert.equal(serverUrl('box.local:11434'), 'http://box.local:11434');
  assert.equal(serverUrl('  http://ai.example.com//  '), 'http://ai.example.com');
  assert.equal(serverUrl(''), '');
  assert.equal(serverUrl(null), '');
});

// Every fetch the module makes lands here instead of the network.
let calls;
const reply = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), headers: { ...(init.headers || {}) } });
    return String(url).includes('/search') ? reply({ results: [] }) : reply({ message: { content: 'hi' } });
  };
  store.settings = { aiOn: true, aiEndpoint: 'ai.example.com', aiKeyId: 'id1', aiKeySecret: 'sec1', aiSearch: true };
});

test('chat() refuses to run while AI is off', async () => {
  store.settings = { aiOn: false };
  await assert.rejects(chat([{ role: 'user', content: 'x' }]), /AI is off/);
  assert.equal(calls.length, 0);
});

test('the access key goes to the model server', async () => {
  await chat([{ role: 'user', content: 'x' }]);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /^https:\/\/ai\.example\.com\//);
  assert.equal(calls[0].headers['CF-Access-Client-Id'], 'id1');
  assert.equal(calls[0].headers['CF-Access-Client-Secret'], 'sec1');
});

test('the access key never goes to a different search host', async () => {
  store.settings.aiSearchUrl = 'https://search.other.example/search';
  await webSearch('cats');
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /^https:\/\/search\.other\.example\/search\?q=cats/);
  assert.equal(calls[0].headers['CF-Access-Client-Id'], undefined);
  assert.equal(calls[0].headers['CF-Access-Client-Secret'], undefined);
});

test('the default search server is the model server, so it gets the key', async () => {
  await webSearch('cats');
  assert.match(calls[0].url, /^https:\/\/ai\.example\.com\/search\?q=cats/);
  assert.equal(calls[0].headers['CF-Access-Client-Id'], 'id1');
});

// ---- email sign-in ----
test('a signed-in session token goes instead of the access key, only to the model server', async () => {
  store.settings.aiToken = 'eds_tok';
  await chat([{ role: 'user', content: 'x' }]);
  assert.equal(calls[0].headers.Authorization, 'Bearer eds_tok');
  assert.equal(calls[0].headers['CF-Access-Client-Id'], undefined);
  store.settings.aiSearchUrl = 'https://search.other.example/search';
  await webSearch('cats');
  assert.equal(calls[1].headers.Authorization, undefined);
});

test('a refused session says to sign in again', async () => {
  store.settings.aiToken = 'eds_tok';
  globalThis.fetch = async () => new Response('{"error":"sign in required"}', { status: 401 });
  await assert.rejects(chat([{ role: 'user', content: 'x' }]), /signed out of the model server/);
});

test('requestCode and verifyCode talk to /auth on the model server', async () => {
  const { requestCode, verifyCode } = await import('../../extension/ai.js');
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), body: JSON.parse(init.body) });
    return reply(String(url).endsWith('/auth/code') ? { ok: true, message: 'Code sent.' } : { token: 'eds_new', email: 'ann@example.com' });
  };
  assert.equal(await requestCode('ai.example.com', 'ann@example.com'), 'Code sent.');
  assert.deepEqual(await verifyCode('ai.example.com', 'ann@example.com', '123456'), { token: 'eds_new', email: 'ann@example.com' });
  assert.equal(seen[0].url, 'https://ai.example.com/auth/code');
  assert.deepEqual(seen[0].body, { email: 'ann@example.com' });
  assert.equal(seen[1].url, 'https://ai.example.com/auth/verify');
  assert.equal(seen[1].body.code, '123456');
});

test('sign-in errors are plain sentences', async () => {
  const { requestCode, verifyCode } = await import('../../extension/ai.js');
  globalThis.fetch = async () => new Response('{"error":"That code doesn\'t match. 4 tries left."}', { status: 400 });
  await assert.rejects(verifyCode('ai.example.com', 'a@example.com', '000000'), /4 tries left/);
  globalThis.fetch = async () => new Response('nope', { status: 404 });
  await assert.rejects(requestCode('localhost:11434', 'a@example.com'), /doesn't offer email sign-in/);
});

test('deviceName() names the browser and system only', async () => {
  const { deviceName } = await import('../../extension/ai.js');
  assert.equal(deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:140.0) Gecko/20100101 Firefox/140.0 Zen/1.26b'), 'Zen on macOS');
  assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'), 'Chrome on Windows');
});
