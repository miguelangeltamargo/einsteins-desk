// Tiny IndexedDB wrapper.
// `bites`: one record per tab: { tabId, url, title, hash, blob, at }.
//   `blob` is the bite: a ~320x240 WebP (or JPEG on Safari), usually 8–20 KB.
// `texts` (only while AI is on): one record per tab: { tabId, url, title, text, at }.
//   `text` is a short snippet of the page (description + first lines), under 1 KB,
//   so the model can tell what a sheet is about without the whole page.
const DB = 'einsteins-desk';
let dbp;

function db() {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('bites')) d.createObjectStore('bites', { keyPath: 'tabId' });
      if (!d.objectStoreNames.contains('texts')) d.createObjectStore('texts', { keyPath: 'tabId' });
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
