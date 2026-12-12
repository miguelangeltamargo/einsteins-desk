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
