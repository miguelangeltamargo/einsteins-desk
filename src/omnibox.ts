// The "d" keyword in the address bar (Zen's floating URL bar, Firefox's and Chrome's too).
// Type `d ` and then words: it suggests your open tabs, stacks and recent trail as you type.
// `d focus planning my trip` sets your focus. Enter on plain words searches the desk.
// Nothing leaves the browser: suggestions come from tabs, storage and IndexedDB.
import { recentVisits, type Visit } from './db.js';
import { api } from './env.js';

type Tab = browser.tabs.Tab;
type Suggest = { content: string; description: string };
// Where the desk should open to. Mirrors openDesk() in background.ts.
export type DeskOpen = { focus?: string | true; q?: string; stack?: string };

const MAX = 6;
// Chrome reads descriptions as XML (and allows <match>/<url>/<dim>). Firefox shows plain text.
const xml = typeof (globalThis as any).browser?.runtime?.getBrowserInfo !== 'function';
const esc = (s: string) => (xml ? s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] as string) : s);
const dim = (s: string) => (xml ? `<dim>${esc(s)}</dim>` : s);
const url = (s: string) => (xml ? `<url>${esc(s)}</url>` : s);
const host = (u = '') => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const short = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

// Every word has to show up in the title or address.
const hits = (words: string[], ...fields: (string | undefined)[]) => {
  const hay = fields.join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
};

async function suggestions(text: string): Promise<Suggest[]> {
  const t = text.trim();
  const fm = /^focus\s+(.+)/i.exec(t);
  if (fm) return [{ content: 'focus:' + fm[1], description: `Set your focus: ${esc(fm[1])} ${dim('· gathers the tabs that go with it into a stack')}` }];
  if (!t) return [];
  const words = t.toLowerCase().split(/\s+/);
  const out: Suggest[] = [];
  const deskPage = api.runtime.getURL('');

  const tabs = (await api.tabs.query({})).filter((x) => x.id != null && !(x.url || '').startsWith(deskPage) && hits(words, x.title, x.url));
  tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  for (const x of tabs.slice(0, 4)) out.push({ content: 'tab:' + x.id, description: `${esc(short(x.title || host(x.url)))} ${dim('· open tab, ' + host(x.url))}` });

  const { desk } = await api.storage.local.get('desk');
  const stacks = Object.entries((desk?.stacks || {}) as Record<string, { name: string; order: number[] }>);
  for (const [k, s] of stacks.filter(([, s]) => hits(words, s.name)).slice(0, 2)) {
    out.push({ content: 'stack:' + k, description: `${esc(s.name)} ${dim(`· stack of ${s.order.length} on your desk`)}` });
  }

  if (out.length < MAX) {
    const open = new Set(tabs.map((x) => x.url));
    const seen = new Set<string>();
    const trail = (await recentVisits(400).catch(() => [] as Visit[])).filter((v) => {
      if (open.has(v.url) || seen.has(v.url) || !hits(words, v.title, v.url)) return false;
      seen.add(v.url); return true;
    });
    for (const v of trail.slice(0, MAX - out.length)) out.push({ content: v.url, description: `${esc(short(v.title || host(v.url)))} ${dim('· from your trail')} ${url(host(v.url))}` });
  }
  return out.slice(0, MAX);
}

export function setupOmnibox(openDesk: (o: DeskOpen) => unknown) {
  const box = api.omnibox;
  if (!box) return; // Safari has no omnibox API
  box.setDefaultSuggestion({ description: 'Search your desk (or type "focus" and what you\'re working on)' });
  let seq = 0;
  box.onInputChanged.addListener((text, suggest) => {
    const n = ++seq;
    suggestions(text).then((s) => { if (n === seq) suggest(s); }).catch(() => {});
  });
  box.onInputEntered.addListener(async (text, how) => {
    const t = text.trim();
    if (t.startsWith('tab:')) {
      const tab: Tab | undefined = await api.tabs.get(+t.slice(4)).catch(() => undefined);
      if (tab?.id != null) { await api.tabs.update(tab.id, { active: true }); if (tab.windowId != null) api.windows.update(tab.windowId, { focused: true }); return; }
    }
    if (t.startsWith('stack:')) return openDesk({ stack: t.slice(6) });
    const fm = /^focus(?::|\s+)(.+)/i.exec(t);
    if (fm) return openDesk({ focus: fm[1].trim() });
    if (/^https?:\/\//.test(t)) {
      if (how === 'currentTab') {
        const [cur] = await api.tabs.query({ active: true, currentWindow: true });
        if (cur?.id != null) return api.tabs.update(cur.id, { url: t });
      }
      return api.tabs.create({ url: t, active: how !== 'newBackgroundTab' });
    }
    return openDesk(t ? { q: t } : {});
  });
}
