// New tab page: your trail and where it might go next. Never opens anything by itself.
import { getSettings } from './settings.js';
import { showError } from './errui.js';
import { recentMap, cachedMap, cacheMap } from './trail.js';
import { api, esc, $ } from './env.js';
const out = $('#out');
const ago = (t = Date.now()) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const mins = (ms = 0) => `${Math.max(1, Math.round(ms / 60000))} min`;
const tag = (x) => x.kind === 'open' ? 'Open tab' : x.kind === 'asleep' ? 'Asleep' : x.kind === 'history' ? `History · ${ago(x.at)}` : `Read ${mins(x.dwell)} · ${ago(x.at)}`;
const fav = (x) => x.fav && /^(https?:|data:)/.test(x.fav) ? `<img src="${esc(x.fav)}" alt="">` : '<i></i>';
const row = (x) => `<a class="row" href="${esc(x.url)}" data-tab="${x.tabId ?? ''}">${fav(x)}<span>${esc(x.title || x.url)}<small>${esc(x.d)} · ${tag(x)}</small></span></a>`;
$('#desk').onclick = () => api.tabs.update({ url: api.runtime.getURL('desk.html') });
$('#settings').onclick = () => api.tabs.update({ url: api.runtime.getURL('desk.html?settings=1') });
const skeleton = (msg) => `<p class="sub" role="status">${esc(msg)}</p>${'<div class="row skel" aria-hidden="true"><i></i><span><b></b><b></b></span></div>'.repeat(3)}`;
out.innerHTML = skeleton('Loading…');
// Always first: your focus and the sheets on your focus mat.
async function matBlock() {
    const { mat = [], matStack = null, desk = {}, focus = null } = await api.storage.local.get(['mat', 'matStack', 'desk', 'focus']);
    const name = (matStack && desk.stacks?.[matStack]?.name) || focus?.text || '';
    const me = await api.tabs.getCurrent().catch(() => null);
    const tabs = (await Promise.all(mat.slice(0, 12).map((id) => api.tabs.get(id).catch(() => null)))).filter((t) => !!t && !!t.url && t.id !== me?.id);
    const rows = tabs.map((t) => row({ url: t.url, title: t.title || '', tabId: t.id, fav: t.favIconUrl, d: (() => { try {
            return new URL(t.url).hostname.replace(/^www\./, '');
        }
        catch {
            return '';
        } })(), kind: t.discarded ? 'asleep' : 'open' })).join('');
    return `<section class="matblock">${name ? `<p class="focus">Your focus: <b>${esc(name)}</b></p>` : '<p class="focus">Your focus mat</p>'}
    ${rows ? `<div class="matrows">${rows}</div>` : '<p class="sub">Your focus mat is empty. Put sheets on it from the desk.</p>'}</section>`;
}
let head = '';
// Clicking an open or sleeping tab switches to it and closes this new tab.
out.addEventListener('click', async (e) => {
    const a = e.target.closest('a.row');
    if (!a || !a.dataset.tab || e.button || e.metaKey || e.ctrlKey)
        return;
    e.preventDefault();
    const me = await api.tabs.getCurrent();
    const t = await api.tabs.update(+a.dataset.tab, { active: true }).catch(() => null);
    if (!t) {
        location.href = a.href;
        return;
    }
    if (t.windowId != null)
        api.windows.update(t.windowId, { focused: true });
    if (me?.id != null)
        api.tabs.remove(me.id);
});
const link = (x) => `<a class="row new" href="${esc(x.url)}">${fav(x)}<span>${esc(x.title || x.url)}<small>${esc(x.d)}${x.snippet ? ' · ' + esc(x.snippet.slice(0, 140)) : ''}</small></span></a>`;
const trailLine = (t) => `<p class="trail">${[...t].reverse().map((v) => `<a href="${esc(v.url)}" title="${esc(v.title)}">${esc((v.title || v.d).slice(0, 48))}</a>`).join('<span>→</span>')}</p>`;
// With AI on: new pages for your focus mat (main) and your off-focus topics (dimmed, to the side).
function drawAI(m, trail) {
    const main = !m.hasMat
        ? '<p class="sub">Put a few sheets on your focus mat (or give a stack the mat) and new pages for it will show up here.</p>'
        : !m.search
            ? '<p class="sub">Turn on "Find new pages on the web for my focus" in the desk\'s settings (AI section) to see pages you haven\'t found yet.</p>'
            : m.links.length ? m.links.map(link).join('') : '<p class="sub">Nothing new turned up this time. It looks again when your mat changes.</p>';
    const side = m.bubbles.length ? `<aside class="off"><h2>Off your focus</h2><p class="sub">Other paths you took lately. Not what you're on now, but here if you want them later.</p>
    ${m.bubbles.map((b) => `<div class="bubble"><h3>${esc(b.name)}</h3>${trailLine(b.trail)}${b.links.map(link).join('')}</div>`).join('')}</aside>` : '';
    out.innerHTML = `${head}<div class="cols"><div class="maincol">
    <section><h2>New for your focus</h2>${main}</section>
    ${trail.length ? `<section><h2>Your trail</h2>${trailLine(trail)}</section>` : ''}
    </div>${side}</div>`;
}
let failed = null; // the last suggestions error, if any
async function show() {
    const cfg = await getSettings(api);
    head = await matBlock().catch(() => '');
    if (!cfg.trail && !cfg.aiOn) {
        out.innerHTML = head + '<p class="sub">Turn on "Keep a trail of the pages I read" in the desk\'s settings to see your trail and the pages worth picking back up here.</p>';
        return;
    }
    const plain = await recentMap().catch(() => null);
    let note = '';
    failed = null;
    if (cfg.aiOn) {
        // The background keeps this ready; if it hasn't yet, build it now (searching takes a few seconds).
        let m = await cachedMap().catch(() => null);
        if (m)
            api.runtime.sendMessage({ type: 'map-refresh' }).catch(() => { });
        else {
            out.innerHTML = head + skeleton(cfg.aiSearch ? 'Looking for new pages for your focus…' : 'Mapping your trail…');
            try {
                m = await cacheMap();
            }
            catch (e) {
                failed = e;
                note = '<div class="sub err" id="aierr"></div>';
            }
        }
        if (m) {
            drawAI(m, plain?.trail || []);
            return;
        }
    }
    // Without AI (or if the server can't be reached): your trail and the pages you spent most time on.
    const p = plain;
    if (!p || p.empty) {
        out.innerHTML = head + '<p class="sub">Your trail starts here. Pages you read for 20 seconds or more show up as you go.</p>' + note;
        wireErr();
        return;
    }
    out.innerHTML = `${head}
    <section><h2>Your trail</h2>${trailLine(p.trail)}</section>
    ${p.cont.length ? `<section><h2>Pick up where you left off</h2><p class="sub">The pages you spent the most time on lately.</p>${p.cont.map(row).join('')}</section>` : ''}
    ${note}`;
    wireErr();
}
// Suggestions failed: say so in one sentence, with Open settings, Try again and Copy details.
function wireErr() {
    const el = document.getElementById('aierr');
    if (!el || !failed)
        return;
    showError(el, failed, [
        { label: 'Try again', run: () => { failed = null; show(); } },
        { label: 'Open settings', run: () => api.tabs.update({ url: api.runtime.getURL('desk.html?settings=1') }) },
    ]);
}
show();
