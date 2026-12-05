// Tiny IndexedDB wrapper. One record per tab: { tabId, url, title, hash, blob, at }.
// `blob` is the bite: a ~320x240 WebP (or JPEG on Safari), usually 8–20 KB.
const DB = 'einsteins-desk', STORE = 'bites';
let dbp;

function db() {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'tabId' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

export const getBite = (tabId) => tx('readonly', (s) => s.get(tabId));
export const putBite = (rec) => tx('readwrite', (s) => s.put(rec));
export const deleteBite = (tabId) => tx('readwrite', (s) => s.delete(tabId));
export const allBites = () => tx('readonly', (s) => s.getAll());
export const clearBites = () => tx('readwrite', (s) => s.clear());
