// New tab page: your trail and where it might go next. Never opens anything by itself.
import { getSettings } from './settings.js';
import { thoughtMap, recentMap, cachedMap } from './trail.js';

const api = globalThis.browser ?? globalThis.chrome;
const $ = (q) => document.querySelector(q), out = $('#out');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const mins = (ms) => `${Math.max(1, Math.round(ms / 60000))} min`;
const tag = (x) => x.kind === 'open' ? 'Open tab' : x.kind === 'asleep' ? 'Asleep' : x.kind === 'history' ? `History · ${ago(x.at)}` : `Read ${mins(x.dwell)} · ${ago(x.at)}`;
const fav = (x) => x.fav && /^(https?:|data:)/.test(x.fav) ? `<img src="${esc(x.fav)}" alt="">` : '<i></i>';
const row = (x) => `<a class="row" href="${esc(x.url)}" data-tab="${x.tabId ?? ''}">${fav(x)}<span>${esc(x.title || x.url)}<small>${esc(x.d)} · ${tag(x)}</small></span></a>`;

$('#desk').onclick = () => api.tabs.update({ url: api.runtime.getURL('desk.html') });

// Clicking an open or sleeping tab switches to it and closes this new tab.
out.addEventListener('click', async (e) => {
  const a = e.target.closest('a.row'); if (!a || !a.dataset.tab || e.button || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  const me = await api.tabs.getCurrent();
  const t = await api.tabs.update(+a.dataset.tab, { active: true }).catch(() => null);
  if (!t) { location.href = a.href; return; }
  api.windows.update(t.windowId, { focused: true });
  if (me) api.tabs.remove(me.id);
});

async function show() {
  const cfg = await getSettings(api);
  if (!cfg.trail) { out.innerHTML = '<p class="sub">Turn on "Keep a trail of the pages I read" in the desk\'s settings to see your trail and the pages worth picking back up here.</p>'; return; }
  let m;
  // With AI on, the full map; if the model server can't be reached, fall back to the plain one.
  let note = '';
  if (cfg.aiOn) {
    // The background keeps a fresh map ready; use it at once and let it refresh for next time.
    const c = await cachedMap().catch(() => null);
    if (c) {
      const plain = await recentMap().catch(() => null); // the trail itself is always current
      m = { ...c, trail: plain?.trail || [], empty: plain?.empty ?? c.empty };
      api.runtime.sendMessage({ type: 'map-refresh' }).catch(() => {});
    } else {
      try { m = await thoughtMap({ onStep: (s) => (out.innerHTML = `<p class="sub">${esc(s)}</p>`) }); }
      catch (e) { note = `<p class="sub err">AI suggestions are off for now: ${esc(e.message)}</p>`; }
    }
  }
  if (!m) {
    try { m = await recentMap(); }
    catch (e) { out.innerHTML = `<p class="sub err">${esc(e.message)}</p>`; return; }
  }
  if (m.empty) { out.innerHTML = '<p class="sub">Your trail starts here. Pages you read for 20 seconds or more show up as you go.</p>'; return; }
  const plain = !cfg.aiOn || note;
  out.innerHTML = `
    ${m.focusText ? `<p class="focus">Focus: <b>${esc(m.focusText)}</b></p>` : ''}
    <section><h2>Your trail</h2><p class="trail">${[...m.trail].reverse().map((v) => `<a href="${esc(v.url)}" title="${esc(v.title)}">${esc((v.title || v.d).slice(0, 48))}</a>`).join('<span>→</span>')}</p></section>
    ${m.cont.length ? `<section><h2>${plain ? 'Pick up where you left off' : 'Continue'}</h2><p class="sub">${plain ? 'The pages you spent the most time on lately.' : 'Your own pages that lie along where you\'ve been heading.'}</p>${m.cont.map(row).join('')}</section>` : ''}
    ${m.missed.length ? `<section class="missed"><h2>You might have missed</h2><p class="sub">Relevant to ${m.focusText ? 'your focus' : 'where you\'re heading'}, but unlike what you've read lately.</p>${m.missed.map(row).join('')}</section>` : ''}
    ${note}`;
}
show();
