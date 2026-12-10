// The one door to the model. The extension never talks to a model directly:
// everything goes through chat() and embed() at the endpoint set in Settings,
// so moving the model from the Windows test box to Ubuntu only changes the URL.
// Speaks Ollama's native API (/api/chat, /api/embed, /api/tags).
import { getSettings } from './settings.js';

const api = globalThis.browser ?? globalThis.chrome;

async function call(path, body, timeoutMs = 60000) {
  const s = await getSettings(api);
  if (!s.aiOn) throw new Error('AI is off. Turn it on in Settings.');
  const base = String(s.aiEndpoint || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) throw new Error('The model server address must start with http:// or https://');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(base + path, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }
      : { signal: ctl.signal });
    // 403 here usually means the server's OLLAMA_ORIGINS doesn't allow extension pages.
    if (!res.ok) throw new Error(`Server said ${res.status}${res.status === 403 ? ' (check OLLAMA_ORIGINS on the server)' : ''}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
    return { json: await res.json(), s };
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`No answer after ${timeoutMs / 1000}s. Is the server (or SSH tunnel) running?`);
    if (e instanceof TypeError) throw new Error(`Can't reach ${base}. Is the server (or SSH tunnel) running?`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// messages: [{ role: 'system' | 'user' | 'assistant', content }]. Returns the reply text.
// Thinking is off: these are short tasks (name a stack, keep/drop a sheet) and
// qwen3.5's reasoning would take ~15 s instead of <1 s.
// json: true asks the model for a JSON object and parses it.
export async function chat(messages, { json = false, options } = {}) {
  const s0 = await getSettings(api);
  const { json: r } = await call('/api/chat', {
    model: s0.aiChatModel, messages, stream: false, think: false,
    ...(json ? { format: 'json' } : {}), ...(options ? { options } : {}),
  });
  const text = r.message?.content ?? '';
  return json ? JSON.parse(text) : text;
}

// input: a string or an array of strings. Always returns an array of vectors.
export async function embed(input) {
  const s0 = await getSettings(api);
  const { json: r } = await call('/api/embed', { model: s0.aiEmbedModel, input });
  return r.embeddings;
}

// For the Settings "Test connection" button: is the server up, are both models
// there, and how fast is one round trip of each. Sends only fixed test text.
export async function testConnection() {
  const t0 = performance.now();
  const { json: tags, s } = await call('/api/tags', null, 10000);
  const have = new Set((tags.models || []).flatMap((m) => [m.name, m.model]));
  const missing = [s.aiChatModel, s.aiEmbedModel].filter((m) => !have.has(m) && !have.has(`${m}:latest`));
  if (missing.length) return { ok: false, msg: `Server is up, but it doesn't have: ${missing.join(', ')}. Run "ollama pull" for it on the server.` };
  const t1 = performance.now();
  const reply = await chat([{ role: 'user', content: 'Reply with exactly: ready' }]);
  const t2 = performance.now();
  const [vec] = await embed('Einstein\'s Desk connection test');
  const t3 = performance.now();
  const ms = (a, b) => Math.round(b - a);
  return {
    ok: true,
    msg: `Connected. Server ${ms(t0, t1)} ms · chat "${reply.trim().slice(0, 40)}" in ${ms(t1, t2)} ms · embedding (${vec?.length ?? 0} numbers) in ${ms(t2, t3)} ms.`,
  };
}
