// "Where your thinking is going": turns the trail (pages you read, in order) into
// suggestions for the new tab page. All the math runs here in the browser; the model
// server only turns text into vectors.
//
// - Direction: a recency-weighted average of the last pages you read (newer and longer
//   reads count more). "Continue" = your own pages that lie along that direction.
// - Missed ideas: Maximal Marginal Relevance. Pages relevant to your focus but far from
//   everything you've read lately. Shown separately so they never pass as "normal".
import { embed } from './ai.js';
import { getSettings } from './settings.js';
import { recentVisits, putVisit, allTexts, putText } from './db.js';

const api = globalThis.browser ?? globalThis.chrome;
const DIM = 256; // qwen3-embedding vectors can be cut short (Matryoshka); 256 numbers = 1 KB each
const readable = (u) => /^https?:/.test(u || '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const docOf = (x) => `${x.title || x.url}\n${x.d || host(x.url)}${x.text ? '\n' + x.text.slice(0, 400) : ''}`;
function short(v) {
  const a = Float32Array.from(v.slice(0, DIM));
  let n = 0; for (const x of a) n += x * x; n = Math.sqrt(n) || 1;
  for (let i = 0; i < a.length; i++) a[i] /= n;
  return a;
}
const dot = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += a[i] * b[i]; return d; };

// Give every item a .vec, embedding only what's missing (in batches).
async function fill(items, save) {
  const todo = items.filter((x) => !x.vec || x.vec.length !== DIM || x.vecDoc !== docOf(x));
  for (let i = 0; i < todo.length; i += 32) {
    const part = todo.slice(i, i + 32);
    const vs = await embed(part.map(docOf));
    part.forEach((x, j) => { x.vec = short(vs[j]); x.vecDoc = docOf(x); });
    if (save) await Promise.all(part.map(save));
  }
}

// What both maps start from: your focus (if set today), recent visits, open tabs, the trail.
async function gather() {
  const { focus } = await api.storage.local.get('focus');
  const focusText = focus && Date.now() - focus.at < 24 * 3600e3 ? focus.text : '';
  const visits = await recentVisits(400);
  const self = await api.tabs.getCurrent?.().catch(() => null);
  const ext = api.runtime.getURL('');
  const tabs = (await api.tabs.query({})).filter((t) => readable(t.url) && t.id !== self?.id && !t.url.startsWith(ext) && !t.incognito);
  // The trail: the last pages you read, newest first, one entry per page.
  const seen = new Set(), trail = [];
  for (const v of visits) { if (seen.has(v.url)) continue; seen.add(v.url); trail.push(v); if (trail.length >= 10) break; }
  return { focusText, visits, tabs, trail };
}

// Without AI: no embeddings, so no "direction" and no missed ideas. "Continue" = the pages
// you spent the most time on lately (longer reads count more, a day older counts half),
// not counting the last 3 you just saw. Open or sleeping tabs switch instead of reopening.
export async function recentMap() {
  const { focusText, visits, tabs, trail } = await gather();
  if (!trail.length) return { focusText, trail: [], cont: [], missed: [], empty: true };
  const now = Date.now(), recent3 = new Set(trail.slice(0, 3).map((v) => v.url));
  const byUrl = new Map();
  for (const v of visits) {
    if (now - v.at > 14 * 864e5 || recent3.has(v.url) || !readable(v.url)) continue;
    const x = byUrl.get(v.url) ?? byUrl.set(v.url, { url: v.url, title: v.title, d: v.d || host(v.url), at: v.at, dwell: 0, score: 0 }).get(v.url);
    x.dwell += v.dwell; x.score += Math.log1p(v.dwell / 20000) * 0.5 ** ((now - v.at) / 864e5);
  }
  const open = new Map(tabs.map((t) => [t.url, t]));
  const cont = [...byUrl.values()].sort((a, b) => b.score - a.score).slice(0, 6).map((x) => {
    const t = open.get(x.url);
    return t ? { ...x, kind: t.discarded ? 'asleep' : 'open', tabId: t.id, title: t.title || x.title, fav: t.favIconUrl } : { ...x, kind: 'read' };
  });
  return { focusText, trail: trail.slice(0, 6), cont, missed: [] };
}

export async function thoughtMap({ onStep = () => {} } = {}) {
  const cfg = await getSettings(api);
  const { focusText, visits, tabs, trail } = await gather();
  if (!trail.length) return { focusText, trail: [], cont: [], missed: [], empty: true };

  onStep('Mapping your trail…');
  await fill(visits.slice(0, 200), putVisit);
  const texts = new Map((await allTexts().catch(() => [])).map((r) => [r.tabId, r]));
  const tabItems = tabs.map((t) => {
    const r = texts.get(t.id), rec = r && r.url === t.url ? r : null;
    return { kind: t.discarded ? 'asleep' : 'open', tabId: t.id, url: t.url, title: t.title, d: host(t.url), fav: t.favIconUrl, text: rec?.text || '', vec: rec?.vec, vecDoc: rec?.vecDoc, rec };
  });
  await fill(tabItems, (x) => (x.rec ? putText({ ...x.rec, vec: x.vec, vecDoc: x.vecDoc }) : null));

  // Your direction: newer pages and longer reads weigh more.
  const dir = new Float32Array(DIM);
  trail.filter((v) => v.vec).forEach((v, i) => { const w = 0.7 ** i * Math.log1p(v.dwell / 20000); for (let k = 0; k < DIM; k++) dir[k] += w * v.vec[k]; });
  const dn = Math.hypot(...dir) || 1; for (let k = 0; k < DIM; k++) dir[k] /= dn;

  // Candidates: your open and sleeping tabs, pages you read in the last 2 weeks and,
  // if you turned it on, your browsing history. Not the last 3 pages (you just saw them).
  const recent3 = new Set(trail.slice(0, 3).map((v) => v.url));
  const pool = new Map();
  const add = (x) => { if (!recent3.has(x.url) && readable(x.url) && !pool.has(x.url)) pool.set(x.url, x); };
  tabItems.forEach(add);
  visits.filter((v) => Date.now() - v.at < 14 * 864e5).forEach((v) => add({ kind: 'read', url: v.url, title: v.title, d: v.d, text: v.text, vec: v.vec, vecDoc: v.vecDoc, at: v.at, dwell: v.dwell }));
  if (cfg.aiHistory && api.history && (await api.permissions.contains({ permissions: ['history'] }).catch(() => false))) {
    const hist = await api.history.search({ text: '', startTime: Date.now() - 14 * 864e5, maxResults: 150 }).catch(() => []);
    const extra = hist.filter((h) => !pool.has(h.url) && readable(h.url)).map((h) => ({ kind: 'history', url: h.url, title: h.title, d: host(h.url), at: h.lastVisitTime }));
    await fill(extra);
    extra.forEach(add);
  }
  const cands = [...pool.values()].filter((x) => x.vec);

  const cont = cands.map((x) => ({ ...x, score: dot(dir, x.vec) })).sort((a, b) => b.score - a.score).slice(0, 5);

  // Missed ideas need something to be relevant to: your focus, else your direction.
  let target = dir;
  if (focusText) [target] = (await embed(`Instruct: Given what someone wants to focus on, find web pages that help with it\nQuery: ${focusText}`)).map(short);
  const read = visits.slice(0, 20).map((v) => v.vec).filter(Boolean);
  const taken = new Set(cont.map((x) => x.url));
  const scored = cands.filter((x) => !taken.has(x.url)).map((x) => {
    const rel = dot(target, x.vec), near = Math.max(0, ...read.map((r) => dot(r, x.vec)));
    return { ...x, rel, near, score: 0.5 * rel - 0.5 * near };
  });
  // Still has to be relevant: only the more relevant half of the candidates qualifies.
  const rels = scored.map((x) => x.rel).sort((a, b) => a - b), cut = rels[Math.floor(rels.length / 2)] ?? 0;
  const missed = scored.filter((x) => x.rel >= cut).sort((a, b) => b.score - a.score).slice(0, 3);

  return { focusText, trail: trail.slice(0, 6), cont, missed };
}

// ---- background mapping ------------------------------------------------------------
// The background runs thoughtMap() every few minutes and after new reading, and keeps the
// result here, so a new tab shows suggestions at once instead of waiting on the GPU.
// Stored without vectors or page text: just what the new tab page draws.
export const MAP_FRESH = 15 * 60000;
const slim = (x) => ({ kind: x.kind, tabId: x.tabId, url: x.url, title: x.title, d: x.d, fav: x.fav, at: x.at, dwell: x.dwell });
export async function cacheMap() {
  const m = await thoughtMap();
  const mapCache = { at: Date.now(), focusText: m.focusText, cont: (m.cont || []).map(slim), missed: (m.missed || []).map(slim), empty: !!m.empty };
  await api.storage.local.set({ mapCache });
  return mapCache;
}
// The cached map with tab states brought up to date (tabs close, sleep and wake in between).
export async function cachedMap() {
  const { mapCache } = await api.storage.local.get('mapCache');
  if (!mapCache || Date.now() - mapCache.at > MAP_FRESH) return null;
  const tabs = new Map((await api.tabs.query({})).filter((t) => readable(t.url)).map((t) => [t.url, t]));
  const fix = (x) => { const t = tabs.get(x.url); return t ? { ...x, kind: t.discarded ? 'asleep' : 'open', tabId: t.id, fav: t.favIconUrl || x.fav } : { ...x, kind: x.kind === 'history' ? 'history' : 'read', tabId: undefined }; };
  return { ...mapCache, cont: mapCache.cont.map(fix), missed: mapCache.missed.map(fix) };
}
