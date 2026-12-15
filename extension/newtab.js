// New tab page: your focus mat, pinned pages, your trail and where it might go next.
// Never opens anything by itself. You arrange it: reorder, turn off or fold sections (Arrange
// panel), pin pages to the top, hide pages you don't want suggested. Optional photo background.
import { getSettings, saveSettings } from './settings.js';
import { showError } from './errui.js';
import { recentMap, cachedMap, cacheMap } from './trail.js';
import { currentPhoto, sized, credit, forgetPhotos, TOPICS } from './photo.js';
import { getBite, recentVisits } from './db.js';
import { api, esc, $ } from './env.js';
const NAMES = { mat: 'Your focus mat', pins: 'Pinned', new: 'New for your focus', trail: 'Your trail', cont: 'Pick up where you left off', off: 'Off your focus' };
const MAIN = ['mat', 'pins', 'new', 'trail', 'cont']; // 'off' always sits to the side
const AI_ONLY = new Set(['new', 'off']);
const MAX_PINS = 24, MAX_HIDDEN = 500;
const out = $('#out');
let cfg;
let pins = [], hidden = new Set();
let mat = { name: '', items: [] };
let plain = null, map = null, failed = null, loading = '';
const known = new Map(); // what each row on screen points to, for the pin button
const ago = (t = Date.now()) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const mins = (ms = 0) => `${Math.max(1, Math.round(ms / 60000))} min`;
const host = (u) => { try {
    return new URL(u).hostname.replace(/^www\./, '');
}
catch {
    return '';
} };
const tag = (x) => x.kind === 'open' ? 'Open tab' : x.kind === 'asleep' ? 'Asleep' : x.kind === 'history' ? `History · ${ago(x.at)}` : `Read ${mins(x.dwell)} · ${ago(x.at)}`;
const fav = (x) => x.fav && /^(https?:|data:)/.test(x.fav) ? `<img src="${esc(x.fav)}" alt="">` : '<i></i>';
const ICON = {
    pin: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 1.5 14.5 6l-2 .5-2.8 2.8.3 3.2-1.5 1.5-2.6-2.6L2.5 14 2 13.5l2.6-3.4L2 7.5 3.5 6l3.2.3L9.5 3.5z" fill="currentColor"/></svg>',
    x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    fold: '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
// A row: the link, then its pin and hide buttons (outside the link, so they're real buttons).
function acts(x, canHide) {
    known.set(x.url, { url: x.url, title: x.title || x.url, d: x.d || host(x.url), fav: x.fav });
    const t = esc(x.title || x.d || x.url), on = pins.some((p) => p.url === x.url);
    return `<span class="acts"><button class="ic" data-pin="${esc(x.url)}" aria-pressed="${on}" aria-label="${on ? 'Unpin' : 'Pin'} ${t}" title="${on ? 'Unpin' : 'Pin to the top of new tabs'}">${ICON.pin}</button>${canHide ? `<button class="ic" data-hide="${esc(x.url)}" aria-label="Hide ${t} from new tabs" title="Hide from new tabs">${ICON.x}</button>` : ''}</span>`;
}
const row = (x, canHide = true) => `<div class="rw"><a class="row" href="${esc(x.url)}" data-tab="${x.tabId ?? ''}">${fav(x)}<span>${esc(x.title || x.url)}<small>${esc(x.d)} · ${tag(x)}</small></span></a>${acts(x, canHide)}</div>`;
const link = (x) => `<div class="rw"><a class="row new" href="${esc(x.url)}">${fav(x)}<span>${esc(x.title || x.url)}<small>${esc(x.d)}${x.snippet ? ' · ' + esc(x.snippet.slice(0, 140)) : ''}</small></span></a>${acts(x, true)}</div>`;
const trailLine = (t) => `<p class="trail">${[...t].reverse().map((v) => `<a href="${esc(v.url)}" title="${esc(v.title)}">${esc((v.title || v.d).slice(0, 48))}</a>`).join('<span>→</span>')}</p>`;
const shown = (a) => a.filter((x) => !hidden.has(x.url));
const skeleton = (msg) => `<p class="sub" role="status">${esc(msg)}</p>${'<div class="row skel" aria-hidden="true"><i></i><span><b></b><b></b></span></div>'.repeat(3)}`;
$('#desk').onclick = () => api.tabs.update({ url: api.runtime.getURL('desk.html') });
// Settings open right here, in a drawer that holds the desk's settings panel.
function openSettings() {
    let d = document.getElementById('setdrawer');
    if (!d) {
        d = document.createElement('div');
        d.id = 'setdrawer';
        d.innerHTML = '<div class="setscrim"></div><iframe title="Settings" src="desk.html?settings=1&only=1"></iframe>';
        document.body.appendChild(d);
        d.querySelector('.setscrim').onclick = closeSettings;
    }
    d.hidden = false;
    requestAnimationFrame(() => d.classList.add('on'));
    d.querySelector('iframe').addEventListener('load', () => d.querySelector('iframe').focus(), { once: true });
    $('#settings').setAttribute('aria-expanded', 'true');
}
function closeSettings() {
    const d = document.getElementById('setdrawer');
    if (!d || d.hidden)
        return;
    d.remove();
    $('#settings').setAttribute('aria-expanded', 'false');
    $('#settings').focus();
}
$('#settings').onclick = openSettings;
addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.type === 'ed-settings-close')
    closeSettings(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape')
    closeSettings(); });
// A change made in settings (here or in another tab) redraws this page.
let setT = 0;
api.storage.onChanged?.addListener((ch) => { if (ch.settings) {
    clearTimeout(setT);
    setT = setTimeout(() => show(), 250);
} });
// ---------- data ----------
async function loadMat() {
    const { mat: ids = [], matStack = null, desk = {}, focus = null } = await api.storage.local.get(['mat', 'matStack', 'desk', 'focus']);
    const name = (matStack && desk.stacks?.[matStack]?.name) || focus?.text || '';
    const me = await api.tabs.getCurrent().catch(() => null);
    const tabs = (await Promise.all(ids.slice(0, 12).map((id) => api.tabs.get(id).catch(() => null)))).filter((t) => !!t && !!t.url && t.id !== me?.id);
    return { name, items: tabs.map((t) => ({ url: t.url, title: t.title || '', tabId: t.id, fav: t.favIconUrl, d: host(t.url), kind: t.discarded ? 'asleep' : 'open' })) };
}
async function loadLists() {
    const { ntPins = [], ntHide = [] } = await api.storage.local.get(['ntPins', 'ntHide']);
    pins = ntPins;
    hidden = new Set(ntHide);
}
const savePins = () => api.storage.local.set({ ntPins: pins });
const saveHidden = () => api.storage.local.set({ ntHide: [...hidden].slice(-MAX_HIDDEN) });
const save = () => saveSettings(api, cfg);
// Section order from settings, plus any section added since it was saved.
const order = () => { const o = cfg.ntOrder.filter((k) => MAIN.includes(k)); return [...new Set([...o, ...MAIN])]; };
// ---------- drawing ----------
function sec(k, body, title = esc(NAMES[k])) {
    const folded = cfg.ntFold.includes(k);
    return `<section class="sec" data-sec="${k}"><h2><button class="foldbtn" data-fold="${k}" aria-expanded="${!folded}">${ICON.fold}<span>${title}</span></button></h2>${folded ? '' : `<div class="secbody">${body}</div>`}</section>`;
}
// ---------- the focus bar: say what you're working on, right here ----------
// Set: your focus as the headline, with Change. Not set (or changing): a box to type it in.
// Submitting gathers the matching sheets into a stack on the desk (with AI, by meaning; without,
// by words). The same works from the address bar: d focus <what you're working on>.
let editFocus = false;
function focusBar() {
    const cur = mat.name;
    if (cur && !editFocus)
        return `<div class="fbar set"><p class="focus-title" role="heading" aria-level="2">${esc(cur)}</p><button class="btn sm" id="fchange" title="Set a new focus">Change</button></div>`;
    return `<form class="fbar" id="fform" role="search" aria-label="Set your focus"><input id="fin" class="fin" type="text" maxlength="200" placeholder="What are you working on?" value="${esc(editFocus ? cur : '')}" aria-label="What are you working on?" autocomplete="off" spellcheck="false"><button class="btn go" type="submit">Set focus</button>${editFocus ? '<button class="btn" type="button" id="fcancel">Cancel</button>' : ''}</form>
    <p class="fhint">Gathers the tabs that go with it into one stack on your mat.${api.omnibox ? '<br>Shortcut from any page: in the address bar, type <kbd>d focus</kbd> and your words, like <kbd>d focus Lisbon trip</kbd>.' : ''}</p>`;
}
function bindFocus() {
    const form = document.getElementById('fform'), ch = document.getElementById('fchange');
    if (ch)
        ch.onclick = () => { editFocus = true; draw(); $('#fin').focus(); $('#fin').select(); };
    if (!form)
        return;
    const i = $('#fin');
    const cancel = () => { editFocus = false; draw(); document.getElementById('fchange')?.focus(); };
    if (document.getElementById('fcancel'))
        $('#fcancel').onclick = cancel;
    i.onkeydown = (e) => { if (e.key === 'Escape' && editFocus) {
        e.stopPropagation();
        cancel();
    } };
    form.onsubmit = async (e) => {
        e.preventDefault();
        const v = i.value.trim().slice(0, 200);
        if (!v) {
            i.focus();
            return;
        }
        // The desk shows what it found for you to check, then makes the stack.
        await api.runtime.sendMessage({ type: 'open-desk', focus: v }).catch(() => { });
        const me = await api.tabs.getCurrent().catch(() => null);
        if (me?.id != null)
            api.tabs.remove(me.id).catch(() => { });
    };
}
// ---------- paper look: the focus as a headline, mat sheets as small pictures ----------
const paper = () => cfg.ntBg === 'paper';
const SIDE = new Set(['pins', 'trail']); // paper puts these in the right-hand column
const bites = new Map(); // tabId -> object URL of its saved picture
const today = () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
function paperMat() {
    const folded = cfg.ntFold.includes('mat'), n = mat.items.length, last = plain?.trail?.[0];
    const lede = [n ? `${n} ${n === 1 ? 'sheet' : 'sheets'} on your focus mat.` : 'Your focus mat is empty. Put sheets on it from the desk.',
        last ? `You were last on <b>${esc(last.title || last.d)}</b>, ${ago(last.at)}.` : ''].join(' ');
    const cards = mat.items.map((x) => {
        known.set(x.url, { url: x.url, title: x.title, d: x.d, fav: x.fav });
        return `<div class="msheet"><a class="row mlink" href="${esc(x.url)}" data-tab="${x.tabId ?? ''}"><span class="mpg">${x.tabId != null ? `<img alt="" data-bite="${x.tabId}" ${bites.has(x.tabId) ? `src="${esc(bites.get(x.tabId))}"` : 'hidden'}>` : ''}<span class="mph">${esc(x.d)}</span></span><span class="mt">${esc(x.title || x.url)}<small>${esc(x.d)}${x.kind === 'asleep' ? ' · asleep' : ''}</small></span></a>${acts(x, false)}</div>`;
    }).join('');
    return `<section class="sec hero" data-sec="mat"><p class="date">${esc(today())}</p>${focusBar()}<p class="lede">${lede}</p>
    ${n ? `<h2><button class="foldbtn" data-fold="mat" aria-expanded="${!folded}">${ICON.fold}<span>On your mat</span></button></h2>${folded ? '' : `<div class="secbody"><div class="msheets">${cards}</div></div>`}` : ''}</section>`;
}
// A small picture of the trail: the last pages in order along a gentle line, bigger = read longer.
function trailSketch(t) {
    const pts = [...t].reverse().slice(-10), n = pts.length, max = Math.max(60000, ...pts.map((p) => p.dwell || 0));
    const xy = pts.map((p, i) => [20 + (n > 1 ? (i / (n - 1)) * 260 : 130), 70 + Math.sin(i * 1.35 + 0.6) * 38]);
    const line = n > 1 ? `<path d="M${xy[0][0]},${xy[0][1]} ${xy.slice(1).map(([x, y]) => `L${x},${y}`).join(' ')}" fill="none" stroke="var(--line3)" stroke-width="1.5" stroke-linejoin="round"/>` : '';
    const dots = pts.map((p, i) => `<a href="${esc(p.url)}"><title>${esc(p.title || p.d)}</title><circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="${4 + 8 * Math.sqrt((p.dwell || 0) / max)}" fill="var(--felt)" fill-opacity="${0.35 + 0.65 * ((i + 1) / n)}"/></a>`).join('');
    return `<svg class="sketch" viewBox="0 0 300 140" role="img" aria-label="Your last ${n} pages, oldest on the left">${line}${dots}</svg>`;
}
function paperTrail() {
    if (!cfg.trail)
        return sec('trail', '<p class="sub">Turn on "Keep a trail of the pages I read" in the desk\'s settings to see your trail here.</p>');
    if (!plain || plain.empty)
        return sec('trail', '<p class="sub">Your trail starts here. Pages you read for 20 seconds or more show up as you go.</p>');
    return `<section class="sec card" data-sec="trail"><h2><button class="foldbtn" data-fold="trail" aria-expanded="${!cfg.ntFold.includes('trail')}">${ICON.fold}<span>${NAMES.trail}</span></button></h2>${cfg.ntFold.includes('trail') ? '' : `<div class="secbody"><p class="sub">Your last ${Math.min(10, plain.trail.length)} pages, oldest on the left.</p>${trailSketch(plain.trail)}<a class="maplink" href="map.html">Open the trail map</a></div>`}</section>`;
}
async function loadBites() {
    for (const img of out.querySelectorAll('img[data-bite]')) {
        const id = +img.dataset.bite;
        if (!bites.has(id)) {
            const b = await getBite(id).catch(() => null);
            if (!b?.blob)
                continue;
            bites.set(id, URL.createObjectURL(b.blob));
        }
        img.src = bites.get(id);
        img.hidden = false;
    }
}
function build(k) {
    if (k === 'mat' && paper())
        return paperMat();
    if (k === 'trail' && paper())
        return paperTrail();
    if (k === 'mat') {
        const rows = mat.items.map((x) => row(x, false)).join('');
        return sec('mat', rows ? `<div class="matrows">${rows}</div>` : '<p class="sub">Your focus mat is empty. Put sheets on it from the desk.</p>', mat.name ? `Your focus: <b>${esc(mat.name)}</b>` : esc(NAMES.mat));
    }
    if (k === 'pins') {
        if (!pins.length)
            return '';
        return sec('pins', `<div class="pins" role="list">${pins.map((p, i) => `<div class="tile" role="listitem" draggable="true" data-i="${i}"><a class="pinl" href="${esc(p.url)}" title="${esc(p.title)}">${fav(p)}<span>${esc(p.title || p.d)}<small>${esc(p.d)}</small></span></a><button class="ic" data-unpin="${esc(p.url)}" aria-label="Unpin ${esc(p.title || p.d)}" title="Unpin">${ICON.x}</button></div>`).join('')}</div>`);
    }
    if (k === 'new') {
        if (!cfg.aiOn)
            return '';
        if (loading)
            return sec('new', skeleton(loading));
        if (!map)
            return failed ? sec('new', '<div class="sub err" id="aierr"></div>') : '';
        const body = !map.hasMat
            ? '<p class="sub">Put a few sheets on your focus mat (or give a stack the mat) and new pages for it will show up here.</p>'
            : !map.search
                ? '<p class="sub">Turn on "Find new pages on the web for my focus" in the desk\'s settings (AI section) to see pages you haven\'t found yet.</p>'
                : shown(map.links).length ? shown(map.links).map(link).join('') : '<p class="sub">Nothing new turned up this time. It looks again when your mat changes.</p>';
        return sec('new', body);
    }
    if (k === 'trail') {
        if (!cfg.trail)
            return sec('trail', '<p class="sub">Turn on "Keep a trail of the pages I read" in the desk\'s settings to see your trail and the pages worth picking back up here.</p>');
        if (!plain || plain.empty)
            return sec('trail', '<p class="sub">Your trail starts here. Pages you read for 20 seconds or more show up as you go.</p>');
        return sec('trail', trailLine(plain.trail) + '<a class="maplink" href="map.html">See your trail as a map</a>');
    }
    if (k === 'cont') {
        const c = shown(plain?.cont || []);
        return c.length ? sec('cont', `<p class="sub">The pages you spent the most time on lately.</p>${c.map((x) => row(x)).join('')}`) : '';
    }
    return '';
}
function side() {
    if (!cfg.aiOn || cfg.ntOff.includes('off') || !map?.bubbles.length)
        return '';
    const folded = cfg.ntFold.includes('off');
    return `<aside class="off sec" data-sec="off"><h2><button class="foldbtn" data-fold="off" aria-expanded="${!folded}">${ICON.fold}<span>${NAMES.off}</span></button></h2>${folded ? '' : `<div class="secbody"><p class="sub">Other paths you took lately. Not what you're on now, but here if you want them later.</p>
    ${map.bubbles.map((b) => `<div class="bubble"><h3>${esc(b.name)}</h3>${trailLine(b.trail)}${shown(b.links).map(link).join('')}</div>`).join('')}</div>`}</aside>`;
}
// ---------- Spotlight layout: one find box, your focus and mat, nothing else ----------
const spot = () => cfg.ntLayout === 'spot';
let sq = '', sTabs = [], sVisits = [];
function spotlight() {
    const dot = (x) => `<span class="sdot" style="background:hsl(${[...(x.d || 'x')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % 360} 45% 62%)"></span>`;
    const matRows = mat.items.map((x) => { known.set(x.url, { url: x.url, title: x.title, d: x.d, fav: x.fav }); return `<a class="row srow" href="${esc(x.url)}" data-tab="${x.tabId ?? ''}">${dot(x)}<span class="st">${esc(x.title || x.url)}</span><small>${esc(x.d)}${x.kind === 'asleep' ? ' · asleep' : ''}</small></a>`; }).join('');
    const cont = shown(plain?.cont || [])[0];
    const chips = [...pins.slice(0, 5).map((p) => `<a class="chip" href="${esc(p.url)}">${fav(p)}${esc(p.title || p.d)}</a>`),
        cont ? `<a class="chip" href="${esc(cont.url)}" ${cont.tabId != null ? `data-tab="${cont.tabId}"` : ''}>Pick up: ${esc((cont.title || cont.d).slice(0, 40))}</a>` : '',
        cfg.trail ? '<a class="chip" href="map.html">Trail map</a>' : ''].join('');
    return `<div class="spot"><p class="slabel">${mat.name ? 'Your focus' : esc(today())}</p>${focusBar()}
    <label class="sbox"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="sq" type="search" value="${esc(sq)}" placeholder="Find a tab or a page you read" aria-label="Find a tab or a page you read" aria-controls="sres" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>
    <div id="sres" class="slist" aria-live="polite"></div>
    <div id="smat" class="slist">${matRows ? `<p class="slabel">On your mat</p>${matRows}` : '<p class="sub">Your focus mat is empty. Put sheets on it from the desk.</p>'}</div></div>
    ${chips ? `<nav class="chips" aria-label="Shortcuts">${chips}</nav>` : ''}`;
}
async function spotFind() {
    const q = sq.trim().toLowerCase(), res = $('#sres'), m = $('#smat');
    if (!q) {
        res.innerHTML = '';
        m.hidden = false;
        return;
    }
    m.hidden = true;
    if (!sTabs.length) {
        const me = await api.tabs.getCurrent().catch(() => null);
        sTabs = (await api.tabs.query({}).catch(() => [])).filter((t) => t.id !== me?.id && /^https?:/.test(t.url || ''));
    }
    if (!sVisits.length && cfg.trail)
        sVisits = await recentVisits().catch(() => []);
    const has = (s) => s.toLowerCase().includes(q);
    const tabs = sTabs.filter((t) => has(`${t.title} ${t.url}`)).slice(0, 6).map((t) => ({ url: t.url, title: t.title || '', tabId: t.id, fav: t.favIconUrl, d: host(t.url), kind: t.discarded ? 'asleep' : 'open' }));
    const seen = new Set(tabs.map((x) => x.url));
    const read = sVisits.filter((v) => !seen.has(v.url) && has(`${v.title} ${v.url}`) && seen.add(v.url)).slice(0, 8 - tabs.length).map((v) => ({ url: v.url, title: v.title, d: v.d, kind: 'read', at: v.at, dwell: v.dwell }));
    const all = [...tabs, ...read];
    res.innerHTML = all.length ? all.map((x) => `<a class="row srow" href="${esc(x.url)}" data-tab="${x.tabId ?? ''}">${fav(x)}<span class="st">${esc(x.title || x.url)}</span><small>${esc(tag(x))}</small></a>`).join('')
        : `<p class="sub">Nothing on your desk or trail matches "${esc(sq.trim())}". To search the web, use the address bar.</p>`;
}
function bindSpot() {
    const i = document.getElementById('sq');
    if (!i)
        return;
    i.oninput = () => { sq = i.value; spotFind(); };
    i.onkeydown = (e) => {
        const first = $('#sres').querySelector('a.row');
        if (e.key === 'Enter' && first) {
            e.preventDefault();
            first.click();
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            (first || $('#smat').querySelector('a.row'))?.focus();
        }
        if (e.key === 'Escape' && i.value) {
            i.value = sq = '';
            spotFind();
        }
    };
    if (sq)
        spotFind();
}
out.addEventListener('keydown', (e) => {
    const a = e.target.closest('.slist a.row');
    if (!a || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp'))
        return;
    e.preventDefault();
    const list = [...out.querySelectorAll('.slist:not([hidden]) a.row')], k = list.indexOf(a) + (e.key === 'ArrowDown' ? 1 : -1);
    (k < 0 ? $('#sq') : list[k])?.focus();
});
addEventListener('keydown', (e) => { if (e.key === '/' && spot() && !e.target.matches('input,select,textarea')) {
    e.preventDefault();
    $('#sq').focus();
} });
function draw() {
    known.clear();
    document.body.classList.toggle('spotlight', spot());
    if (spot()) {
        const had = document.activeElement?.id === 'sq';
        out.innerHTML = spotlight();
        bindSpot();
        bindFocus();
        if (had || !document.activeElement || document.activeElement === document.body)
            $('#sq').focus({ preventScroll: true });
        return;
    }
    const keepFocus = document.activeElement?.closest('[data-fold],[data-i]') ? document.activeElement : null;
    const sel = keepFocus?.dataset.fold ? `[data-fold="${keepFocus.dataset.fold}"]` : keepFocus?.closest('[data-i]') ? `[data-i="${keepFocus.closest('[data-i]').dataset.i}"] .pinl` : '';
    const on = order().filter((k) => !cfg.ntOff.includes(k)), none = '<p class="sub">Every section is turned off. Press Arrange to bring some back.</p>';
    if (paper()) { // two columns: the focus and your reading on the left, pinned pages and the trail on the right
        const left = on.filter((k) => !SIDE.has(k)).map(build).join(''), right = on.filter((k) => SIDE.has(k)).map(build).join('') + side();
        out.innerHTML = `<div class="cols paper-cols"><div class="maincol">${left || (right ? '' : none)}</div>${right ? `<div class="sidecol">${right}</div>` : ''}</div>`;
    }
    else
        out.innerHTML = `${focusBar()}<div class="cols"><div class="maincol">${on.map(build).join('') || none}</div>${side()}</div>`;
    loadBites();
    bindFocus();
    if (sel)
        out.querySelector(sel)?.focus();
    const el = document.getElementById('aierr');
    if (el && failed)
        showError(el, failed, [
            { label: 'Try again', run: () => { failed = null; show(); } },
            { label: 'Open settings', run: openSettings },
        ]);
}
async function show() {
    cfg = await getSettings(api);
    applyBg();
    await loadLists();
    mat = await loadMat().catch(() => ({ name: '', items: [] }));
    plain = cfg.trail || cfg.aiOn ? await recentMap().catch(() => null) : null;
    failed = null;
    map = null;
    if (cfg.aiOn) {
        // The background keeps this ready; if it hasn't yet, build it now (searching takes a few seconds).
        map = await cachedMap().catch(() => null);
        if (map)
            api.runtime.sendMessage({ type: 'map-refresh' }).catch(() => { });
        else {
            loading = cfg.aiSearch ? 'Looking for new pages for your focus…' : 'Mapping your trail…';
            draw();
            try {
                map = await cacheMap();
            }
            catch (e) {
                failed = e;
            }
            loading = '';
        }
    }
    draw();
}
// ---------- clicks: go to a tab, fold, pin, hide ----------
out.addEventListener('click', async (e) => {
    const t = e.target;
    const fold = t.closest('[data-fold]');
    if (fold) {
        const k = fold.dataset.fold;
        cfg.ntFold = cfg.ntFold.includes(k) ? cfg.ntFold.filter((x) => x !== k) : [...cfg.ntFold, k];
        save();
        draw();
        return;
    }
    const pin = t.closest('[data-pin]');
    if (pin) {
        const u = pin.dataset.pin, i = pins.findIndex((p) => p.url === u);
        if (i >= 0) {
            pins.splice(i, 1);
            toast('Unpinned.');
        }
        else if (pins.length >= MAX_PINS) {
            toast(`You can pin up to ${MAX_PINS} pages. Unpin one first.`);
            return;
        }
        else {
            pins.push(known.get(u) || { url: u, title: u, d: host(u) });
            toast('Pinned to the top of new tabs.');
        }
        savePins();
        draw();
        return;
    }
    const unpin = t.closest('[data-unpin]');
    if (unpin) {
        const i = pins.findIndex((p) => p.url === unpin.dataset.unpin), was = pins[i];
        if (i < 0)
            return;
        pins.splice(i, 1);
        savePins();
        draw();
        toast(`Unpinned ${was.title || was.d}.`, () => { pins.splice(i, 0, was); savePins(); draw(); });
        return;
    }
    const hide = t.closest('[data-hide]');
    if (hide) {
        const u = hide.dataset.hide;
        hidden.add(u);
        saveHidden();
        draw();
        toast('Hidden from new tabs.', () => { hidden.delete(u); saveHidden(); draw(); });
        return;
    }
    // Clicking an open or sleeping tab switches to it and closes this new tab.
    const a = t.closest('a.row');
    if (!a || !a.dataset.tab || e.button || e.metaKey || e.ctrlKey)
        return;
    e.preventDefault();
    const me = await api.tabs.getCurrent();
    const tab = await api.tabs.update(+a.dataset.tab, { active: true }).catch(() => null);
    if (!tab) {
        location.href = a.href;
        return;
    }
    if (tab.windowId != null)
        api.windows.update(tab.windowId, { focused: true });
    if (me?.id != null)
        api.tabs.remove(me.id);
});
// ---------- pinned pages: drag to reorder, or Alt + arrow keys ----------
const movePin = (from, to) => { if (to < 0 || to >= pins.length || from === to)
    return; const [p] = pins.splice(from, 1); pins.splice(to, 0, p); savePins(); draw(); };
let dragI = -1;
out.addEventListener('dragstart', (e) => { const tl = e.target.closest('.tile'); if (!tl)
    return; dragI = +tl.dataset.i; tl.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/uri-list', pins[dragI].url); });
out.addEventListener('dragover', (e) => { const tl = e.target.closest('.tile'); if (dragI < 0 || !tl)
    return; e.preventDefault(); out.querySelectorAll('.tile.over').forEach((x) => x.classList.remove('over')); tl.classList.add('over'); });
out.addEventListener('drop', (e) => { const tl = e.target.closest('.tile'); if (dragI < 0 || !tl)
    return; e.preventDefault(); const from = dragI; dragI = -1; movePin(from, +tl.dataset.i); });
out.addEventListener('dragend', () => { dragI = -1; out.querySelectorAll('.tile.over,.tile.dragging').forEach((x) => x.classList.remove('over', 'dragging')); });
out.addEventListener('keydown', (e) => {
    const tl = e.target.closest('.tile');
    if (!tl || !e.altKey)
        return;
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!d)
        return;
    e.preventDefault();
    const i = +tl.dataset.i;
    movePin(i, i + d);
    out.querySelector(`[data-i="${Math.max(0, Math.min(pins.length - 1, i + d))}"] .pinl`)?.focus();
});
// ---------- toast with undo ----------
let toastT = 0;
function toast(msg, undo) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button class="btn sm" id="undo">Undo</button>' : ''}`;
    el.hidden = false;
    if (undo)
        $('#undo').onclick = () => { undo(); el.hidden = true; };
    clearTimeout(toastT);
    toastT = setTimeout(() => (el.hidden = true), undo ? 6000 : 2500);
}
// ---------- Arrange panel ----------
const arr = $('#arrange'), arrBtn = $('#arrbtn');
function renderArrange() {
    const list = [...order(), 'off'].map((k, i, a) => {
        const main = k !== 'off', on = !cfg.ntOff.includes(k);
        const note = k === 'off' ? 'Sits to the side. Needs AI.' : AI_ONLY.has(k) ? 'Needs AI.' : k === 'pins' ? 'Shows once you pin a page.' : '';
        return `<li data-k="${k}" ${main ? 'draggable="true"' : ''}>${main ? '<span class="grip" aria-hidden="true">⋮⋮</span>' : '<span class="grip"></span>'}
      <label><input type="checkbox" data-show="${k}" ${on ? 'checked' : ''}><span>${NAMES[k]}${note ? `<small>${note}</small>` : ''}</span></label>
      ${main ? `<button class="ic" data-move="${k}" data-d="-1" aria-label="Move ${NAMES[k]} up" title="Move up" ${i === 0 ? 'disabled' : ''}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button class="ic" data-move="${k}" data-d="1" aria-label="Move ${NAMES[k]} down" title="Move down" ${i >= a.length - 2 ? 'disabled' : ''}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ''}</li>`;
    }).join('');
    const rad = (v, label, sub) => `<label class="opt"><input type="radio" name="ntBg" value="${v}" ${cfg.ntBg === v ? 'checked' : ''}><span>${label}<small>${sub}</small></span></label>`;
    const lay = (v, label, sub) => `<label class="opt"><input type="radio" name="ntLayout" value="${v}" ${cfg.ntLayout === v ? 'checked' : ''}><span>${label}<small>${sub}</small></span></label>`;
    arr.innerHTML = `<div class="arrhead"><h2 id="arrtitle">Arrange this page</h2><button class="btn" id="arrdone">Done</button></div>
    <h3>Sections</h3>
    <ol class="seclist">${list}</ol>
    <p class="sub">Pin a page with the pin next to it. Drag pinned pages to reorder them, or use Alt + arrow keys.</p>
    ${hidden.size ? `<button class="btn" id="unhide">Show ${hidden.size} hidden ${hidden.size === 1 ? 'page' : 'pages'} again</button>` : ''}
    <h3>Layout</h3>
    ${lay('page', 'Full page', 'Your focus, mat, pins and trail.')}
    ${lay('spot', 'Spotlight', 'One find box and your focus mat. Everything else stays out of the way.')}
    <h3>Background</h3>
    ${rad('paper', 'Paper', 'Light and quiet, like the Einstein\'s Desk website.')}
    ${rad('plain', 'Desk colors', 'The same colors as your desk. Change them in the desk\'s settings.')}
    ${rad('photo', 'A photo from Unsplash', 'Loads a photo through cloudstructured.com from Unsplash. They see your IP address and the topic you pick, nothing about your tabs.')}
    ${cfg.ntBg === 'photo' ? `<div class="photoopts">
      <label class="field"><span>Topic</span><select id="nttopic">${Object.entries(TOPICS).map(([k, v]) => `<option value="${k}" ${cfg.ntTopic === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="field"><span>New photo</span><select id="ntevery">${[['tab', 'On every new tab'], ['hour', 'Every hour'], ['day', 'Every day']].map(([k, v]) => `<option value="${k}" ${cfg.ntEvery === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <button class="btn" id="nextphoto">Show the next photo</button></div>` : ''}`;
    $('#arrdone').onclick = () => openArrange(false);
    if ($('#unhide'))
        $('#unhide').onclick = () => { const n = hidden.size; hidden.clear(); saveHidden(); draw(); renderArrange(); toast(`Showing ${n} hidden ${n === 1 ? 'page' : 'pages'} again.`); };
    if ($('#nextphoto'))
        $('#nextphoto').onclick = () => applyBg(true);
}
function openArrange(open) {
    arr.hidden = !open;
    arrBtn.setAttribute('aria-expanded', String(open));
    if (open) {
        renderArrange();
        $('#arrdone').focus();
    }
    else
        arrBtn.focus();
}
arrBtn.onclick = () => openArrange(!!arr.hidden);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !arr.hidden)
    openArrange(false); });
document.addEventListener('pointerdown', (e) => { if (!arr.hidden && !arr.contains(e.target) && !arrBtn.contains(e.target))
    openArrange(false); });
const moveSec = (k, d) => {
    const o = order(), i = o.indexOf(k), j = i + d;
    if (i < 0 || j < 0 || j >= o.length)
        return;
    [o[i], o[j]] = [o[j], o[i]];
    cfg.ntOrder = o;
    save();
    draw();
    renderArrange();
    arr.querySelector(`[data-move="${k}"][data-d="${d}"]:not([disabled])`)?.focus() ?? arr.querySelector(`[data-move="${k}"]:not([disabled])`)?.focus();
};
arr.addEventListener('click', (e) => { const b = e.target.closest('[data-move]'); if (b)
    moveSec(b.dataset.move, +b.dataset.d); });
arr.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.show) {
        const k = t.dataset.show;
        cfg.ntOff = t.checked ? cfg.ntOff.filter((x) => x !== k) : [...cfg.ntOff, k];
        save();
        draw();
        return;
    }
    if (t.name === 'ntLayout') {
        cfg.ntLayout = t.value;
        await save();
        draw();
        renderArrange();
        return;
    }
    if (t.name === 'ntBg') {
        cfg.ntBg = t.value;
        await save();
        if (t.value !== 'photo')
            forgetPhotos();
        applyBg();
        draw();
        renderArrange();
        return;
    }
    if (t.id === 'nttopic') {
        cfg.ntTopic = t.value;
        await save();
        applyBg(true);
        return;
    }
    if (t.id === 'ntevery') {
        cfg.ntEvery = t.value;
        save();
    }
});
// Drag a section in the list to reorder.
let dragK = '';
arr.addEventListener('dragstart', (e) => { const li = e.target.closest('li[draggable]'); if (!li)
    return; dragK = li.dataset.k; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragK); });
arr.addEventListener('dragover', (e) => { if (dragK && e.target.closest('li[draggable]'))
    e.preventDefault(); });
arr.addEventListener('drop', (e) => {
    const li = e.target.closest('li[draggable]');
    if (!dragK || !li)
        return;
    e.preventDefault();
    // Dropped on a lower section: land after it. On a higher one: land before it.
    const all = order(), down = all.indexOf(dragK) < all.indexOf(li.dataset.k);
    const o = all.filter((k) => k !== dragK);
    o.splice(o.indexOf(li.dataset.k) + (down ? 1 : 0), 0, dragK);
    dragK = '';
    cfg.ntOrder = o;
    save();
    draw();
    renderArrange();
});
arr.addEventListener('dragend', () => (dragK = ''));
// ---------- background ----------
let shownPhoto = '';
async function applyBg(next = false) {
    const root = document.documentElement.style;
    root.setProperty('--desk', cfg.deskC1);
    root.setProperty('--desk2', cfg.deskC2);
    document.body.classList.toggle('paper', cfg.ntBg === 'paper');
    const bg = $('#bg'), cr = $('#credit');
    if (cfg.ntBg !== 'photo') {
        document.body.classList.remove('photo');
        bg.style.backgroundImage = '';
        bg.classList.remove('on');
        cr.hidden = true;
        shownPhoto = '';
        return;
    }
    document.body.classList.add('photo');
    try {
        const { cur, upcoming } = await currentPhoto(cfg, next);
        if (cur.id !== shownPhoto)
            await paint(cur);
        if (upcoming)
            new Image().src = sized(upcoming); // the next one is ready when you need it
    }
    catch (e) {
        cr.hidden = false;
        cr.innerHTML = `<span>${esc(e.message || 'Couldn\'t load a photo.')}</span> <button class="lnk" id="phretry">Try again</button>`;
        $('#phretry').onclick = () => applyBg(true);
    }
}
function paint(p) {
    const bg = $('#bg'), cr = $('#credit');
    shownPhoto = p.id;
    bg.style.backgroundColor = p.color; // Unsplash's average color while the photo loads
    return new Promise((done) => {
        const img = new Image();
        img.onload = () => { bg.classList.remove('on'); bg.style.backgroundImage = `url("${img.src}")`; requestAnimationFrame(() => bg.classList.add('on')); done(); };
        img.onerror = () => done();
        img.src = sized(p);
        const c = credit(p);
        cr.hidden = false;
        cr.innerHTML = `Photo by <a href="${esc(c.profile)}">${esc(p.name)}</a> on <a href="${esc(c.unsplash)}">Unsplash</a> <button class="ic" id="phnext" aria-label="Show the next photo" title="Next photo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
        if (p.alt)
            bg.setAttribute('aria-label', p.alt);
        $('#phnext').onclick = () => applyBg(true);
    });
}
out.innerHTML = skeleton('Loading…');
show();
