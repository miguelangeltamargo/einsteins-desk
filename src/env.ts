// The extension API: `browser` in Firefox/Zen/Safari, `chrome` in Chrome. Typed with Firefox's
// WebExtension types; feature-detect anything Firefox-only (tabs.hide, tabs.discard, menus).
export const api: typeof browser = (globalThis as any).browser ?? (globalThis as any).chrome;

// Turn untrusted text (tab titles, URLs, page text) into safe HTML.
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

// querySelector that trusts the page: these ids and classes are ours.
export const $ = <T extends HTMLElement = HTMLElement>(q: string): T => document.querySelector(q) as T;

// An error with a plain message for people and the raw details for "Copy details".
export type DetailedError = Error & { detail?: string };
