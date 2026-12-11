// The extension API: `browser` in Firefox/Zen/Safari, `chrome` in Chrome. Typed with Firefox's
// WebExtension types; feature-detect anything Firefox-only (tabs.hide, tabs.discard, menus).
export const api = globalThis.browser ?? globalThis.chrome;
// Turn untrusted text (tab titles, URLs, page text) into safe HTML.
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// querySelector that trusts the page: these ids and classes are ours.
export const $ = (q) => document.querySelector(q);
