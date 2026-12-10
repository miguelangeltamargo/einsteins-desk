// Tiny IndexedDB wrapper.
// `bites`: one record per tab: { tabId, url, title, hash, blob, at }.
//   `blob` is the bite: a ~320x240 WebP (or JPEG on Safari), usually 8–20 KB.
// `texts` (only while AI is on): one record per tab: { tabId, url, title, text, at }.
//   `text` is a short snippet of the page (description + first lines), under 1 KB,
//   so the model can tell what a sheet is about without the whole page.
// `visits` (while the trail is on): your trail, one record per page you actually read
//   (20 s or more): { vid, url, title, d, text, at, dwell, from, via, vec? }.
//   `from` = the url you came from, `via` = 'link' | 'opened' | 'switched'.
//   `text` and `vec` only while AI is on; `vec` = a short (256-number) embedding, added by the
//   new tab page. Capped at MAX_VISITS.
export const MAX_VISITS = 2000;
const DB = 'einsteins-desk';
let dbp;

function db() {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 3);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('bites')) d.createObjectStore('bites', { keyPath: 'tabId' });
      if (!d.objectStoreNames.contains('texts')) d.createObjectStore('texts', { keyPath: 'tabId' });
      if (!d.objectStoreNames.contains('visits')) d.createObjectStore('visits', { keyPath: 'vid', autoIncrement: true }).createIndex('at', 'at');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

export const getBite = (tabId) => tx('bites', 'readonly', (s) => s.get(tabId));
export const putBite = (rec) => tx('bites', 'readwrite', (s) => s.put(rec));
export const deleteBite = (tabId) => tx('bites', 'readwrite', (s) => s.delete(tabId));
export const allBites = () => tx('bites', 'readonly', (s) => s.getAll());
export const clearBites = () => tx('bites', 'readwrite', (s) => s.clear());

export const getText = (tabId) => tx('texts', 'readonly', (s) => s.get(tabId));
export const putText = (rec) => tx('texts', 'readwrite', (s) => s.put(rec));
export const deleteText = (tabId) => tx('texts', 'readwrite', (s) => s.delete(tabId));
export const allTexts = () => tx('texts', 'readonly', (s) => s.getAll());
export const clearTexts = () => tx('texts', 'readwrite', (s) => s.clear());

export const putVisit = (rec) => tx('visits', 'readwrite', (s) => s.put(rec));
export const clearVisits = () => tx('visits', 'readwrite', (s) => s.clear());
// Turning AI off keeps the trail but forgets the page text and embeddings in it.
export async function stripVisits() {
  const all = await recentVisits(Infinity);
  await tx('visits', 'readwrite', (s) => { all.forEach((v) => { if (v.text || v.vec) { delete v.vec; delete v.vecDoc; v.text = ''; s.put(v); } }); return null; });
}
// Newest first.
export const recentVisits = (n = MAX_VISITS) => tx('visits', 'readonly', (s) => s.getAll()).then((a) => a.sort((x, y) => y.at - x.at).slice(0, n));
// Drop the oldest visits past the cap.
export async function trimVisits() {
  const all = await recentVisits(Infinity);
  if (all.length <= MAX_VISITS) return;
  const old = all.slice(MAX_VISITS).map((v) => v.vid);
  await tx('visits', 'readwrite', (s) => { old.forEach((k) => s.delete(k)); return null; });
}
