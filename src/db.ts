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
export interface Bite { tabId: number; url: string; title: string; hash: number; blob: Blob; at: number }
export interface TextRec { tabId: number; url: string; title: string; text: string; at: number; vec?: ArrayLike<number>; vecDoc?: string }
export interface Visit {
  vid?: number; url: string; title: string; d: string; text: string; at: number; dwell: number;
  from?: string | null; via?: 'link' | 'opened' | 'switched' | ''; vec?: ArrayLike<number>; vecDoc?: string;
}
type StoreName = 'bites' | 'texts' | 'visits';

export const MAX_VISITS = 2000;
const DB = 'einsteins-desk';
let dbp: Promise<IDBDatabase> | undefined;

function db() {
  return (dbp ??= new Promise<IDBDatabase>((resolve, reject) => {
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

async function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | null): Promise<T> {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result as T);
    t.onerror = () => reject(t.error);
  });
}

export const getBite = (tabId: number) => tx<Bite | undefined>('bites', 'readonly', (s) => s.get(tabId));
export const putBite = (rec: Bite) => tx<void>('bites', 'readwrite', (s) => s.put(rec));
export const deleteBite = (tabId: number) => tx<void>('bites', 'readwrite', (s) => s.delete(tabId));
export const allBites = () => tx<Bite[]>('bites', 'readonly', (s) => s.getAll());
export const clearBites = () => tx<void>('bites', 'readwrite', (s) => s.clear());

export const getText = (tabId: number) => tx<TextRec | undefined>('texts', 'readonly', (s) => s.get(tabId));
export const putText = (rec: TextRec) => tx<void>('texts', 'readwrite', (s) => s.put(rec));
export const deleteText = (tabId: number) => tx<void>('texts', 'readwrite', (s) => s.delete(tabId));
export const allTexts = () => tx<TextRec[]>('texts', 'readonly', (s) => s.getAll());
export const clearTexts = () => tx<void>('texts', 'readwrite', (s) => s.clear());

export const putVisit = (rec: Visit) => tx<void>('visits', 'readwrite', (s) => s.put(rec));
export const clearVisits = () => tx<void>('visits', 'readwrite', (s) => s.clear());
// Turning AI off keeps the trail but forgets the page text and embeddings in it.
export async function stripVisits() {
  const all = await recentVisits(Infinity);
  await tx<void>('visits', 'readwrite', (s) => { all.forEach((v) => { if (v.text || v.vec) { delete v.vec; delete v.vecDoc; v.text = ''; s.put(v); } }); return null; });
}
// Newest first.
export const recentVisits = (n = MAX_VISITS) => tx<Visit[]>('visits', 'readonly', (s) => s.getAll()).then((a) => a.sort((x, y) => y.at - x.at).slice(0, n));
// Drop the oldest visits past the cap.
export async function trimVisits() {
  const all = await recentVisits(Infinity);
  if (all.length <= MAX_VISITS) return;
  const old = all.slice(MAX_VISITS).map((v) => v.vid);
  await tx<void>('visits', 'readwrite', (s) => { old.forEach((k) => s.delete(k as number)); return null; });
}
