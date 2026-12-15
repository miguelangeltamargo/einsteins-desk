// Einstein's Desk page: your real tabs as sheets. Ported from prototype/desk.html.
import { allBites, clearBites, allTexts, recentVisits, clearVisits } from './db.js';
import { DEFAULTS, getSettings, saveSettings, withDefaults } from './settings.js';
import { showError } from './errui.js';
import { testConnection, focusStack, AI_DATA, needsDataConsent, SEARCH_DATA, SIGNIN_DATA, hasDataConsent, hasSearchConsent, requestCode, verifyCode, signOutServer } from './ai.js';
import { api, esc, $ as q$ } from './env.js';
import { browserInfo, zenDrawsHidden, zenVersion, ZEN_CSS } from './zen.js';
import { localFocus, mergeObvious } from './focus.js';
const $ = q$, view = $('#view'), tools = $('#tools');
const isMac = /Mac/.test(navigator.platform), MOD = isMac ? '⌘' : 'Ctrl';
const IC = {
    pullout: '<svg viewBox="0 0 24 24"><rect x="3" y="9" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 13l9-9m-6 0h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    starOn: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/></svg>',
    stack: '<svg viewBox="0 0 24 24"><rect x="7" y="4" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 9v8a2 2 0 0 0 2 2h11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    snd: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    muted: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    peek: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>',
    zz: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>',
    mat: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 9v6M9 12h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    onmat: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2.5" fill="currentColor"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8" stroke="#141714" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
let S = [], stacks = {}, looseCols = null, mode = 'desk', deskH = 560, fanK = null, pendingRename = null, selfId = null;
// Desk zoom (see the zoom section).
const ZMIN = 0.3, ZMAX = 2;
let zoom = 1, zoomSaveT, zoomRenderT;
let drag = null, needSync = false, seed = 7, matIds = [], matStack = null, q = '';
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let ES = []; // pinned tabs (Zen Essentials + Pinned): never on the desk itself
let earlierOut = new Set(); // sheets you pulled out of the Earlier stack stay out
const folds = { look: false, ai: false, more: false, aikey: false }; // which settings sections are open
// Email sign-in to the model server, between "Email me a code" and typing the code.
const signin = { sent: false, msg: '', bad: false, busy: false };
let pinOpen = false, deskOff = 0, panShift = 0, centered = false; // pan mode: left room before the desk's 0 point
let essSites = []; // sites you marked as Essentials (the tabs API can't tell them from Pinned)
const isEss = (s) => essSites.includes(s.d);
const byId = (id) => (S.find((s) => s.id == id) ?? ES.find((s) => s.id == id));
const urls = new Map(); // tabId -> { at, url } object URLs for bite images
const host = (u = '') => { try {
    return new URL(u).hostname.replace(/^www\./, '') || u;
}
catch {
    return u || '';
} };
const colorFor = (h) => { let x = 0; for (const ch of h)
    x = (x * 31 + ch.charCodeAt(0)) >>> 0; return `hsl(${x % 360} 42% 36%)`; };
const canSleep = typeof api.tabs.discard === 'function';
const canHide = typeof api.tabs.hide === 'function'; // Firefox / Zen only
// Where tabs can't be hidden (Chrome), off-mat tabs go into a collapsed "Desk" tab group instead.
const canTuck = canHide || (typeof api.tabs.group === 'function' && !!api.tabGroups);
let cfg = { ...DEFAULTS };
const cfgAny = () => cfg; // for settings keyed by name
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
function applyLook() {
    document.body.classList.toggle('no-title', !cfg.showTitle);
    document.body.classList.toggle('no-help', !cfg.showHelp);
    document.body.classList.toggle('footer', cfg.showFooter);
    document.body.classList.toggle('pan', !!cfg.deskPan);
    document.body.classList.toggle('studio', !!cfg.studio);
    document.body.classList.toggle('paper', cfg.deskLook !== 'classic');
    if (!cfg.studio)
        closeInsp();
    document.body.classList.toggle('mat-left', cfg.matSide === 'left');
    document.body.classList.toggle('mat-bottom', cfg.matSide !== 'left');
    const r = document.documentElement.style;
    r.setProperty('--ds', String(ds()));
    r.setProperty('--desk', hex(cfg.deskC1, DEFAULTS.deskC1));
    r.setProperty('--desk2', hex(cfg.deskC2, DEFAULTS.deskC2));
    const m1 = hex(cfg.matC1, DEFAULTS.matC1), m2 = hex(cfg.matC2, DEFAULTS.matC2);
    r.setProperty('--mat1', m1);
    r.setProperty('--mat2', m2);
    // A light mat color (like paper on the green desk) needs dark text on the mat.
    document.body.classList.toggle('mat-light', (luma(m1) + luma(m2)) / 2 > 0.55);
}
// Relative brightness of a #rrggbb color, 0 (black) to 1 (white).
function luma(c) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// ---------- data ----------
async function sync(initial = false) {
    if (drag) {
        needSync = true;
        return;
    }
    const [tabs, bites, saved, cur, m] = await Promise.all([
        api.tabs.query({}), allBites().catch(() => []),
        initial ? api.storage.local.get('desk') : null,
        initial ? api.tabs.getCurrent() : null,
        api.storage.local.get(['mat', 'essSites', 'matStack', 'deskGroups']),
    ]);
    matIds = m?.mat || [];
    essSites = m?.essSites || [];
    matStack = m?.matStack || null;
    let savedPos = {};
    if (initial) {
        selfId = cur?.id ?? null;
        const d = saved?.desk || {};
        stacks = d.stacks || {};
        looseCols = d.looseCols ?? null;
        savedPos = d.pos || {};
        earlierOut = new Set(d.earlierOut || []);
    }
    const prev = new Map(S.map((s) => [s.id, s]));
    const bmap = new Map(bites.map((b) => [b.tabId, b]));
    for (const [id, u] of urls)
        if (!bmap.has(id)) {
            URL.revokeObjectURL(u.url);
            urls.delete(id);
        }
    const deskUrl = api.runtime.getURL('');
    const all = tabs.filter((t) => t.id != null && t.id !== selfId && !(t.url || '').startsWith(deskUrl)).map((t, i) => {
        const b = bmap.get(t.id);
        let img = null;
        if (b) {
            let u = urls.get(t.id);
            if (!u || u.at !== b.at) {
                if (u)
                    URL.revokeObjectURL(u.url);
                u = { at: b.at, url: URL.createObjectURL(b.blob) };
                urls.set(t.id, u);
            }
            img = u.url;
        }
        const p = prev.get(t.id), sp = savedPos[t.id], d = host(t.url);
        return {
            id: t.id, win: t.windowId, t: t.title || t.url || 'Untitled', d, url: t.url || '', fav: t.favIconUrl,
            at: t.lastAccessed || Date.now() - i * 1000, audio: !!t.audible, muted: !!t.mutedInfo?.muted,
            live: !t.discarded, active: !!t.active, img, c: colorFor(d), st: null, hidden: !!t.hidden, pinned: !!t.pinned, grouped: t.groupId != null && t.groupId !== -1 && !(m?.deskGroups || []).includes(t.groupId),
            x: (p?.x ?? sp?.x), y: (p?.y ?? sp?.y), r: p?.r ?? sp?.r ?? (rnd() - 0.5) * 6,
        };
    });
    ES = all.filter((s) => s.pinned);
    S = all.filter((s) => !s.pinned);
    const ids = new Set(S.map((s) => s.id));
    for (const k in stacks) {
        stacks[k].order = stacks[k].order.filter((id) => ids.has(id));
        stacks[k].order.forEach((id) => (byId(id).st = k));
    }
    fileEarlier();
    cleanStacks();
    placeNew();
    $('#count').textContent = `${S.length} sheets · ${S.filter((s) => s.live).length} loaded`;
    render();
    if (!$("#fan").hidden)
        renderFan();
    if (initial)
        save();
    alignNudge();
}
let syncT;
const syncSoon = () => { clearTimeout(syncT); syncT = setTimeout(() => sync(false), 200); };
let saveT;
const deskState = () => ({ stacks, looseCols, earlierOut: [...earlierOut], pos: Object.fromEntries(S.filter((s) => !s.st).map((s) => [s.id, { x: s.x, y: s.y, r: s.r }])) });
function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => api.storage.local.set({ desk: deskState() }), 250);
}
// Right away, for when the background must see the new stacks before the next step.
const saveNow = () => { clearTimeout(saveT); return api.storage.local.set({ desk: deskState() }); };
// ---------- layout ----------
const small = () => matchMedia('(max-width:700px)').matches;
const DS = { s: 0.44, m: 0.5, l: 0.56 };
const ds = () => DS[cfg.sheetSize] ?? 0.56;
function slots(n) {
    const sw = small() ? 128 : Math.round(320 * ds()), sh = small() ? 96 : Math.round(240 * ds()), cw = sw + (small() ? 20 : 40), ch = sh + (small() ? 50 : 66);
    const W = Math.max(view.clientWidth, 320), cols = Math.max(1, Math.floor((W - 24) / cw)), pad = Math.max(16, (W - cols * cw) / 2 + 8);
    deskH = Math.max(560, Math.ceil(n / cols) * ch + 40);
    return Array.from({ length: n }, (_, i) => [pad + (i % cols) * cw + (rnd() - 0.5) * 8, 24 + Math.floor(i / cols) * ch + (rnd() - 0.5) * 8]);
}
// Give new tabs and new stacks a free spot, without moving anything you placed. Stacks used to
// get the first slots outright and landed on top of loose sheets already sitting there.
function placeNew() {
    const missing = [...Object.values(stacks).filter((st) => st.x == null), ...S.filter((s) => !s.st && s.x == null)];
    if (!missing.length)
        return;
    const items = [...Object.values(stacks).filter((st) => st.x != null), ...S.filter((s) => !s.st && s.x != null)];
    const sl = slots(items.length + missing.length);
    let i = 0;
    for (const m of missing) {
        while (i < sl.length && items.some((it) => taken(it, sl[i])))
            i++;
        const p = sl[i++] || [20 + rnd() * 200, deskH - 180];
        m.x = p[0];
        m.y = p[1];
        items.push(m);
    }
}
// Is this spot (about) where a sheet or stack already is?
const taken = (it, [x, y]) => Math.abs((it.x ?? 0) - x) < 320 * ds() * 0.8 && Math.abs((it.y ?? 0) - y) < 240 * ds() * 0.8;
// The first free spot on the desk, for a stack made away from the desk (Focus).
function freeSpot(skip = []) {
    const items = [...Object.entries(stacks).filter(([k]) => !skip.includes(k)).map(([, st]) => st), ...S.filter((s) => !s.st && !skip.includes(s.id))];
    const sl = slots(items.length + 1);
    return sl.find((p) => !items.some((it) => taken(it, p))) || sl[sl.length - 1];
}
function layoutAll() {
    const items = [...Object.keys(stacks).map((pk) => ({ pk })), ...S.filter((s) => !s.st).sort((a, b) => b.at - a.at)];
    slots(items.length).forEach((p, i) => { const it = items[i]; if ('pk' in it) {
        stacks[it.pk].x = p[0];
        stacks[it.pk].y = p[1];
    }
    else {
        it.x = p[0];
        it.y = p[1];
        it.r = (rnd() - 0.5) * 6;
    } });
}
// Snapshot of stacks and sheet spots, so Spread out and Group by site can be undone.
function snap() {
    return { stacks: JSON.parse(JSON.stringify(stacks)), sheets: S.map((s) => [s.id, s.st, s.x, s.y, s.r]), mat: matStack };
}
function restore(sn) {
    stacks = sn.stacks;
    const m = new Map(sn.sheets.map((a) => [a[0], a]));
    S.forEach((s) => { const a = m.get(s.id); if (a)
        [, s.st, s.x, s.y, s.r] = a;
    else
        s.st = null; });
    for (const k in stacks)
        stacks[k].order = stacks[k].order.filter((id) => byId(id));
    cleanStacks();
    save();
    render();
    if (sn.mat && stacks[sn.mat] && matStack !== sn.mat)
        takeMat(sn.mat);
}
// Spread out unstacks everything. It can be undone, and the mat lets go if its stack is gone.
function spread() {
    const sn = snap(), n = Object.keys(stacks).length;
    stacks = {};
    S.forEach((s) => (s.st = null));
    layoutAll();
    save();
    if (matStack)
        saveNow().then(() => matSend({ type: 'mat-stack', key: null }));
    return n ? { sn, msg: `Spread out ${n} stack${n > 1 ? 's' : ''}.${sn.mat ? ' The focus mat let go of its stack.' : ''}` } : null;
}
// Group by site stacks only loose sheets. Stacks you made stay as they are.
function groupBySite() {
    const sn = snap();
    const by = {};
    S.filter((s) => !s.st).forEach((s) => (by[s.d] ??= []).push(s));
    let n = 0;
    Object.entries(by).filter(([, a]) => a.length > 1).forEach(([d, a]) => {
        let k = 'site:' + d;
        if (stacks[k]) {
            stacks[k].order.push(...a.sort((x, y) => y.at - x.at).map((s) => s.id));
        } // add to its own site stack
        else
            stacks[k] = { name: d, order: a.sort((x, y) => y.at - x.at).map((s) => s.id) };
        a.forEach((s) => (s.st = k));
        n++;
    });
    layoutAll();
    save();
    return n ? { sn, msg: `Grouped loose sheets into ${n} site stack${n > 1 ? 's' : ''}. Your own stacks stayed as they were.` } : null;
}
// "Earlier": loose sheets you haven't touched for a day go into one stack (if that setting is on).
function fileEarlier() {
    if (!cfg.earlier)
        return;
    const old = S.filter((s) => !s.st && !s.active && !matIds.includes(s.id) && !earlierOut.has(s.id) && Date.now() - s.at > 864e5);
    if (!old.length)
        return;
    const st = (stacks.earlier ??= { name: 'Earlier', order: [] });
    old.sort((a, b) => b.at - a.at).forEach((s) => { st.order.push(s.id); s.st = 'earlier'; });
    for (const id of [...earlierOut])
        if (!byId(id))
            earlierOut.delete(id);
}
function pullFromStack(s) { if (!s.st)
    return; if (s.st === 'earlier')
    earlierOut.add(s.id); const st = stacks[s.st]; st.order = st.order.filter((id) => id !== s.id); s.st = null; }
// Takes a stack's top sheet off and sets it down next to the stack (button, O key, or Move to stack).
function pullTop(k) {
    const st = stacks[k], s = st && byId(st.order[0]);
    if (!s)
        return;
    const before = snap();
    pullFromStack(s);
    s.x = (st.x ?? 0) + 210 + rnd() * 40;
    s.y = (st.y ?? 0) + 30 + rnd() * 40;
    s.r = (rnd() - 0.5) * 6;
    cleanStacks();
    save();
    render();
    refocus({ id: String(s.id) });
    toast(`Took "${s.t.slice(0, 40)}" off "${st.name}".`, () => restore(before));
}
function cleanStacks() {
    for (const k in stacks) {
        const st = stacks[k];
        if (st.order.length === 1) {
            const s = byId(st.order[0]);
            s.st = null;
            s.x = st.x ?? 0;
            s.y = st.y ?? 0;
            s.r = (rnd() - 0.5) * 6;
        }
        if (st.order.length < 2)
            delete stacks[k];
    }
}
function rename(k, v) { v = v.trim(); if (v && stacks[k]) {
    stacks[k].name = v.slice(0, 40);
    save();
} }
// ---------- sheets ----------
const ago = (s) => { const m = Math.round((Date.now() - s.at) / 60000); return m < 1 ? 'just now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
const isFresh = (s) => Date.now() - s.at < 10 * 60000;
const fav = (s) => (s.fav && /^(https?:|data:)/.test(s.fav) ? `<img class="fav" src="${esc(s.fav)}" alt="">` : '<i></i>');
const face = (s) => s.img
    ? `<img class="shot" src="${s.img}" alt="" decoding="async" draggable="false">`
    : `<div class="bar" style="background:${s.c}">${fav(s)}${esc(s.d)}</div><div class="in"><p class="h">${esc(s.t)}</p><p class="nopic">${s.live ? 'Visit this tab once to save its top.' : 'Asleep. Its picture appears after you visit it.'}</p></div>`;
const essBtn = (s) => `<button class="act es ${isEss(s) ? 'on' : ''}" data-act="ess" data-id="${s.id}" aria-label="${isEss(s) ? 'Unmark' : 'Mark'} ${esc(s.t)} as Essential" data-tip="${isEss(s) ? 'Unmark as Essential' : 'Mark as Essential'}">${isEss(s) ? IC.starOn : IC.star}</button>`;
const onMat = (s) => matIds.includes(s.id);
const hit = (s) => !q || `${s.t} ${s.d} ${s.url}`.toLowerCase().includes(q);
const matBtn = (s) => s.pinned || s.grouped ? (s.pinned ? essBtn(s) : '') : `<button class="act mt ${onMat(s) ? 'on' : ''}" data-act="mat" data-id="${s.id}" aria-label="${onMat(s) ? 'Take off' : 'Put on'} the focus mat" data-tip="${onMat(s) ? 'Take off the focus mat' : 'Put on the focus mat'} (M)">${onMat(s) ? IC.onmat : IC.mat}</button>`;
const stackBtn = (s) => s.pinned || s.grouped ? '' : `<button class="act sk" data-act="stackto" data-id="${s.id}" aria-label="Move ${esc(s.t)} to a stack" aria-haspopup="menu" data-tip="Move to stack (S)">${IC.stack}</button>`;
const acts = (s) => `<div class="acts">${matBtn(s)}${stackBtn(s)}<button class="act pk" data-act="peek" data-id="${s.id}" aria-label="Peek at ${esc(s.t)}" data-tip="Peek (Space)">${IC.peek}</button>${s.audio || s.muted ? `<button class="act snd ${s.muted ? 'off' : ''}" data-act="mute" data-id="${s.id}" aria-label="${s.muted ? 'Unmute' : 'Mute'} ${esc(s.t)}" data-tip="${s.muted ? 'Unmute' : 'Mute'}">${s.muted ? IC.muted : IC.snd}</button>` : ''}${canSleep && s.live && !s.active ? `<button class="act zz" data-act="sleep" data-id="${s.id}" aria-label="Put ${esc(s.t)} to sleep" data-tip="Sleep (frees its memory)">${IC.zz}</button>` : ''}<button class="act x" data-act="close" data-id="${s.id}" aria-label="Close ${esc(s.t)}" data-tip="Close tab (Delete)">${IC.x}</button></div>`;
const sheet = (s, extra = '') => `<div class="sheet ${isFresh(s) ? 'fresh' : ''} ${s.active ? 'active' : ''} ${onMat(s) ? 'onmat' : ''} ${hit(s) ? '' : 'miss'}" data-id="${s.id}" ${/tabindex/.test(extra) ? '' : `tabindex="0" role="button" aria-label="${esc(s.t)}, ${esc(s.d)}. Enter to go to it"`} ${extra}><div class="pg">${face(s)}</div><div class="cap">${s.live ? '<i class="dot" title="Loaded"></i><span class="vh">Loaded. </span>' : ''}${esc(s.t)} <small>· ${esc(s.d)} · ${ago(s)}</small></div>${acts(s)}</div>`;
const byRecent = () => [...S].sort((a, b) => b.at - a.at);
// ---------- render ----------
function render() {
    document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === mode)));
    // Re-rendering replaces the HTML; keep the page and every stack box where you had them scrolled.
    const wy = scrollY, vx = view.scrollLeft, vy = view.scrollTop, tops = {}, fo = focusKey();
    view.querySelectorAll('.grp').forEach((g) => (tops[g.dataset.g] = g.querySelector('.gbody').scrollTop));
    document.body.dataset.mode = mode;
    mode === 'desk' ? renderDesk() : mode === 'trail' ? renderTrail() : renderGrid();
    // On narrow windows the tips move into a "?" popover.
    const help = tools.querySelector('.help');
    if (help)
        tools.insertAdjacentHTML('beforeend', `<details class="tipsq"><summary aria-label="Tips" title="Tips">?</summary><div class="tippop">${help.innerHTML.replaceAll(' · ', '<br>')}</div></details>`);
    if (mode !== 'trail') {
        tools.insertAdjacentHTML('afterbegin', '<button class="btn go" id="focusbtn" title="Gather the sheets for what you\'re working on into one stack (Alt+Shift+F)">✦ Focus</button>');
        $('#focusbtn').onclick = openFocus;
    }
    view.querySelectorAll('.grp').forEach((g) => { if (tops[g.dataset.g])
        g.querySelector('.gbody').scrollTop = tops[g.dataset.g]; });
    scrollTo(scrollX, wy);
    view.scrollLeft = mode === 'trail' ? 0 : vx + panShift;
    view.scrollTop = mode === 'trail' ? 0 : vy;
    panShift = 0; // the trail fills the view; a desk scroll would cut it off
    if (mode === 'desk' && cfg.deskPan && !centered && S.length) {
        centered = true;
        centerDesk();
    } // open with your sheets in the middle
    renderMat();
    renderSide();
    refreshInsp();
    placeQuote();
    if (fo)
        refocus(fo);
    if (pendingRename && mode === 'desk') {
        const k = pendingRename;
        pendingRename = null;
        startRename(k);
    }
}
function renderDesk() {
    tools.innerHTML = `<button class="btn" id="spread">Spread out</button><button class="btn" id="bysite">Group by site</button><span class="zoom" role="group" aria-label="Zoom"><button class="btn sm" id="zout" data-tip="Zoom out (−)" aria-label="Zoom out">−</button><button class="btn sm" id="zreset" data-tip="Back to 100% (0)" aria-label="Zoom ${Math.round(zoom * 100)}%, press to reset">${Math.round(zoom * 100)}%</button><button class="btn sm" id="zin" data-tip="Zoom in (+)" aria-label="Zoom in">+</button></span><span class="help">Pinch or <kbd>Ctrl</kbd>+scroll to zoom · Drop a sheet on another to stack · <kbd>${MOD}</kbd>+scroll a stack to flip · drag a stack to move it, <kbd>${MOD}</kbd>+drag (or <kbd>O</kbd>) takes its top sheet off · keys: arrows, <kbd>Enter</kbd>, <kbd>M</kbd> mat, <kbd>Space</kbd> peek</span>`;
    const piles = Object.entries(stacks).map(([k, st]) => {
        const items = st.order.map(byId), shown = items.slice(0, 4).reverse(), n = shown.length;
        const found = q ? items.filter(hit).length : 0;
        return `<div class="pile ${q && !found ? 'miss' : ''} ${k === matStack ? 'onmat' : ''}" data-pile="${esc(k)}" tabindex="0" role="button" aria-label="Stack ${esc(st.name)}, ${items.length} sheets. Enter to fan it out" style="left:${st.x}px;top:${st.y}px">${shown.map((s, i) => sheet(s, `tabindex="-1" ${i === n - 1 ? 'data-top' : ''} style="transform:translate(${(n - 1 - i) * -5}px,${(n - 1 - i) * -5}px) rotate(${cfg.messy ? (i - n + 1) * 2.5 : 0}deg)"`)).join('')}<div class="labrow"><span class="lab" data-lab="${esc(k)}" title="${esc(st.name)} (click to rename)">${esc(st.name)} <small>· ${found ? found + ' found of ' : ''}${items.length}${k === matStack ? ' · on your mat' : ''}</small></span></div><div class="pbtns"><button class="pmat pout" data-pullout="${esc(k)}" data-tip="Take the top sheet off (O)" aria-label="Take the top sheet off ${esc(st.name)}">${IC.pullout}</button><button class="pmat ${k === matStack ? 'on' : ''}" data-takemat="${esc(k)}" data-tip="${k === matStack ? 'Let go of the focus mat' : 'Give this stack the whole focus mat'} (M)" aria-label="${k === matStack ? 'Let go of the focus mat' : `Give ${esc(st.name)} the whole focus mat`}">${(k === matStack) ? IC.onmat : IC.mat}</button></div></div>`;
    }).join('');
    const loose = S.filter((s) => !s.st).map((s) => sheet(s, `style="left:${s.x}px;top:${s.y}px;transform:rotate(${cfg.messy ? s.r : 0}deg)"`)).join('');
    const maxY = Math.max(0, ...S.filter((s) => !s.st).map((s) => s.y), ...Object.values(stacks).map((s) => s.y ?? 0));
    const box = (name, items, tip) => items.length ? `<section class="ess" aria-label="${name}"><h2>${name} <small>${items.length} · ${tip}</small></h2><div class="essrow">${items.filter(hit).map((s) => sheet(s)).join('')}</div></section>` : '';
    const pinnedAll = [...ES.filter(isEss), ...ES.filter((s) => !isEss(s))]; // Essentials (starred) first
    const boxes = `<div class="essboxes">${box('Pinned tabs', pinnedAll, 'starred ones are your Essentials')}</div>`;
    const icons = ES.slice(0, 24).map((s) => fav(s)).join('');
    const ess = !ES.length || cfg.pinned === 'hide' ? '' : cfg.pinned === 'box' ? boxes
        : `<details class="essline" ${pinOpen ? 'open' : ''}><summary><b>Pinned tabs</b> <small>${ES.length}</small><span class="essicons">${icons}</span></summary>${boxes}</details>`;
    // Spread-out desk: starts the size of the screen, grows (with room to spare) as sheets reach its edges.
    const maxX = Math.max(0, ...S.filter((s) => !s.st).map((s) => s.x), ...Object.values(stacks).map((s) => s.x ?? 0));
    // In pan mode there's a screen's worth of desk on each side, and the page opens in the top middle.
    const vw = view.clientWidth, minX = Math.min(0, ...S.filter((s) => !s.st).map((s) => s.x), ...Object.values(stacks).map((s) => s.x ?? 0));
    const off = cfg.deskPan ? Math.max(vw, 200 - minX) : 0;
    const size = (cfg.deskPan ? `width:${Math.max(vw * 2 / zoom, maxX + 420)}px;height:${Math.max((view.clientHeight - 4) / zoom, deskH, maxY + 320)}px` : `height:${Math.max(deskH, maxY + 200)}px`) + (zoom !== 1 ? `;zoom:${zoom}` : '');
    const deskHtml = `<div id="desk" style="${size}">${piles}${loose}${S.length ? '' : '<div class="empty">No other tabs open. Open a few sites and they will land here.</div>'}</div>`;
    view.innerHTML = cfg.deskPan
        ? `<div class="panwrap"><div class="panfix" style="width:${vw}px">${ess}</div><div class="deskwrap" style="padding-left:${off}px">${deskHtml}</div></div>`
        : `${ess}${deskHtml}`;
    panShift = cfg.deskPan ? off - deskOff : 0;
    deskOff = off;
    view.querySelector('.essline')?.addEventListener('toggle', (e) => (pinOpen = e.target.open));
    const undoable = (r, none) => { render(); if (r)
        toast(r.msg, () => restore(r.sn));
    else
        toast(none); };
    $('#spread').onclick = () => undoable(spread(), 'Nothing is stacked, so it is already spread out.');
    $('#zin').onclick = () => zoomBy(1.2);
    $('#zout').onclick = () => zoomBy(1 / 1.2);
    $('#zreset').onclick = () => { zoomTo(1); centerDesk(); };
    $('#bysite').onclick = () => undoable(groupBySite(), 'No loose sheets share a site.');
}
// Scroll the spread-out desk so your sheets sit in the middle of what you can see (left and
// right; the top stays at the top). Wider than the window: start at their left edge.
function centerDesk() {
    const xs = [...S.filter((s) => !s.st && s.x != null).map((s) => s.x), ...Object.values(stacks).map((st) => st.x ?? 0)];
    if (!xs.length) {
        view.scrollLeft = deskOff;
        return;
    }
    const w = Math.round(320 * ds()) + 8, lo = Math.min(...xs) * zoom, hi = (Math.max(...xs) + w) * zoom, vw = view.clientWidth;
    view.scrollLeft = Math.max(0, deskOff + (hi - lo <= vw - 48 ? (lo + hi) / 2 - vw / 2 : lo - 24));
}
// The quote floats at the bottom middle of the part of the desk you can see, above the mat,
// wherever you've scrolled (it used to sit at the bottom of the whole, much wider desk).
function placeQuote() {
    let el = document.getElementById('quote');
    const want = cfg.showQuote && mode === 'desk' && !ONLY && S.length > 0;
    if (!want) {
        el?.remove();
        return;
    }
    if (!el) {
        el = document.createElement('p');
        el.id = 'quote';
        el.className = 'quote';
        el.innerHTML = '“If a cluttered desk is a sign of a cluttered mind, of what, then, is an empty desk a sign?” <span>Laurence J. Peter</span>';
        document.body.appendChild(el);
    }
    const r = view.getBoundingClientRect(), m = $('#mat').getBoundingClientRect();
    const bottom = cfg.matSide !== 'left' && m.height ? Math.min(r.bottom, m.top) : Math.min(r.bottom, innerHeight);
    const left = cfg.matSide === 'left' && m.width ? Math.max(r.left, m.right) : r.left;
    Object.assign(el.style, { left: left + 'px', width: Math.max(0, Math.min(r.right, innerWidth) - left) + 'px', top: 'auto', bottom: (innerHeight - bottom + 12) + 'px' });
    quoteClear();
}
// Step aside when sheets scroll under it: the quote is decoration, the sheets are the work.
let quoteT = 0;
function quoteClear() {
    const el = document.getElementById('quote');
    if (!el)
        return;
    const t = el.firstChild ? el.getBoundingClientRect() : null;
    if (!t)
        return;
    const band = { l: t.left + (t.width - Math.min(t.width, 600)) / 2, r: t.right - (t.width - Math.min(t.width, 600)) / 2, t: t.top - 8, b: t.bottom + 8 };
    const hit = [...view.querySelectorAll('#desk>.sheet,#desk>.pile')].some((x) => { const b = x.getBoundingClientRect(); return b.left < band.r && b.right > band.l && b.top < band.b && b.bottom + 28 > band.t; });
    el.classList.toggle('covered', hit);
}
view.addEventListener('scroll', () => { cancelAnimationFrame(quoteT); quoteT = requestAnimationFrame(quoteClear); }, { passive: true });
addEventListener('resize', () => placeQuote());
new ResizeObserver(() => placeQuote()).observe($('#mat'));
// Trail view: the trail map, inside the desk. Kept alive across re-renders (tabs change often).
function renderTrail() {
    // One "?" for the trail: it opens the map's own legend (what dots, colors and lines mean).
    tools.innerHTML = '<button class="btn sm" id="trailhow" aria-label="How to read the trail map" title="How to read this map (?)">?</button>';
    if (!view.querySelector('.trailframe'))
        view.innerHTML = '<iframe class="trailframe" src="map.html?embed=1" title="Trail map"></iframe>';
    $('#trailhow').onclick = () => view.querySelector('.trailframe')?.contentWindow?.postMessage({ type: 'ed-how' }, location.origin);
}
function startRename(k) {
    const lab = view.querySelector(`.lab[data-lab="${CSS.escape(k)}"]`);
    if (!lab || !stacks[k])
        return;
    const i = document.createElement('input');
    i.className = 'labin';
    i.value = stacks[k].name;
    i.maxLength = 40;
    i.setAttribute('aria-label', 'Stack name');
    lab.replaceWith(i);
    i.focus();
    i.select();
    let done = false;
    const finish = (ok) => { if (done)
        return; done = true; if (ok)
        rename(k, i.value); render(); };
    i.onkeydown = (e) => { if (e.key === 'Enter')
        finish(true); if (e.key === 'Escape')
        finish(false); };
    i.onblur = () => finish(true);
}
// grid
// Default shape: 2 rows for small stacks; big stacks spread as wide as the screen allows.
// Measured from the grid's real width (sidebar, details panel and paddings already taken out),
// so a stack never comes out wider than the window and gets cut off on the right.
function fitCols() {
    const W = view.clientWidth || innerWidth, pad = Math.max(innerWidth * 0.05, 16) * 2 + 18 + 8 + 2 + 14 + 16; // .hs padding, .grp padding + border, .gbody padding, scrollbar
    const cw = small() ? 160 : 199;
    return Math.max(1, Math.floor((W - pad + 22) / (cw + 22)));
}
const gcols = (key, n) => Math.max(1, Math.min(n, fitCols(), (key === '_loose' ? looseCols : stacks[key]?.cols) || Math.min(Math.ceil(n / 2), fitCols())));
// A tall stack scrolls inside its box. Size each box to whole rows that fit above the focus mat,
// so the last row isn't cut in half, and fade the bottom edge when there's more below.
function fitGrid() {
    if (mode !== 'grid')
        return;
    const m = $('#mat').getBoundingClientRect(), floor = cfg.matSide !== 'left' && m.height ? Math.min(innerHeight, m.top) : innerHeight;
    view.querySelectorAll('.gbody').forEach((b) => {
        // Measure the rows as laid out: where each row starts, and how tall the last one is with its caption.
        const st = b.scrollTop;
        b.style.maxHeight = 'none';
        const br = b.getBoundingClientRect(), tops = [...new Set([...b.querySelectorAll('.sheet')].map((e) => Math.round(e.getBoundingClientRect().top - br.top)))].sort((x, y) => x - y);
        if (!tops.length)
            return;
        const tail = b.scrollHeight - tops[tops.length - 1]; // the last row, caption included
        let rows = tops.length;
        while (rows > 1 && br.top + tops[rows - 1] + tail > floor - 12)
            rows--; // whole rows only, above the mat
        b.style.maxHeight = `${tops[rows - 1] + tail}px`;
        b.scrollTop = st;
        b.classList.toggle('more', b.scrollHeight - b.scrollTop > b.clientHeight + 4);
    });
}
addEventListener('resize', () => fitGrid());
function renderGrid() {
    tools.innerHTML = `<button class="btn" id="gprev">← Previous stacks</button><button class="btn" id="gnext">Next stacks →</button><span class="help">Newest stack first · drag a stack's right edge to reshape · click a name to rename</span>`;
    const recent = (items) => Math.max(...items.map((s) => s.at));
    const groups = [...Object.entries(stacks).map(([k, st]) => ({ key: k, name: st.name, items: st.order.map(byId).filter(hit) })), { key: '_loose', name: 'Loose sheets', items: byRecent().filter((s) => !s.st && hit(s)) }]
        .filter((g) => g.items.length).sort((a, b) => recent(b.items) - recent(a.items));
    if (cfg.pinned !== 'hide') {
        const p = [...ES.filter((s) => isEss(s) && hit(s)), ...ES.filter((s) => !isEss(s) && hit(s))];
        if (p.length)
            groups.push({ key: '_pinned', name: 'Pinned tabs', items: p });
    }
    const sx = $('#hs')?.scrollLeft || 0;
    view.innerHTML = `<div class="hs" id="hs">${groups.map((g) => {
        const n = g.items.length, fixed = g.key === '_pinned' || g.key === '_ess', c = fixed ? Math.min(n, fitCols()) : gcols(g.key, n);
        return `<section class="grp ${fixed ? 'essgrp' : ''}" data-g="${esc(g.key)}"><div class="ghead">${fixed ? `<h2>${g.name}</h2>` : g.key === '_loose' ? '<h2>Loose sheets</h2>' : `<input class="gname" data-rn="${esc(g.key)}" value="${esc(g.name)}" maxlength="40" aria-label="Stack name">`}<small class="shape">${n} sheets · ${c} × ${Math.ceil(n / c)}</small>${!fixed && g.key !== '_loose' ? `<button class="pmat ${g.key === matStack ? 'on' : ''}" data-takemat="${esc(g.key)}" data-tip="${g.key === matStack ? 'Let go of the focus mat' : 'Give this stack the whole focus mat'}" aria-label="${g.key === matStack ? 'Let go of the focus mat' : `Give ${esc(g.name)} the whole focus mat`}">${(g.key === matStack) ? IC.onmat : IC.mat}</button>` : ''}</div><div class="gbody"><div class="gr" style="grid-template-columns:repeat(${c},var(--cw))">${g.items.map((s) => sheet(s)).join('')}</div></div>${fixed ? '' : `<div class="rs" data-rs="${esc(g.key)}" title="Drag to change how many columns this stack uses"></div>`}</section>`;
    }).join('') || `<p class="nores">No sheets match "${esc(q)}".</p>`}</div>`;
    const hs = $('#hs');
    hs.scrollLeft = sx;
    requestAnimationFrame(fitGrid);
    hs.querySelectorAll('.gbody').forEach((b) => b.addEventListener('scroll', () => b.classList.toggle('more', b.scrollHeight - b.scrollTop > b.clientHeight + 4), { passive: true }));
    const step = (d) => hs.scrollBy({ left: d * hs.clientWidth * 0.7, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    $('#gprev').onclick = () => step(-1);
    $('#gnext').onclick = () => step(1);
    hs.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX))
            return;
        const b = e.target.closest('.gbody');
        if (b && (e.deltaY > 0 ? b.scrollTop + b.clientHeight < b.scrollHeight - 1 : b.scrollTop > 0))
            return;
        hs.scrollLeft += e.deltaY;
        e.preventDefault();
    }, { passive: false });
    hs.addEventListener('pointerdown', (e) => {
        const h = e.target.closest('.rs');
        if (!h)
            return;
        e.preventDefault();
        const key = h.dataset.rs, grp = h.closest('.grp'), body = grp.querySelector('.gbody'), gr = grp.querySelector('.gr'), shape = grp.querySelector('.shape'), n = gr.children.length;
        if (!gr.children.length)
            return;
        const colW = gr.children[0].offsetWidth + 22, c0 = gcols(key, n), x0 = e.clientX, w0 = body.getBoundingClientRect().width;
        let c = c0;
        const fit = (c) => c * colW - 22 + 14;
        grp.classList.add('sizing');
        body.classList.remove('snap');
        body.style.width = w0 + 'px';
        h.setPointerCapture(e.pointerId);
        h.onpointermove = (ev) => {
            const w = Math.max(fit(1), Math.min(fit(n) + colW * 0.4, w0 + ev.clientX - x0));
            body.style.width = w + 'px';
            const nc = Math.max(1, Math.min(n, Math.floor((w - 14 + 22 + colW * 0.35) / colW)));
            if (nc === c)
                return;
            c = nc;
            flip(gr, () => { gr.style.gridTemplateColumns = `repeat(${c},var(--cw))`; });
            shape.textContent = `${n} sheets · ${c} × ${Math.ceil(n / c)}`;
        };
        h.onpointerup = () => {
            h.onpointermove = h.onpointerup = null;
            grp.classList.remove('sizing');
            body.classList.add('snap');
            body.style.width = fit(c) + 'px';
            setTimeout(() => { body.classList.remove('snap'); body.style.width = ''; }, 230);
            if (key === '_loose')
                looseCols = c;
            else if (stacks[key])
                stacks[key].cols = c;
            save();
        };
    });
}
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function flip(box, change) {
    const els = [...box.children], first = els.map((e) => e.getBoundingClientRect());
    change();
    if (calm.matches)
        return;
    els.forEach((e, i) => { const l = e.getBoundingClientRect(), dx = first[i].left - l.left, dy = first[i].top - l.top; if (dx || dy)
        e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
view.addEventListener('change', (e) => { const k = e.target.dataset.rn; if (k)
    rename(k, e.target.value); });
view.addEventListener('keydown', (e) => { if (e.target.dataset.rn && e.key === 'Enter')
    e.target.blur(); });
function setMode(m) { if (m === 'desk' && mode !== 'desk')
    centered = false; if (m !== 'trail')
    view.querySelector('.trailframe')?.remove(); mode = m; api.storage.local.set({ deskMode: m }); render(); }
api.storage.local.get('deskMode').then((r) => { if (r?.deskMode && r.deskMode !== mode && ['desk', 'grid', 'trail'].includes(r.deskMode))
    setMode(r.deskMode); }).catch(() => { });
document.querySelectorAll('.modes button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
let tt;
// Toasts with Undo stay 10 s; any toast waits while you hover it or focus its button.
function toast(m, undo) {
    const t = $('#toast'), ms = undo ? 10000 : 3000;
    t.innerHTML = `<span>${esc(m)}</span>${undo ? '<button id="undo">Undo</button>' : ''}`;
    t.hidden = false;
    clearTimeout(tt);
    const arm = () => { clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), ms); };
    t.onpointerenter = () => clearTimeout(tt);
    t.onpointerleave = () => { if (!t.matches(':hover') && !t.contains(document.activeElement))
        arm(); };
    // There is no onfocusin property, so listen once on the shared toast element.
    if (!t.dataset.wired) {
        t.dataset.wired = '1';
        t.addEventListener('focusin', () => clearTimeout(tt));
        t.addEventListener('focusout', (e) => t.onpointerleave?.call(t, e));
    }
    arm();
    if (undo)
        $('#undo').onclick = () => { undo(); t.hidden = true; };
}
// Clicking a sheet: go straight to the tab, or show a big preview first (setting).
function open(id) { cfg.clickAction === 'preview' ? preview(id) : goTo(id); }
async function goTo(id) {
    const s = byId(id);
    if (!s)
        return;
    closeFan();
    closePreview();
    closeInsp();
    try {
        if (canHide)
            await api.tabs.show(s.id).catch(() => { }); // it may be tucked away by Peek
        await api.tabs.update(s.id, { active: true });
        await api.windows.update(s.win, { focused: true });
    }
    catch {
        toast('That tab is gone.');
    }
}
function preview(id) {
    const s = byId(id);
    if (!s)
        return;
    if (cfg.studio && studioWide()) {
        openInsp(id);
        return;
    }
    const pv = $('#pv');
    pv.innerHTML = `<div class="pvbox">${sheet(s, 'tabindex="-1"')}<h2>${esc(s.t)}</h2><p>${esc(s.url)}</p><div class="pvrow"><button class="btn go" data-go="${s.id}">Go to tab</button><button class="btn" id="pvback">Back to desk</button></div></div>`;
    pv.hidden = false;
    pv.querySelector('[data-go]').onclick = () => goTo(s.id);
    $('#pvback').onclick = closePreview;
    pv.onclick = (e) => { if (e.target === pv)
        closePreview(); };
}
function closePreview() { $('#pv').hidden = true; }
// ---------- studio: stacks sidebar + details panel ----------
// The sidebar lists the focus mat, every stack and the loose sheets. Click one to find it on the
// desk or grid; double-click (or the fan button) fans a stack out. Peek opens the details panel.
const studioWide = () => matchMedia('(min-width:901px)').matches;
function ensureStudio() {
    if (!document.getElementById('side')) {
        const n = document.createElement('nav');
        n.id = 'side';
        n.setAttribute('aria-label', 'Stacks');
        $('#view').before(n);
    }
    if (!document.getElementById('insp')) {
        const a = document.createElement('aside');
        a.id = 'insp';
        a.hidden = true;
        a.setAttribute('aria-label', 'Sheet details');
        $('#view').after(a);
    }
}
const hh = () => document.documentElement.style.setProperty('--hh', $('header').getBoundingClientRect().bottom + 'px');
new ResizeObserver(hh).observe(document.querySelector('header'));
addEventListener('scroll', hh, { passive: true });
function renderSide() {
    if (!cfg.studio)
        return;
    ensureStudio();
    const side = $('#side'), items = matIds.map(byId).filter(Boolean), own = matStack && stacks[matStack];
    const loose = S.filter((s) => !s.st), keys = Object.keys(stacks).sort((a, b) => Math.max(...stacks[b].order.map((id) => byId(id)?.at || 0)) - Math.max(...stacks[a].order.map((id) => byId(id)?.at || 0)));
    const row = (attrs, icon, name, n, extra = '') => `<div class="srow"><button class="sbtn" ${attrs}>${icon}<span class="sname">${name}</span><span class="sn">${n}</span></button>${extra}</div>`;
    const ico = (k) => { const top = byId(stacks[k].order[0]); return `<span class="sico">${top ? fav(top) : '<i></i>'}</span>`; };
    side.innerHTML = `<div class="sgrp">${row(`data-side="_mat" aria-pressed="${$('#mat').classList.contains('open')}"`, '<span class="sico matico"></span>', own ? esc(own.name) : 'Focus mat', own ? items.length : `${items.length}/${cfg.matSize}`)}</div>
    <div class="sgrp"><h3>Stacks <small>${keys.length || ''}</small></h3>${keys.map((k) => row(`data-side="${esc(k)}" title="Show it. Double-click to fan it out."`, ico(k), esc(stacks[k].name) + (k === matStack ? ' <em>on mat</em>' : ''), (q ? stacks[k].order.map(byId).filter((s) => s && hit(s)).length + '/' : '') + stacks[k].order.length, `<button class="sfan" data-sfan="${esc(k)}" aria-label="Fan out ${esc(stacks[k].name)}" data-tip="Fan it out"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="8" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="7" width="8" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>`)).join('') || '<p class="snone">Drop a sheet on another to make a stack.</p>'}
    ${row('data-side="_loose"', '<span class="sico looseico"></span>', 'Loose sheets', loose.length)}
    ${ES.length && cfg.pinned !== 'hide' ? row('data-side="_pinned"', '<span class="sico pinico"></span>', 'Pinned tabs', ES.length) : ''}</div>
    <div class="sgrp sfoot"><a class="sbtn" href="map.html" target="_blank"><span class="sico mapico"></span><span class="sname">Trail map</span></a></div>`;
}
function reveal(k) {
    if (k === '_mat') {
        $('#mathandle').click();
        renderSide();
        return;
    }
    if (mode === 'trail')
        setMode('desk');
    const smooth = calm.matches ? 'auto' : 'smooth';
    let el = null;
    if (mode === 'grid')
        el = view.querySelector(`.grp[data-g="${CSS.escape(k)}"]`);
    else if (k === '_loose')
        el = byRecent().filter((s) => !s.st).map((s) => view.querySelector(`#desk>.sheet[data-id="${s.id}"]`)).find(Boolean) || null;
    else if (k === '_pinned') {
        const d = view.querySelector('.essline');
        if (d && !d.open)
            d.open = true;
        el = view.querySelector('.essline,.essboxes');
    }
    else
        el = view.querySelector(`.pile[data-pile="${CSS.escape(k)}"]`);
    if (!el) {
        toast(q ? 'Nothing there matches your search.' : 'That is empty right now.');
        return;
    }
    el.scrollIntoView({ behavior: smooth, block: 'center', inline: mode === 'grid' ? 'start' : 'center' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1400);
    if (el.matches('[tabindex="0"]'))
        el.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-sfan]');
    if (f) {
        openFan(f.dataset.sfan);
        return;
    }
    const b = e.target.closest('[data-side]');
    if (b)
        reveal(b.dataset.side);
});
document.addEventListener('dblclick', (e) => {
    const b = e.target.closest('[data-side]');
    if (b && stacks[b.dataset.side])
        openFan(b.dataset.side);
});
let inspId = null, inspRun = 0;
const mins = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
function openInsp(id) { inspId = id; ensureStudio(); $('#insp').hidden = false; document.body.classList.add('insp-open'); refreshInsp(true); }
function closeInsp() {
    if (inspId == null)
        return;
    const id = inspId;
    inspId = null;
    document.body.classList.remove('insp-open');
    const a = document.getElementById('insp');
    if (a)
        a.hidden = true;
    markSel();
    view.querySelector(`.sheet[data-id="${id}"][tabindex="0"]`)?.focus({ preventScroll: true });
}
const markSel = () => document.querySelectorAll('.sheet').forEach((x) => x.classList.toggle('sel', inspId != null && +x.dataset.id === inspId));
function refreshInsp(first = false) {
    if (inspId == null)
        return;
    const s = byId(inspId);
    if (!s) {
        closeInsp();
        return;
    }
    const a = $('#insp'), st = s.st ? stacks[s.st] : null, run = ++inspRun;
    a.innerHTML = `<div class="ihead"><span>Details</span><button class="gear" id="iclose" aria-label="Close details" title="Close (Esc)">${IC.x}</button></div>
    <div class="ipic">${face(s)}</div>
    <h2>${esc(s.t)}</h2>
    <p class="isite">${fav(s)}<span>${esc(s.d)}</span></p>
    <div class="iacts"><button class="btn go" data-go="${s.id}">Go to tab</button>${s.pinned || s.grouped ? '' : `<button class="btn" data-act="mat" data-id="${s.id}">${onMat(s) ? 'Take off the mat' : 'Put on the mat'}</button>`}</div>
    <dl class="imeta">
      <div><dt>Status</dt><dd>${s.active ? 'Open now' : s.live ? '<i class="dot"></i>Loaded' : 'Asleep'}</dd></div>
      <div><dt>Last used</dt><dd>${ago(s)}</dd></div>
      <div><dt>Stack</dt><dd>${s.pinned ? 'Pinned' : st ? esc(st.name) : 'Loose'}</dd></div>
      <div><dt>Focus mat</dt><dd>${onMat(s) ? 'On the mat' : 'Not on it'}</dd></div>
    </dl>
    <div class="irow">${s.pinned || s.grouped ? '' : `<button class="btn" data-act="stackto" data-id="${s.id}">Move to stack</button>`}${canSleep && s.live && !s.active ? `<button class="btn" data-act="sleep" data-id="${s.id}">Sleep</button>` : ''}<button class="btn" data-act="close" data-id="${s.id}">Close tab</button></div>
    <section class="itrail" id="itrail"></section>
    <p class="iurl">${esc(s.url)}</p>`;
    a.querySelector('[data-go]').onclick = () => goTo(s.id);
    $('#iclose').onclick = closeInsp;
    markSel();
    if (first)
        $('#iclose').focus({ preventScroll: true });
    if (!cfg.trail)
        return;
    recentVisits().then((vs) => {
        if (run !== inspRun)
            return;
        const mine = vs.filter((v) => v.url === s.url), led = vs.filter((v) => v.from === s.url && v.url !== s.url);
        const from = mine.find((v) => v.from && v.from !== s.url)?.from, fromV = from ? vs.find((v) => v.url === from) : null;
        if (!mine.length && !led.length) {
            $('#itrail').innerHTML = '<h3>From your trail</h3><p class="snone">Not on your trail yet. Pages join it after 20 seconds of reading.</p>';
            return;
        }
        const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || host(u))}</a>`;
        const seen = new Set(), next = led.filter((v) => !seen.has(v.url) && seen.add(v.url)).slice(0, 3);
        $('#itrail').innerHTML = `<h3>From your trail</h3><dl class="imeta">
      ${mine.length ? `<div><dt>Read</dt><dd>${mins(mine.reduce((n, v) => n + v.dwell, 0))}${mine.length > 1 ? ` over ${mine.length} visits` : ''}</dd></div>` : ''}
      ${from ? `<div><dt>Came from</dt><dd>${link(from, fromV?.title || '')}</dd></div>` : ''}
      ${next.length ? `<div><dt>Led to</dt><dd>${next.map((v) => link(v.url, v.title)).join('<br>')}</dd></div>` : ''}</dl>`;
    }).catch(() => { });
}
// ---------- settings ----------
// One page per subject (tabs along the top), one line per setting: its name, a "?" that opens
// what it does, and the control on the right. Descriptions stay folded until you ask.
const SET_TABS = [['look', 'Look'], ['desk', 'Desk'], ['mat', 'Focus mat'], ['nt', 'New tab'], ['ai', 'AI'], ['data', 'Data']];
let setTab = sessionStorage.getItem('setTab') || 'look';
const helpOpen = new Set();
async function renderSettings() {
    const bites = await allBites().catch(() => []);
    const trailN = (await recentVisits().catch(() => [])).length;
    const kb = Math.round(bites.reduce((n, b) => n + (b.blob?.size || 0), 0) / 1024);
    const zen = await browserInfo(api.runtime);
    const box = $('#settings'), keep = box.scrollTop;
    if (!SET_TABS.some(([k]) => k === setTab))
        setTab = 'look';
    // "?" button + folded description, shared by every row.
    const q = (id, help) => help ? `<button type="button" class="hq" data-help="${id}" aria-expanded="${helpOpen.has(id)}" aria-controls="h-${id}" aria-label="What does this do?" title="What does this do?">?</button>` : '';
    const hb = (id, help) => help ? `<p class="hb" id="h-${id}" ${helpOpen.has(id) ? '' : 'hidden'}>${help}</p>` : '';
    const line = (id, label, help, ctl, dis = false) => `<div class="srow ${dis ? 'off' : ''}"><div class="sl"><span class="sn" id="l-${id}">${label}</span>${q(id, help)}</div><div class="sc">${ctl}</div>${hb(id, help)}</div>`;
    const sw = (k, label, help = '', dis = false) => line(k, label, help, `<input type="checkbox" class="sw" role="switch" data-k="${k}" aria-labelledby="l-${k}" ${cfgAny()[k] ? 'checked' : ''} ${dis ? 'disabled' : ''}>`, dis);
    // Two or three short choices: a segmented control (real radio buttons underneath).
    const seg = (k, label, opts, help = '') => line(k, label, help, `<span class="segs" role="radiogroup" aria-labelledby="l-${k}">${opts.map(([v, t]) => `<label><input type="radio" name="${k}" data-k="${k}" value="${v}" ${cfgAny()[k] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</span>`);
    const sel = (k, label, opts, help = '') => line(k, label, help, `<select data-k="${k}" aria-labelledby="l-${k}">${opts.map(([v, t]) => `<option value="${v}" ${cfgAny()[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`);
    // Two colors → a gradient, with a live swatch and a reset.
    const grad = (a, b, label, help = '') => line(a, label, help, `<span class="gradrow"><span class="swatch" style="background:linear-gradient(135deg,${esc(cfgAny()[a])},${esc(cfgAny()[b])})"></span><input type="color" data-k="${a}" value="${esc(cfgAny()[a])}" aria-label="${label}, first color"><input type="color" data-k="${b}" value="${esc(cfgAny()[b])}" aria-label="${label}, second color"><button class="btn sm" data-reset="${a},${b}">Reset</button></span>`);
    const field = (k, label, hint, attrs = '') => `<label class="field"><span>${label}</span><input type="text" data-k="${k}" value="${esc(cfgAny()[k])}" spellcheck="false" autocomplete="off" ${attrs}><small>${hint}</small></label>`;
    const group = (title, body) => `<section class="sg">${title ? `<h3>${title}</h3>` : ''}${body}</section>`;
    const zenFix = zenDrawsHidden(zen) && canHide && cfg.matOnlyTabs ? `<div class="zenfix" role="note"><b>Zen ${esc(zenVersion(zen))} still shows the tabs that are off your mat.</b> It's a Zen bug, fixed in its next update. To clear them now, add one line to Zen's userChrome.css.
    <div class="zenbtns"><button class="btn sm" id="zencopy">Copy the line</button><a href="#" id="zenhow">How?</a></div>
    <ol class="zenhow" hidden><li>Open <code>about:config</code> and set <code>toolkit.legacyUserProfileCustomizations.stylesheets</code> to <code>true</code>.</li><li>Open <code>about:profiles</code>, press <b>Open Folder</b> next to Root Directory of the profile in use.</li><li>In that folder, make a folder named <code>chrome</code> with a file <code>userChrome.css</code> inside, and paste the line into it.</li><li>Restart Zen.</li></ol></div>` : '';
    const pages = {
        look: group('', `
      ${seg('deskLook', 'Look', [['paper', 'Paper'], ['classic', 'Classic']], 'Paper is light and quiet, like the new tab page and the website. Classic uses your desk color (Desk tab).')}
      ${seg('sheetSize', 'Sheet size', [['s', 'S'], ['m', 'M'], ['l', 'L']], 'How big sheets are on the desk. Small leaves the most open desk.')}
      ${sw('showQuote', 'Quote on the desk', 'A quiet quote at the bottom of the desk.')}
      ${sw('messy', 'Messy desk', 'Loose sheets and stacks sit at slight angles, like real paper.')}`)
            + group('Header', `
      ${sw('showTitle', 'Show the title', 'The "Einstein\'s Desk" name at the top left.')}
      ${sw('showHelp', 'Tips next to the buttons', 'One line of tips beside the desk buttons. With it off, the tips are still behind the ? button.')}
      ${sw('showFooter', 'Legend at the bottom', 'What the dots and icons on a sheet mean, along the bottom of the page.')}`),
        desk: group('', `
      ${sel('clickAction', 'Clicking a sheet', [['open', 'Goes to the tab'], ['preview', 'Peeks first']], 'Peek shows the sheet big, with a "Go to tab" button. Every sheet also has a peek (eye) button.')}
      ${sw('deskPan', 'Spread-out desk', 'Move around the desk in every direction: scroll, Shift + scroll, or drag an empty spot. It grows as it fills up.')}
      ${sw('studio', 'Sidebar and details panel', 'Your stacks listed on the left; peeking opens details on the right. Needs a window wider than 900 pixels.')}
      ${sw('earlier', 'Earlier stack', 'Sheets you haven\'t touched for a day go into one "Earlier" stack, so today\'s work stands out. Pull one out and it stays out.')}
      ${sel('pinned', 'Pinned tabs', [['line', 'One folded line'], ['box', 'Their own box'], ['hide', 'Hidden']], 'Where pinned tabs (and Zen Essentials) show on the desk. Zen doesn\'t tell extensions which pinned tabs are Essentials: press the star on one and it remembers the site.')}
      ${grad('deskC1', 'deskC2', 'Desk color', 'Used by the Classic look and by the "Desk colors" new tab background.')}`),
        mat: zenFix + group('', `
      ${seg('matSide', 'Position', [['bottom', 'Bottom'], ['left', 'Left']], 'Where the focus mat sits on the desk.')}
      ${line('matSize', 'Sheets on the mat', 'How many tabs you keep in hand, 3 to 30.', `<input type="number" min="3" max="30" data-k="matSize" value="${cfg.matSize}" aria-labelledby="l-matSize" aria-describedby="sizehint">`)}
      <p class="stat" id="sizehint" role="status"></p>
      ${sw('matFull', 'Keep the mat full', 'When a sheet leaves the mat, your next most recent tab takes its place. Not while a stack has the mat.')}
      ${sw('matOnlyTabs', 'Tab bar shows only the mat', canHide ? 'Everything else stays open on the desk, out of the tab bar. Pinned tabs always stay.' : canTuck ? 'Everything else waits in a collapsed "Desk" group in the tab bar, still open. Pinned tabs always stay.' : 'Needs Firefox, Zen or Chrome. Safari doesn\'t let extensions hide or group tabs.', !canTuck)}
      ${canHide && canTuck && api.tabGroups ? sel('tabBarHow', 'Other tabs go', [['auto', 'Out of sight (hidden)'], ['folder', 'Into a "Desk" folder']], 'Hidden is the cleanest. A collapsed "Desk" folder keeps them in the tab bar, folded away.') : ''}
      ${grad('matC1', 'matC2', 'Mat color', 'A light color switches the mat to dark text.')}`),
        nt: group('', `
      ${seg('ntLayout', 'Layout', [['page', 'Full page'], ['spot', 'Spotlight']], 'Full page shows your focus, mat, pins and trail. Spotlight is one find box and your focus mat.')}
      ${sel('ntBg', 'Background', [['paper', 'Paper'], ['plain', 'Desk colors'], ['photo', 'Unsplash photo']], 'The photo loads through cloudstructured.com from Unsplash, so it makes network requests. Pick a topic with Arrange on a new tab.')}
      <p class="stat">To reorder, fold or turn off sections, press Arrange on a new tab.</p>`),
        ai: group('', `
      ${sw('aiOn', 'Use AI features', 'Talks only to the model server below. Off = nothing goes to any model server.' + (needsDataConsent ? ' Firefox asks you to allow sending page content and browsing activity to it.' : '') + ' With it on, Focus reads your pages to pick sheets, the trail map names topics, and new tabs suggest pages.')}
      ${cfg.aiOn ? '' : '<p class="stat">Focus still works with AI off: it matches your words against tab titles and sites.</p>'}`)
            + (cfg.aiOn ? group('Server', `
      ${field('aiEndpoint', 'Model server', 'Your Ollama server, for example localhost:11434. For the Einstein\'s Desk AI beta: ai.cloudstructured.com.')}
      ${signinHtml()}
      <details class="fold" data-fold="aikey" ${folds.aikey || (!cfg.aiToken && cfg.aiKeyId) ? 'open' : ''}><summary>Advanced: access key</summary>
      ${field('aiKeyId', 'Access key ID', 'Only for a server behind Cloudflare Access. Leave empty when you sign in with your email, or for localhost.')}
      <label class="field"><span>Access key secret</span><input type="password" data-k="aiKeySecret" value="${esc(cfg.aiKeySecret)}" spellcheck="false" autocomplete="off"><small>Stored only in this browser.</small></label>
      </details>
      <button class="btn" id="aitest">Test connection</button>
      <p class="stat" id="airesult" role="status"></p>`)
                + group('Suggestions', `
      ${sw('aiSearch', 'Find new pages for my focus', 'The model writes a few search queries from the sheets on your focus mat and sends them to your search server. New tabs then show pages you haven\'t seen yet.')}
      ${sw('aiHistory', 'Also use my browsing history', 'Asks the browser for history access when you turn it on, and gives it back when you turn it off.')}`)
                + `<details class="fold" data-fold="ai" ${folds.ai ? 'open' : ''}><summary>Models and search server</summary><section class="sg">
      ${field('aiChatModel', 'Chat model', 'The Ollama model that writes names and queries.')}
      ${field('aiEmbedModel', 'Embedding model', 'The Ollama model that compares pages.')}
      ${field('aiSearchUrl', 'Search server', 'SearXNG or compatible. Empty = your model server + /search.', 'placeholder="empty = model server + /search"')}</section></details>` : ''),
        data: group('Your trail', `
      ${sw('trail', 'Keep a trail of pages I read', 'Pages you read for 20 seconds or more, only on this computer (the last ' + (2000).toLocaleString() + '). New tabs and the trail map use it. Turning it off deletes it.')}
      <div class="srow"><div class="sl"><span class="sn">${trailN.toLocaleString()} pages so far</span></div><div class="sc"><button class="btn sm" id="cleartrail">Clear</button></div></div>`)
            + group('Memory', `<div class="srow"><div class="sl"><span class="sn">${bites.length} pictures · ${kb.toLocaleString()} KB</span>${q('mem', 'Only the top of each page is saved, about 10 to 20 KB per tab.')}</div><div class="sc"><button class="btn sm" id="clearpics">Clear</button></div>${hb('mem', 'Only the top of each page is saved, about 10 to 20 KB per tab.')}</div>`)
            + group('Shortcuts', `<div id="keys"></div>
      <p class="stat">On the desk: arrows move between sheets, Enter opens, Space peeks, M puts a sheet on the mat, Delete closes, / searches. ${MOD} + drag or O takes the top sheet off a stack.</p>`),
    };
    box.innerHTML = `<div class="shead"><h2>Settings <button class="btn" id="setclose">Done</button></h2>
    <nav class="stabs" role="tablist" aria-label="Settings sections">${SET_TABS.map(([k, t]) => `<button role="tab" id="st-${k}" data-tab="${k}" aria-selected="${k === setTab}" aria-controls="sp" tabindex="${k === setTab ? 0 : -1}">${t}${k === 'ai' ? ' <span class="tag">Beta</span>' : ''}</button>`).join('')}</nav></div>
    <div id="sp" role="tabpanel" aria-labelledby="st-${setTab}">${pages[setTab]}</div>`;
    box.querySelector('.stabs').onclick = (e) => {
        const t = e.target.closest('[data-tab]');
        if (!t)
            return;
        setTab = t.dataset.tab;
        sessionStorage.setItem('setTab', setTab);
        box.scrollTop = 0;
        renderSettings().then(() => $(`#st-${setTab}`)?.focus());
    };
    box.querySelector('.stabs').onkeydown = (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d)
            return;
        e.preventDefault();
        const i = SET_TABS.findIndex(([k]) => k === setTab);
        $(`#st-${SET_TABS[(i + d + SET_TABS.length) % SET_TABS.length][0]}`).click();
    };
    box.querySelectorAll('[data-help]').forEach((b) => (b.onclick = () => {
        const id = b.dataset.help, open = !helpOpen.has(id);
        open ? helpOpen.add(id) : helpOpen.delete(id);
        b.setAttribute('aria-expanded', String(open));
        $(`#h-${CSS.escape(id)}`).hidden = !open;
    }));
    if ($('#zencopy')) {
        $('#zencopy').onclick = () => navigator.clipboard.writeText(ZEN_CSS).then(() => toast('Copied. Paste it into userChrome.css and restart Zen.'), () => toast('Couldn\'t copy. The line is: #tabbrowser-tabs .tabbrowser-tab[hidden] { display: none !important; }'));
        $('#zenhow').onclick = (e) => { e.preventDefault(); box.querySelector('.zenhow').hidden = false; };
    }
    box.scrollTop = keep;
    $('#setclose').onclick = toggleSettings;
    box.querySelectorAll('.fold').forEach((d) => (d.ontoggle = () => (folds[d.dataset.fold] = d.open)));
    renderKeys();
    wireSignin();
    if ($('#aitest'))
        $('#aitest').onclick = async () => {
            const out = $('#airesult');
            out.textContent = 'Testing…';
            await saveSettings(api, cfg); // a field edited just before the click must be saved before ai.js reads it
            try {
                const r = await testConnection();
                out.textContent = (r.ok ? '✓ ' : '✗ ') + r.msg;
            }
            catch (e) {
                showError(out, e, [{ label: 'Try again', run: () => $('#aitest').click() }]);
            }
        };
    if ($('#cleartrail'))
        $('#cleartrail').onclick = async () => { await clearVisits(); await api.storage.local.remove('mapCache'); toast('Cleared your trail.'); renderSettings(); };
    if ($('#clearpics'))
        $('#clearpics').onclick = async () => { await clearBites(); toast('Cleared saved pictures. They come back as you visit tabs.'); sync(false); renderSettings(); };
    box.querySelectorAll('[data-reset]').forEach((b) => (b.onclick = () => { b.dataset.reset.split(',').forEach((k) => (cfgAny()[k] = DEFAULTS[k])); saveSettings(api, cfg); applyLook(); renderSettings(); }));
    // Live preview while picking. Update the swatch in place: rebuilding the panel would swap out
    // the input the open color picker is attached to, and later picks would go nowhere.
    const paint = (row) => { const [a, b] = row.querySelectorAll('input[type=color]'); row.querySelector('.swatch').style.background = `linear-gradient(135deg,${a.value},${b.value})`; };
    box.oninput = (e) => { if (e.target.type === 'color') {
        cfgAny()[e.target.dataset.k] = e.target.value;
        applyLook();
        paint(e.target.closest('.gradrow'));
    } };
    box.onchange = (e) => {
        const k = e.target.dataset.k;
        if (!k)
            return;
        if (k === 'aiHistory') { // the permission prompt has to come straight from your click
            const want = e.target.checked;
            (want ? api.permissions.request({ permissions: ['history'] }) : api.permissions.remove({ permissions: ['history'] }))
                .then((ok) => { cfg.aiHistory = want && ok; saveSettings(api, cfg); if (want && !ok)
                renderSettings(); })
                .catch(() => { cfg.aiHistory = false; saveSettings(api, cfg); renderSettings(); });
            return;
        }
        if (k === 'aiSearch' && needsDataConsent) { // Firefox: ask to send search terms, straight from your click
            const want = e.target.checked;
            (want ? api.permissions.request({ data_collection: SEARCH_DATA }) : api.permissions.remove({ data_collection: SEARCH_DATA }).then(() => false))
                .catch(() => false)
                .then((ok) => { cfg.aiSearch = want && ok; saveSettings(api, cfg); renderSettings(); });
            return;
        }
        if (k === 'aiOn' && needsDataConsent) { // Firefox: ask to send page data, straight from your click
            const want = e.target.checked;
            (want ? api.permissions.request({ data_collection: AI_DATA }) : api.permissions.remove({ data_collection: AI_DATA }).then(() => false))
                .catch(() => false)
                .then((ok) => { cfg.aiOn = want && ok; saveSettings(api, cfg); render(); renderSettings(); });
            return;
        }
        if (k === 'matSize') { // say what's wrong instead of quietly changing the number
            const n = +e.target.value, ok = Number.isInteger(n) && n >= 3 && n <= 30, h = $('#sizehint');
            e.target.setAttribute('aria-invalid', String(!ok));
            h.textContent = ok ? '' : `${e.target.value || 'That'} won't fit. Pick 3 to 30.`;
            h.classList.toggle('err', !ok);
            if (!ok)
                return;
        }
        // A sign-in belongs to one server: changing the address signs you out of the old one.
        if (k === 'aiEndpoint' && cfg.aiToken && e.target.value.trim() !== cfg.aiEndpoint) {
            signOutServer(cfg.aiEndpoint, cfg.aiToken);
            cfg.aiToken = '';
            Object.assign(signin, { sent: false, msg: '', bad: false });
            setTimeout(renderSettings);
        }
        cfgAny()[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? +e.target.value : e.target.value.trim();
        saveSettings(api, cfg);
        applyLook();
        render();
        if (k === 'earlier')
            sync(false);
        if (k === 'ntBg' && cfg.ntBg !== 'photo')
            api.storage.local.remove('ntPhoto'); // forget saved photos
        if (k === 'aiOn')
            renderSettings(); // un-grey the AI-only switches
    };
}
// ---------- email sign-in (Settings → AI) ----------
// The beta model server lets you in with your email: it sends a 6-digit code, the code buys a
// session token, and ai.js sends that token on every call. Your own server needs none of this.
function signinHtml() {
    const note = signin.msg ? `<p class="stat${signin.bad ? ' errmsg' : ''}" id="signmsg" role="status">${esc(signin.msg)}</p>` : '<p class="stat" id="signmsg" role="status"></p>';
    if (cfg.aiToken)
        return `<div class="signin"><p class="stat">Signed in as <b>${esc(cfg.aiEmail)}</b>.</p>
    <button class="btn sm" id="signout">Sign out</button>${note}</div>`;
    return `<div class="signin"><label class="field"><span>Email</span><input type="email" id="signemail" value="${esc(cfg.aiEmail)}" autocomplete="email" spellcheck="false" maxlength="120">
    <small>For the Einstein's Desk AI beta: sign in with the email you were approved with. Not needed for your own server.</small></label>
    ${signin.sent ? `<label class="field"><span>Code from the email</span><input type="text" id="signcode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]*" placeholder="123456"></label>
    <button class="btn" id="signin" ${signin.busy ? 'disabled' : ''}>Sign in</button> <button class="btn sm" id="signsend" ${signin.busy ? 'disabled' : ''}>Send a new code</button>`
        : `<button class="btn" id="signsend" ${signin.busy ? 'disabled' : ''}>Email me a code</button>`}${note}</div>`;
}
function wireSignin() {
    const say = (msg, bad = false) => { Object.assign(signin, { msg, bad }); const p = $('#signmsg'); if (p) {
        p.textContent = msg;
        p.classList.toggle('errmsg', bad);
    } };
    const busy = (on) => { signin.busy = on; document.querySelectorAll('#signsend,#signin').forEach((b) => (b.disabled = on)); };
    const send = $('#signsend');
    if (send)
        send.onclick = () => {
            const email = $('#signemail').value.trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
                say('Enter your email address, with an @ in it.', true);
                $('#signemail').focus();
                return;
            }
            // Firefox: OK to send your email and the code to the model server? Has to come straight from this click.
            const ok = needsDataConsent ? api.permissions.request({ data_collection: SIGNIN_DATA }).catch(() => false) : Promise.resolve(true);
            busy(true);
            say('Sending…');
            ok.then(async (yes) => {
                if (!yes) {
                    busy(false);
                    say('Firefox needs your OK to send your email to the model server. Press the button again and allow it.', true);
                    return;
                }
                cfg.aiEmail = email;
                await saveSettings(api, cfg);
                const msg = await requestCode(cfg.aiEndpoint, email);
                Object.assign(signin, { sent: true, busy: false, msg, bad: false });
                renderSettings().then(() => $('#signcode')?.focus());
            }).catch((e) => { busy(false); say(e.message, true); });
        };
    const go = $('#signin');
    if (go) {
        const code = $('#signcode');
        code.onkeydown = (e) => { if (e.key === 'Enter')
            go.click(); };
        go.onclick = async () => {
            const c = code.value.replace(/\D/g, '');
            if (c.length !== 6) {
                say('Type the 6 digits from the email.', true);
                code.focus();
                return;
            }
            busy(true);
            say('Signing in…');
            try {
                const r = await verifyCode(cfg.aiEndpoint, cfg.aiEmail, c);
                Object.assign(cfg, { aiToken: r.token, aiEmail: r.email });
                await saveSettings(api, cfg);
                Object.assign(signin, { sent: false, busy: false, msg: 'Signed in. Press Test connection to check.', bad: false });
                renderSettings();
            }
            catch (e) {
                busy(false);
                say(e.message, true);
                code.select();
            }
        };
    }
    const out = $('#signout');
    if (out)
        out.onclick = async () => {
            const token = cfg.aiToken;
            cfg.aiToken = '';
            await saveSettings(api, cfg);
            Object.assign(signin, { sent: false, msg: 'Signed out.', bad: false });
            renderSettings();
            signOutServer(cfg.aiEndpoint, token);
        };
}
// ---------- your own shortcuts ----------
// Firefox lets extensions change their shortcuts (commands.update). Chrome doesn't: link to its page.
const SHORT = { 'open-desk': 'Open the desk', focus: 'Set your focus', 'sleep-mat': 'Sleep the focus mat', 'sleep-tab': 'Sleep this tab and jump to the next' };
function keyCombo(e) {
    const mods = [];
    if (e.ctrlKey)
        mods.push(isMac ? 'MacCtrl' : 'Ctrl');
    if (e.metaKey)
        mods.push('Command');
    if (e.altKey)
        mods.push('Alt');
    if (e.shiftKey)
        mods.push('Shift');
    let k = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5)
        : /^F\d{1,2}$/.test(e.code) ? e.code : { Comma: 'Comma', Period: 'Period', Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete' }[e.code];
    if (!k)
        return null;
    if (!mods.some((m) => m !== 'Shift') && !/^F\d/.test(k))
        return { err: 'Hold Ctrl, Alt or ⌘ too.' };
    return { combo: [...mods, k].join('+') };
}
const pretty = (c) => !c ? 'Not set' : isMac ? c.replace('Command', '⌘').replace('MacCtrl', '⌃').replace('Alt', '⌥').replace('Shift', '⇧').replaceAll('+', ' ') : c.replaceAll('+', ' + ');
async function renderKeys() {
    const box = $('#keys');
    if (!box)
        return;
    const cmds = await api.commands?.getAll?.().catch(() => []) || [];
    const canSet = typeof api.commands?.update === 'function';
    box.innerHTML = cmds.filter((c) => SHORT[c.name]).map((c) => `<div class="keyrow"><span>${SHORT[c.name]}</span>
    <button class="btn sm keybtn" data-cmd="${c.name}" ${canSet ? '' : 'disabled'} aria-label="${SHORT[c.name]}: ${esc(pretty(c.shortcut))}. ${canSet ? 'Press to change' : ''}">${esc(pretty(c.shortcut))}</button>
    ${canSet ? `<button class="btn sm" data-keyreset="${c.name}">Reset</button>` : ''}</div>`).join('')
        + (canSet ? '<p class="stat" id="keyhint" role="status">Press a shortcut button, then the keys you want. Escape cancels.</p>' : '<p class="stat">This browser sets extension shortcuts on its own page. <button class="btn sm" id="browserkeys">Change shortcuts</button></p>');
    box.onclick = async (e) => {
        if (e.target.id === 'browserkeys') {
            api.tabs.create({ url: 'chrome://extensions/shortcuts' }).catch(() => toast('Open chrome://extensions/shortcuts to change them.'));
            return;
        }
        const rs = e.target.closest('[data-keyreset]');
        if (rs) {
            await api.commands.reset(rs.dataset.keyreset).catch(() => { });
            renderKeys();
            return;
        }
        const b = e.target.closest('[data-cmd]');
        if (!b)
            return;
        b.textContent = 'Press keys…';
        b.classList.add('rec');
        const hint = $('#keyhint');
        const rec = async (ev) => {
            if (['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key))
                return;
            ev.preventDefault();
            ev.stopPropagation();
            if (ev.key === 'Escape') {
                done();
                renderKeys();
                return;
            }
            const k = keyCombo(ev);
            if (!k) {
                hint.textContent = 'That key can\'t be used. Try a letter, number or F-key.';
                return;
            }
            if (k.err) {
                hint.textContent = k.err;
                return;
            }
            done();
            try {
                await api.commands.update({ name: b.dataset.cmd, shortcut: k.combo });
                renderKeys();
            }
            catch (err) {
                renderKeys();
                setTimeout(() => ($('#keyhint').textContent = `The browser didn't take ${pretty(k.combo)}. It may be in use already.`), 0);
            }
        };
        const done = () => removeEventListener('keydown', rec, true);
        addEventListener('keydown', rec, true);
    };
}
// desk.html?settings=1&only=1 is the settings panel alone, shown in a drawer on the new tab page.
const ONLY = new URLSearchParams(location.search).has('only');
if (ONLY)
    document.documentElement.classList.add('settings-only');
function toggleSettings() {
    const box = $('#settings'), open = box.hidden;
    if (ONLY && !open) {
        parent.postMessage({ type: 'ed-settings-close' }, location.origin);
        return;
    }
    box.hidden = !open;
    $('#gear').setAttribute('aria-expanded', String(open));
    if (open)
        renderSettings();
}
$('#gear').onclick = toggleSettings;
// A click anywhere outside the open settings closes them (and does nothing else).
document.addEventListener('pointerdown', (e) => {
    const box = $('#settings');
    if (box.hidden || box.contains(e.target) || e.target.closest('#gear'))
        return;
    e.preventDefault();
    e.stopPropagation();
    toggleSettings();
    const eat = (c) => { c.stopPropagation(); c.preventDefault(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', eat, true), 500); // in case no click follows
}, true);
// close / mute / sleep — wherever a sheet shows
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b)
        return;
    e.stopPropagation();
    e.preventDefault();
    const s = byId(b.dataset.id);
    if (!s)
        return;
    if (b.dataset.act === 'mat') {
        if (onMat(s)) {
            matSend({ type: 'mat-remove', id: s.id });
            toast(`Took "${s.t}" off the focus mat.`);
        }
        else
            matAdd([s.id]);
        return;
    }
    if (b.dataset.act === 'peek') {
        preview(s.id);
        return;
    }
    if (b.dataset.act === 'stackto') {
        stackMenu(s, b);
        return;
    }
    if (b.dataset.act === 'mute') {
        api.tabs.update(s.id, { muted: !s.muted });
        toast(`${s.muted ? 'Unmuted' : 'Muted'} "${s.t}".`);
        return;
    }
    if (b.dataset.act === 'sleep') {
        matSend({ type: 'sleep-tab', id: s.id });
        toast(onMat(s) ? `"${s.t}" is asleep and back on the desk. The next tab took its place on the mat.` : `"${s.t}" is asleep and uses almost no memory now.`);
        return;
    }
    if (b.dataset.act === 'ess') {
        const was = isEss(s);
        essSites = was ? essSites.filter((d) => d !== s.d) : [...essSites, s.d];
        api.storage.local.set({ essSites });
        render();
        toast(`${was ? 'Unmarked' : 'Marked'} ${s.d} as an Essential.`);
        return;
    }
    const { url, win } = s;
    api.tabs.remove(s.id);
    toast(`Closed "${s.t}".`, url ? () => api.tabs.create({ url, windowId: win, active: false }) : null);
}, true);
// stack view
function openFan(k) { fanK = k; $('#fan').hidden = false; renderFan(true); }
function renderFan(first = false) {
    const st = stacks[fanK];
    if (!st) {
        closeFan();
        return;
    }
    const f = $('#fan'), sx = first ? 0 : $('#strip')?.scrollLeft || 0, items = st.order.map(byId);
    f.innerHTML = `<div class="fanhead"><input class="fname" id="fname" value="${esc(st.name)}" maxlength="40" aria-label="Stack name"><small>${items.length} sheets · drag, the ← → buttons, or <kbd>Alt</kbd>+arrows to reorder · click a sheet to go to it</small></div><div class="strip" id="strip">${items.map((s, i) => `<div class="fitem" draggable="true" data-id="${s.id}">${sheet(s)}<div class="frow"><span>${i === 0 ? 'Top' : i + 1}</span><button class="btn sm" data-mv="-1" data-id="${s.id}" aria-label="Move ${esc(s.t)} left" ${i === 0 ? 'disabled' : ''}>←</button><button class="btn sm" data-mv="1" data-id="${s.id}" aria-label="Move ${esc(s.t)} right" ${i === items.length - 1 ? 'disabled' : ''}>→</button><button class="btn" data-pull="${s.id}">Pull out of stack</button></div></div>`).join('')}</div><div class="fanbar"><button class="btn" id="prev">← Previous</button><button class="btn" id="next">Next →</button><button class="btn" id="fanmat" style="margin-left:auto">${fanK === matStack ? 'Let go of the focus mat' : 'Give this stack the focus mat'}</button><button class="btn" id="close">Done</button></div>`;
    const strip = $('#strip'), step = (d) => strip.scrollBy({ left: d * strip.clientWidth * 0.6, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    strip.scrollLeft = sx;
    $('#prev').onclick = () => step(-1);
    $('#next').onclick = () => step(1);
    $('#close').onclick = closeFan;
    $('#fanmat').onclick = () => takeMat(fanK === matStack ? null : fanK);
    const fn = $('#fname');
    fn.onchange = () => { rename(fanK, fn.value); render(); };
    fn.onkeydown = (e) => { if (e.key === 'Enter')
        fn.blur(); };
    f.onclick = (e) => {
        const mv = e.target.closest('[data-mv]');
        if (mv) { // move a sheet left or right without dragging
            const id = +mv.dataset.id, o = st.order, i = o.indexOf(id), j = i + +mv.dataset.mv;
            if (j >= 0 && j < o.length) {
                [o[i], o[j]] = [o[j], o[i]];
                save();
                render();
                renderFan();
                $(`#strip [data-mv="${mv.dataset.mv}"][data-id="${id}"]:not([disabled])`)?.focus();
            }
            return;
        }
        const p = e.target.closest('[data-pull]');
        if (p) {
            const s = byId(p.dataset.pull);
            pullFromStack(s);
            s.x = (st.x ?? 0) + 210 + rnd() * 40;
            s.y = (st.y ?? 0) + 30 + rnd() * 40;
            s.r = (rnd() - 0.5) * 6;
            cleanStacks();
            save();
            render();
            renderFan();
            return;
        }
        const sh = e.target.closest('.sheet');
        if (sh)
            open(+sh.dataset.id);
    };
    let dragId = null;
    const clear = () => strip.querySelectorAll('.before,.after').forEach((x) => x.classList.remove('before', 'after'));
    strip.ondragstart = (e) => { const it = e.target.closest('.fitem'); if (!it)
        return; dragId = +it.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragId)); requestAnimationFrame(() => it.classList.add('lift')); };
    strip.ondragover = (e) => { const it = e.target.closest('.fitem'); if (!it || dragId == null || +it.dataset.id === dragId)
        return; e.preventDefault(); const r = it.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2; clear(); it.classList.add(after ? 'after' : 'before'); };
    strip.ondrop = (e) => { const it = e.target.closest('.fitem'); if (!it || dragId == null)
        return; e.preventDefault(); const after = it.classList.contains('after'), o = st.order.filter((id) => id !== dragId); o.splice(o.indexOf(+it.dataset.id) + (after ? 1 : 0), 0, dragId); st.order = o; dragId = null; save(); render(); renderFan(); };
    strip.ondragend = () => { dragId = null; clear(); strip.querySelectorAll('.lift').forEach((x) => x.classList.remove('lift')); };
}
function closeFan() { $('#fan').hidden = true; fanK = null; }
document.addEventListener('keydown', (e) => {
    if (e.target.matches('input') && !(e.key === 'Escape' && e.target.closest('[role=dialog]')))
        return;
    if (e.key === 'Escape' && !$('#pv').hidden) {
        closePreview();
        return;
    }
    if (e.key === 'Escape' && inspId != null && $('#settings').hidden && $('#fan').hidden) {
        closeInsp();
        return;
    }
    if (e.key === 'Escape' && !$('#settings').hidden) {
        toggleSettings();
        return;
    }
    if (!$('#fan').hidden) {
        if (e.key === 'Escape')
            closeFan();
        if (e.key === 'ArrowRight')
            $('#next').click();
        if (e.key === 'ArrowLeft')
            $('#prev').click();
        return;
    }
    if (mode === 'grid' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft'))
        $(e.key === 'ArrowRight' ? '#gnext' : '#gprev').click();
});
// ---------- dialogs ----------
// Settings, peek, focus and a fanned stack act as real dialogs: focus moves in when one opens,
// Tab stays inside, and focus goes back to what opened it when it closes.
const DIALOGS = ['settings', 'fan', 'focus', 'pv']; // last open one is on top
const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex="0"]';
const opener = {};
const openDialog = () => DIALOGS.map((id) => $('#' + id)).filter((d) => !d.hidden).pop();
new MutationObserver((ms) => {
    for (const m of ms) {
        const d = m.target, id = d.id;
        if (!d.hidden && !opener[id]) {
            const a = document.activeElement;
            opener[id] = { el: a, key: focusKey() };
            requestAnimationFrame(() => { if (!d.contains(document.activeElement))
                (d.querySelector('[autofocus]') || d.querySelector(FOCUSABLE))?.focus(); });
        }
        else if (d.hidden && opener[id]) {
            const o = opener[id];
            delete opener[id];
            if (o.el?.isConnected)
                o.el.focus({ preventScroll: true });
            else if (o.key)
                refocus(o.key);
        }
    }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab')
        return;
    const d = openDialog();
    if (!d)
        return;
    const f = [...d.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent || x === document.activeElement);
    if (!f.length)
        return;
    const first = f[0], last = f[f.length - 1];
    if (!d.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
    }
    else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    }
    else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
});
// ---------- move to stack ----------
function stackMenu(s, btn) {
    $('#stackmenu')?.remove();
    const keys = Object.keys(stacks).filter((k) => k !== s.st);
    const m = document.createElement('div');
    m.id = 'stackmenu';
    m.setAttribute('role', 'menu');
    m.setAttribute('aria-label', `Move ${s.t} to`);
    if (!keys.length && !s.st) {
        toast('There are no stacks yet. Drop this sheet on another to start one.');
        return;
    }
    m.innerHTML = keys.map((k) => `<button role="menuitem" data-to="${esc(k)}">${esc(stacks[k].name)} <small>${stacks[k].order.length}</small></button>`).join('')
        + `${s.st ? '<button role="menuitem" data-to="_out">Out of its stack</button>' : ''}`;
    document.body.appendChild(m);
    const r = btn.getBoundingClientRect();
    m.style.left = Math.min(innerWidth - m.offsetWidth - 8, Math.max(8, r.right - m.offsetWidth)) + 'px';
    m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6) + 'px';
    const items = [...m.querySelectorAll('button')];
    items[0].focus();
    const close = (back = true) => { m.remove(); removeEventListener('pointerdown', away, true); if (back)
        refocus({ id: String(s.id) }); };
    const away = (e) => { if (!m.contains(e.target))
        close(false); };
    addEventListener('pointerdown', away, true);
    m.onkeydown = (e) => {
        const i = items.indexOf(document.activeElement);
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close();
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            items[(i + 1) % items.length].focus();
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            items[(i - 1 + items.length) % items.length].focus();
        }
        if (e.key === 'Tab')
            close(false);
    };
    m.onclick = (e) => {
        const b = e.target.closest('[data-to]');
        if (!b)
            return;
        const before = snap(), to = b.dataset.to, from = s.st;
        pullFromStack(s);
        let msg;
        if (to === '_out') {
            const st = from ? stacks[from] : undefined;
            s.x = (st?.x ?? 40) + 210;
            s.y = (st?.y ?? 40) + 30;
            msg = `Took "${s.t}" out of its stack.`;
        }
        else {
            stacks[to].order.unshift(s.id);
            s.st = to;
            msg = `Moved "${s.t}" to "${stacks[to].name}".`;
        }
        cleanStacks();
        save();
        close(false);
        render();
        toast(msg, () => restore(before));
    };
}
// ---------- keyboard ----------
// Sheets and stacks take focus. Enter goes to a sheet or fans a stack out, M puts it on the mat,
// P peeks, Delete closes, and the arrow keys move to the nearest sheet that way.
function focusKey() {
    const a = document.activeElement;
    if (!a || !(view.contains(a) || $('#mat').contains(a)))
        return null;
    if (a.dataset.pile)
        return { pile: a.dataset.pile };
    if (a.classList.contains('sheet'))
        return { id: a.dataset.id, inMat: $('#mat').contains(a) };
    return null;
}
function refocus(fo) {
    const root = fo.inMat ? $('#mat') : view;
    const el = fo.pile ? root.querySelector(`[data-pile="${CSS.escape(fo.pile)}"]`) : root.querySelector(`.sheet[data-id="${fo.id}"][tabindex="0"]`);
    el?.focus({ preventScroll: true });
}
function nearest(from, key) {
    const box = from.closest('#mat') || view;
    const all = [...box.querySelectorAll('.pile[tabindex="0"],.sheet[tabindex="0"]')].filter((x) => x !== from && x.offsetParent);
    const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[key];
    let best = null, bd = Infinity;
    for (const c of all) {
        const r = c.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
        const along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1] + dy * dir[0]);
        if (along <= 4)
            continue;
        const d = along + across * 2;
        if (d < bd) {
            bd = d;
            best = c;
        }
    }
    return best;
}
document.addEventListener('keydown', (e) => {
    const el = e.target;
    if (!el.matches?.('.sheet[tabindex="0"],.pile[tabindex="0"]') || e.ctrlKey || e.metaKey)
        return;
    if (el.closest('.fitem') && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { // reorder inside a fanned stack
        e.preventDefault();
        e.stopPropagation();
        const st = stacks[fanK], id = +el.dataset.id, i = st.order.indexOf(id), j = i + (e.key === 'ArrowRight' ? 1 : -1);
        if (j < 0 || j >= st.order.length)
            return;
        [st.order[i], st.order[j]] = [st.order[j], st.order[i]];
        save();
        render();
        renderFan();
        $(`#strip .sheet[data-id="${id}"]`)?.focus();
        return;
    }
    if (e.key.startsWith('Arrow')) {
        const n = nearest(el, e.key);
        if (n) {
            e.preventDefault();
            e.stopPropagation();
            n.focus();
            n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        return;
    }
    const k = e.key.toLowerCase(), pile = el.dataset.pile;
    const press = (act) => el.querySelector(`.sheet[data-top] [data-act="${act}"],:scope>.acts [data-act="${act}"]`)?.click();
    if (e.key === 'Enter' || (e.key === ' ' && pile)) {
        e.preventDefault();
        if (pile)
            openFan(pile);
        else
            open(+el.dataset.id);
        return;
    }
    if (k === 'm') {
        e.preventDefault();
        if (pile)
            takeMat(pile === matStack ? null : pile);
        else
            press('mat');
        return;
    }
    if (k === 's') {
        e.preventDefault();
        press('stackto');
        return;
    }
    if (k === 'o' && pile) {
        e.preventDefault();
        pullTop(pile);
        return;
    }
    if ((k === 'p' || e.key === ' ') && !pile) {
        e.preventDefault();
        press('peek');
        return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !pile) {
        e.preventDefault();
        const n = nearest(el, 'ArrowRight') || nearest(el, 'ArrowLeft');
        press('close');
        n?.focus();
        return;
    }
}, true);
view.addEventListener('click', (e) => {
    const po = e.target.closest('[data-pullout]');
    if (po) {
        pullTop(po.dataset.pullout);
        return;
    }
    const tm = e.target.closest('[data-takemat]');
    if (tm) {
        takeMat(tm.dataset.takemat === matStack ? null : tm.dataset.takemat);
        return;
    }
    const l = e.target.closest('[data-lab]');
    if (l) {
        startRename(l.dataset.lab);
        return;
    }
    const es = e.target.closest('.ess .sheet');
    if (es) {
        open(+es.dataset.id);
        return;
    }
    if (mode !== 'grid' || e.target.closest('input,.rs'))
        return;
    const sh = e.target.closest('.sheet');
    if (sh)
        open(+sh.dataset.id);
});
// ---------- zoom ----------
// Pinch on a trackpad (the browser sends it as Ctrl + wheel), Ctrl/⌘ + scroll, the + − 0 keys,
// or the buttons. Zooms around the pointer (or the middle of the window) so what you're
// looking at stays put. Uses CSS zoom on #desk, so sheet positions stay in desk pixels.
api.storage.local.get('deskZoom').then((r) => { const z = +r?.deskZoom; if (z && z !== zoom) {
    zoom = Math.min(ZMAX, Math.max(ZMIN, z));
    if (mode === 'desk')
        render();
} }).catch(() => { });
function zoomTo(z, at) {
    z = Math.round(Math.min(ZMAX, Math.max(ZMIN, z)) * 100) / 100;
    const desk = $('#desk');
    if (mode !== 'desk' || !desk || z === zoom)
        return;
    const sc = cfg.deskPan ? view : document.scrollingElement;
    const v = cfg.deskPan ? view.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const px = (at?.x ?? v.left + v.width / 2) - v.left, py = (at?.y ?? v.top + v.height / 2) - v.top;
    const d = desk.getBoundingClientRect(), dl = d.left - v.left + sc.scrollLeft, dt = d.top - v.top + sc.scrollTop; // desk's corner in scroll coordinates
    const k = z / zoom, cx = sc.scrollLeft + px, cy = sc.scrollTop + py;
    zoom = z;
    desk.style.zoom = String(z);
    if (cfg.deskPan) {
        desk.style.width = Math.max(parseFloat(desk.style.width) || 0, view.clientWidth * 2 / z) + 'px';
        desk.style.minHeight = (view.clientHeight - 4) / z + 'px';
    }
    sc.scrollLeft = dl + (cx - dl) * k - px;
    sc.scrollTop = dt + (cy - dt) * k - py;
    const zr = $('#zreset');
    if (zr) {
        zr.textContent = Math.round(z * 100) + '%';
        zr.setAttribute('aria-label', `Zoom ${Math.round(z * 100)}%, press to reset`);
    }
    clearTimeout(zoomSaveT);
    zoomSaveT = setTimeout(() => api.storage.local.set({ deskZoom: zoom }), 400);
    clearTimeout(zoomRenderT);
    zoomRenderT = setTimeout(() => { if (!drag)
        render(); }, 400); // settle the desk size once the gesture ends
}
const zoomBy = (f, at) => zoomTo(zoom * f, at);
view.addEventListener('wheel', (e) => {
    if (mode !== 'desk' || !(e.ctrlKey || e.metaKey))
        return;
    if (!e.ctrlKey && e.target.closest('.pile'))
        return; // ⌘ + scroll over a stack flips it (below)
    e.preventDefault(); // or the browser zooms the whole page
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY; // lines / pages → pixels
    zoomBy(Math.min(1.25, Math.max(0.8, Math.exp(-dy * 0.01))), { x: e.clientX, y: e.clientY });
}, { passive: false });
document.addEventListener('keydown', (e) => {
    if (mode !== 'desk' || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,textarea,select,[contenteditable]') || openDialog())
        return;
    if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomBy(1.2);
    }
    else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomBy(1 / 1.2);
    }
    else if (e.key === '0') {
        e.preventDefault();
        zoomTo(1);
    }
});
// ⌘ (or Alt) + scroll over a stack flips which sheet is on top. Plain scroll moves the desk.
let acc = 0;
view.addEventListener('wheel', (e) => {
    if (mode !== 'desk' || e.ctrlKey || !(e.altKey || e.metaKey))
        return;
    const p = e.target.closest('.pile');
    if (!p || e.target.closest('input'))
        return;
    e.preventDefault();
    acc += e.deltaY;
    if (Math.abs(acc) < 40)
        return;
    const o = stacks[p.dataset.pile].order;
    if (acc > 0)
        o.push(o.shift());
    else
        o.unshift(o.pop());
    acc = 0;
    save();
    render();
}, { passive: false });
// dragging: a plain drag on a stack moves the whole stack; ⌘/Ctrl (or Alt) + drag takes just the top sheet
view.addEventListener('pointerdown', (e) => {
    if (mode !== 'desk' || e.button > 0 || e.target.closest('.acts,.lab,.pmat,input'))
        return;
    const hit = e.target.closest('#desk>.sheet,#desk>.pile');
    if (!hit) { // spread-out desk: drag an empty spot to move around
        if (!cfg.deskPan || !e.target.closest('#desk,.deskwrap'))
            return;
        const x0 = e.clientX, y0 = e.clientY, l0 = view.scrollLeft, t0 = view.scrollTop;
        document.body.classList.add('panning');
        const mv = (ev) => { view.scrollLeft = l0 - (ev.clientX - x0); view.scrollTop = t0 - (ev.clientY - y0); };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('panning'); };
        addEventListener('pointermove', mv);
        addEventListener('pointerup', up);
        e.preventDefault();
        return;
    }
    const pile = hit.dataset.pile, whole = !!(pile && !(e.metaKey || e.ctrlKey || e.altKey));
    const el = pile && !whole ? hit.querySelector('.sheet[data-top]') : hit, r = el.getBoundingClientRect();
    drag = { hit, el, pile, whole, id: pile && !whole ? stacks[pile].order[0] : +hit.dataset.id, dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moved: false };
    $('#desk').setPointerCapture(e.pointerId);
    e.preventDefault();
});
view.addEventListener('pointermove', (e) => {
    if (!drag)
        return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5)
        return;
    const desk = $('#desk'), d = desk.getBoundingClientRect(), el = drag.el;
    if (!drag.moved) {
        drag.moved = true;
        document.body.classList.add('drag');
        if (drag.pile && !drag.whole) {
            desk.appendChild(el);
            el.style.transform = `rotate(${(rnd() - 0.5) * 6}deg)`;
        }
        el.classList.add('dragging');
    }
    el.style.left = (e.clientX - drag.dx - d.left) / zoom + 'px';
    el.style.top = (e.clientY - drag.dy - d.top) / zoom + 'px'; // the rects are zoomed, left/top are not
    if (cfg.deskPan) { // carrying a sheet to an edge moves the desk along
        const v = view.getBoundingClientRect(), edge = 48, step = 14;
        if (e.clientX > v.right - edge)
            view.scrollLeft += step;
        else if (e.clientX < v.left + edge)
            view.scrollLeft -= step;
        if (e.clientY > v.bottom - edge)
            view.scrollTop += step;
        else if (e.clientY < v.top + edge)
            view.scrollTop -= step;
    }
    const overMat = overMatAt(e.clientX, e.clientY);
    $('#mat').classList.toggle('drop', overMat);
    const t = overMat ? null : dropTarget(e);
    if (t !== drag.tgt) { // a sheet must rest over another for a moment before it will stack
        document.querySelectorAll('.target').forEach((x) => x.classList.remove('target'));
        clearTimeout(drag.armT);
        drag.tgt = t;
        drag.armed = null;
        if (t) {
            const g = drag;
            g.armT = setTimeout(() => { if (drag === g && g.tgt === t) {
                g.armed = t;
                t.classList.add('target');
            } }, STACK_DELAY);
        }
    }
});
const STACK_DELAY = 400;
// target = whatever the dragged sheet overlaps most (at least 25% of it), else whatever is under the pointer
function dropTarget(e, g = drag) {
    const ok = (t) => t && t !== g.el && !(g.whole && t === g.hit), a = g.el.getBoundingClientRect();
    let best = null, bestA = 0;
    document.querySelectorAll('#desk>.sheet,#desk>.pile').forEach((c) => {
        if (!ok(c))
            return;
        const r = c.getBoundingClientRect(), w = Math.min(a.right, r.right) - Math.max(a.left, r.left), h = Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top);
        if (w > 0 && h > 0 && w * h > bestA) {
            bestA = w * h;
            best = c;
        }
    });
    if (bestA > a.width * a.height * 0.25)
        return best;
    const u = document.elementFromPoint(e.clientX, e.clientY), t = u && u.closest('#desk>.sheet,#desk>.pile');
    return ok(t) ? t : null;
}
view.addEventListener('pointerup', (e) => {
    if (!drag)
        return;
    const g = drag;
    drag = null;
    clearTimeout(g.armT);
    document.body.classList.remove('drag');
    $('#mat').classList.remove('drop');
    if (!g.moved) {
        if (g.pile)
            openFan(g.pile);
        else
            open(g.id);
        if (needSync) {
            needSync = false;
            syncSoon();
        }
        return;
    }
    document.querySelectorAll('.target').forEach((t) => t.classList.remove('target'));
    if (overMatAt(e.clientX, e.clientY)) { // dropped on the focus mat: put it (or the whole stack) on the mat, leave the desk as it was
        $('#mat').classList.remove('drop');
        if (g.whole)
            takeMat(g.pile);
        else
            matAdd([g.id]);
        render();
        if (needSync) {
            needSync = false;
            syncSoon();
        }
        return;
    }
    const t0 = dropTarget(e, g), t = t0 && t0 === g.armed ? t0 : null, x = parseFloat(g.el.style.left), y = parseFloat(g.el.style.top);
    const before = t ? snap() : null, what = g.whole ? stacks[g.pile]?.name : byId(g.id)?.t;
    if (g.whole) {
        const st = stacks[g.pile];
        if (t && t.dataset.pile && t.dataset.pile !== g.pile) {
            const to = stacks[t.dataset.pile];
            to.order = [...st.order, ...to.order];
            st.order.forEach((id) => (byId(id).st = t.dataset.pile));
            delete stacks[g.pile];
        }
        else if (t && !t.dataset.pile) {
            const s = byId(t.dataset.id);
            s.st = g.pile;
            st.order.push(s.id);
            st.x = x;
            st.y = y;
        }
        else {
            st.x = x;
            st.y = y;
        }
    }
    else {
        const s = byId(g.id);
        pullFromStack(s);
        if (t && t.dataset.pile) {
            s.st = t.dataset.pile;
            stacks[s.st].order.unshift(s.id);
        }
        else if (t) {
            const o = byId(t.dataset.id), k = 's' + Date.now();
            stacks[k] = { name: 'New stack', order: [s.id, o.id], x: o.x, y: o.y };
            s.st = o.st = k;
            pendingRename = k;
        }
        else {
            s.x = x;
            s.y = y;
            s.r = (rnd() - 0.5) * 6;
        }
    }
    cleanStacks();
    save();
    render();
    if (before) {
        const to = t.dataset.pile && stacks[t.dataset.pile]?.name, label = (what || 'that').slice(0, 40);
        toast(to ? `Stacked "${label}" into "${to}".` : g.whole ? `Added a sheet to "${label}".` : `Made a new stack with "${label}".`, () => restore(before));
    }
    if (needSync) {
        needSync = false;
        syncSoon();
    }
});
view.addEventListener('pointercancel', () => { if (drag)
    clearTimeout(drag.armT); drag = null; document.body.classList.remove('drag'); render(); });
// keep in step with the browser
for (const ev of ['onCreated', 'onRemoved', 'onActivated', 'onMoved', 'onAttached', 'onDetached'])
    api.tabs[ev]?.addListener(syncSoon);
api.tabs.onUpdated.addListener((id, ch) => { if (ch.title || ch.status === 'complete' || 'audible' in ch || ch.mutedInfo || 'discarded' in ch || ch.favIconUrl)
    syncSoon(); });
api.runtime.onMessage.addListener((m) => { if (m?.type === 'bite')
    syncSoon(); if (m?.type === 'open-focus')
    askFocus(); if (m?.type === 'desk-open')
    deskOpen(m); });
api.storage.onChanged?.addListener((ch) => {
    if (ch.settings) {
        cfg = withDefaults(ch.settings.newValue);
        applyLook();
    }
    if (ch.essSites) {
        essSites = ch.essSites.newValue || [];
        render();
    }
    if (ch.matStack) {
        matStack = ch.matStack.newValue || null;
        render();
        if (!$('#fan').hidden)
            renderFan();
    }
    if (ch.mat && !drag) {
        matIds = ch.mat.newValue || [];
        render();
        if (!$('#fan').hidden)
            renderFan();
    }
});
// ---------- focus mat ----------
const matSend = (msg) => api.runtime.sendMessage(msg).catch(() => { });
const overMatAt = (x, y) => { const r = $('#mat').getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
// Put sheets on the mat. While a stack owns the mat, they join that stack instead.
function matAdd(ids) {
    const st = matStack && stacks[matStack];
    if (!st) {
        matSend({ type: 'mat-add', ids });
        toast(ids.length > 1 ? `Put ${Math.min(ids.length, cfg.matSize)} sheets on the focus mat.` : `Put "${byId(ids[0])?.t}" on the focus mat.`);
        return;
    }
    ids.map(byId).filter(Boolean).forEach((s) => { if (s.st === matStack)
        return; pullFromStack(s); s.st = matStack; st.order.push(s.id); });
    cleanStacks();
    save();
    render();
    toast(ids.length > 1 ? `Added ${ids.length} sheets to "${st.name}" on your mat.` : `Added "${byId(ids[0])?.t}" to "${st.name}" on your mat.`);
}
// A stack takes the whole mat (key) or lets go (null).
async function takeMat(key) {
    await saveNow(); // the background reads the stack from storage
    matSend({ type: 'mat-stack', key });
    toast(key ? `"${stacks[key]?.name}" has the focus mat now. Only its sheets show until you let go.` : 'Let go of the focus mat. Your recent tabs are back on it.');
}
function renderMat() {
    const box = $('#mat'), items = matIds.map(byId).filter(Boolean), own = matStack && stacks[matStack];
    const count = own ? `${items.length}` : `${items.length}/${cfg.matSize}`;
    box.innerHTML = `<button class="mathandle" id="mathandle" aria-expanded="${box.classList.contains('open')}"><b>${own ? esc(own.name) : 'Focus mat'}</b><span>${count}</span></button>
    <div class="matpanel"><div class="mathead"><h2>${own ? esc(own.name) : 'Focus mat'} <small>${own ? `${items.length} sheets` : `${items.length} of ${cfg.matSize}`}</small></h2><button class="btn" id="matsleep" ${items.length ? '' : 'disabled'} title="Alt+Shift+S">Sleep all</button></div>
    ${own ? `<p class="mathelp">Only this stack is on your mat. Closed tabs aren't replaced, and sheets you add here join the stack.</p><button class="btn" id="matletgo">Let go of the mat</button>` : ''}
    <p class="mathelp">${canTuck && cfg.matOnlyTabs ? 'These are the tabs in your tab bar.' : 'Your working set.'} Drag a sheet here or press its mat button. ${own ? '' : 'Drag a stack here to give it the whole mat. '}Drag one out to take it off.</p>
    <div class="matlist">${items.map((s) => `<div class="matitem" data-mid="${s.id}">${sheet(s)}</div>`).join('') || '<p class="mathelp">Empty. Drop sheets here.</p>'}</div></div>`;
    $('#mathandle').onclick = () => { cfg.matOpen = box.classList.toggle('open'); saveSettings(api, cfg); renderMat(); };
    $('#matletgo')?.addEventListener('click', () => takeMat(null));
    $('#matsleep').onclick = () => { matSend({ type: 'mat-sleep' }); toast('Put the focus mat to sleep. Those tabs went back to the desk and the next ones took their place.'); };
}
// drag a sheet off the mat to take it off
$('#mat').addEventListener('pointerdown', (e) => {
    const it = e.target.closest('.matitem');
    if (!it || e.target.closest('.acts') || e.button > 0)
        return;
    const id = +it.dataset.mid, r = it.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY;
    let ghost = null;
    const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5)
            return;
        if (!ghost) {
            ghost = it.cloneNode(true);
            ghost.className = 'matghost';
            document.body.appendChild(ghost);
            it.style.opacity = '.3';
        }
        ghost.style.left = ev.clientX - dx + 'px';
        ghost.style.top = ev.clientY - dy + 'px';
    };
    const up = (ev) => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        if (!ghost) {
            open(id);
            return;
        }
        ghost.remove();
        it.style.opacity = '';
        if (!overMatAt(ev.clientX, ev.clientY)) {
            matSend({ type: 'mat-remove', id });
            toast(`Took "${byId(id)?.t}" off the focus mat.`);
        }
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    e.preventDefault();
});
// ---------- focus prompt (AI, build step 1) ----------
// "What's your focus today?" → the model proposes a stack → you tick sheets in or out →
// it becomes a stack on the desk and its top sheets go on the focus mat.
let focusRun = 0, lastFocus = '';
api.storage.local.get('focus').then((r) => (lastFocus = r?.focus?.text || '')).catch(() => { });
function openFocus() {
    const f = $('#focus');
    f.hidden = false;
    f.innerHTML = `<div class="fbox"><h2>What's your focus today?</h2><p class="fsub">I'll gather the sheets that go with it into one stack${cfg.aiOn ? '' : ', by matching its words to your tab titles and sites (turn on AI in Settings for smarter picks)'}.</p>
    <form id="fform"><input id="fq" class="fin" type="text" maxlength="200" placeholder="e.g. planning my trip" autocomplete="off" aria-label="Your focus">
    <div class="frow"><button class="btn go" type="submit">Find my sheets</button><button class="btn" type="button" data-fclose>Cancel</button></div></form></div>`;
    const i = $('#fq');
    i.value = lastFocus;
    i.focus();
    i.select();
    $('#fform').onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (v)
        runFocus(v); };
}
// From the toolbar icon's menu or Alt+Shift+F.
function askFocus() {
    closeFan();
    openFocus();
}
// From the address bar ("d focus …"): run it straight away for that text.
function focusFor(text) {
    closeFan();
    $('#focus').hidden = false;
    runFocus(text.slice(0, 200));
}
function closeFocus() { focusRun++; $('#focus').hidden = true; }
$('#focus').addEventListener('click', (e) => { if (e.target.id === 'focus' || e.target.closest('[data-fclose]'))
    closeFocus(); });
$('#focus').addEventListener('keydown', (e) => { if (e.key === 'Escape')
    closeFocus(); });
async function runFocus(focus, redo = {}) {
    const run = ++focusRun, f = $('#focus');
    const status = (m, err) => {
        if (run !== focusRun)
            return;
        f.innerHTML = `<div class="fbox"><h2>${esc(focus)}</h2><p class="fsub ${err ? 'ferr' : ''}">${esc(m)}</p><div class="frow">${err ? '<button class="btn go" id="fagain">Try again</button>' : ''}<button class="btn" data-fclose>${err ? 'Close' : 'Cancel'}</button></div></div>`;
        if (err)
            $('#fagain').onclick = () => runFocus(focus);
    };
    status(cfg.aiOn ? 'Collecting page text…' : 'Matching your sheets…');
    // Give the background a moment to read pages it hasn't seen yet; titles work without it.
    if (cfg.aiOn)
        await Promise.race([api.runtime.sendMessage({ type: 'texts' }).catch(() => { }), new Promise((r) => setTimeout(r, 4000))]);
    const texts = new Map((await allTexts().catch(() => [])).map((r) => [r.tabId, r]));
    const sheets = S.map((s) => { const r = texts.get(s.id); return { id: s.id, t: s.t, d: s.d, text: r && r.url === s.url ? r.text : '' }; });
    // With AI off, words decide. With AI on, the model decides, and obvious word matches it
    // skipped come back as "maybe related" so nothing plainly named after your focus goes missing.
    const words = localFocus(focus, sheets, redo);
    let res;
    try {
        res = cfg.aiOn ? mergeObvious(await focusStack(focus, sheets, { onStep: (m) => status(m), ...redo }), words) : words;
    }
    catch (e0) {
        const e = e0;
        status(e.message, true);
        if (e.detail) {
            const c = document.createElement('button');
            c.className = 'btn';
            c.textContent = 'Copy details';
            c.onclick = () => navigator.clipboard.writeText(e.detail).then(() => (c.textContent = 'Copied'));
            f.querySelector('.frow')?.appendChild(c);
        }
        return;
    }
    if (run !== focusRun)
        return;
    lastFocus = focus;
    api.storage.local.set({ focus: { text: focus, at: Date.now() } }); // for "where you left off" later
    res.no = redo.no || [];
    showPicks(focus, res, run);
}
function showPicks(focus, res, run) {
    const f = $('#focus');
    const row = (p) => { const s = byId(p.id); return s ? `<label class="fpick"><input type="checkbox" data-fid="${s.id}" ${p.keep ? 'checked' : ''}>${fav(s)}<span>${esc(s.t)}<small>${esc(s.d)}${s.st && stacks[s.st] ? ` · now in "${esc(stacks[s.st].name)}"` : ''}</small></span></label>` : ''; };
    const kept = res.picks.filter((p) => p.keep), rest = res.picks.filter((p) => !p.keep);
    f.innerHTML = `<div class="fbox"><h2>Your focus stack</h2>
    <input id="fname" class="fin" type="text" maxlength="40" value="${esc(res.name)}" aria-label="Stack name">
    <p class="fsub">${kept.length ? `${kept.length} sheet${kept.length > 1 ? 's' : ''} look${kept.length > 1 ? '' : 's'} like ${kept.length > 1 ? 'they belong' : 'it belongs'} to "${esc(focus)}". Untick any that don't.` : `Nothing clearly matched "${esc(focus)}". Tick any that belong.`}</p>
    <div class="flist">${kept.map(row).join('')}</div>
    ${rest.length ? `<h3>Maybe related</h3><div class="flist">${rest.map(row).join('')}</div>` : ''}
    <details class="fredo"><summary>Not quite right? Try again</summary>
      <input id="fhint" class="fin" type="text" maxlength="200" placeholder="Add a detail, e.g. only the application pages" aria-label="Add a detail for the next try">
      <p class="fsub">Sheets you untick are left out next time. Sheets you keep ticked stay in.</p>
      <button class="btn" id="fredo">Try again</button></details>
    <div class="frow"><button class="btn go" id="fmake">Make the stack</button><button class="btn" data-fclose>Cancel</button></div></div>`;
    $('#fredo').onclick = () => {
        const boxes = [...f.querySelectorAll('[data-fid]')], kept = new Set(res.picks.filter((p) => p.keep).map((p) => p.id));
        const yes = boxes.filter((c) => c.checked).map((c) => +c.dataset.fid);
        const no = [...(res.no || []), ...boxes.filter((c) => !c.checked && kept.has(+c.dataset.fid)).map((c) => +c.dataset.fid)];
        runFocus(focus, { yes, no, hint: $('#fhint').value.trim() });
    };
    $('#fmake').onclick = () => {
        if (run !== focusRun)
            return;
        const ids = [...f.querySelectorAll('[data-fid]:checked')].map((c) => +c.dataset.fid).filter((id) => byId(id));
        const name = $('#fname').value.trim().slice(0, 40) || focus.slice(0, 40);
        if (!ids.length) {
            toast('Tick at least one sheet.');
            return;
        }
        closeFocus();
        if (ids.length === 1) {
            matAdd(ids);
            return;
        }
        // Same focus again: refresh its stack instead of making a second one next to it.
        const same = Object.keys(stacks).find((key) => stacks[key].focus?.toLowerCase() === focus.toLowerCase());
        ids.forEach((id) => { if (byId(id).st !== same)
            pullFromStack(byId(id)); });
        cleanStacks();
        const k = same && stacks[same] ? same : 'f' + Date.now();
        if (k === same) {
            const st = stacks[k];
            st.order = [...ids, ...st.order.filter((id) => !ids.includes(id))];
            st.name = name;
            st.at = Date.now();
        }
        else {
            const [x, y] = freeSpot(ids);
            stacks[k] = { name, order: ids, x, y, focus, at: Date.now() };
        }
        f.querySelectorAll('[data-fid]').forEach((c) => { if (!c.checked)
            nudgeNo.add(+c.dataset.fid); }); // you said no to these already
        ids.forEach((id) => (byId(id).st = k));
        setMode('desk');
        takeMat(k).then(() => toast(`Made "${name}" with ${ids.length} sheets. It has your focus mat now.`));
    };
}
// ---------- keeping your focus together ----------
// While a Focus stack has the mat, tabs you open later that match its words get a one-line
// offer to join it. Nothing moves until you say so; "Not now" stops asking about those tabs.
const nudgeNo = new Set();
let nudgeKey = '';
function alignNudge() {
    const old = document.querySelector('.nudge');
    const st = matStack ? stacks[matStack] : null;
    if (!st?.focus || ONLY) {
        old?.remove();
        return;
    }
    const loose = S.filter((s) => !s.st && !nudgeNo.has(s.id) && !s.active && s.at > (st.at || 0)); // opened or visited since
    const fits = localFocus(st.focus, loose.map((s) => ({ id: s.id, t: s.t, d: s.d, text: '' }))).picks.filter((p) => p.keep).map((p) => p.id);
    const key = matStack + ':' + fits.join(',');
    if (!fits.length) {
        old?.remove();
        nudgeKey = '';
        return;
    }
    if (key === nudgeKey && old)
        return;
    nudgeKey = key;
    old?.remove();
    const bar = document.createElement('div');
    bar.className = 'consent nudge';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${fits.length === 1 ? `"${esc(byId(fits[0]).t.slice(0, 60))}" looks like it belongs` : `${fits.length} newer tabs look like they belong`} with your focus, <b>${esc(st.name)}</b>.</span><button class="btn go" id="nudgeyes">Add ${fits.length === 1 ? 'it' : 'them'}</button><button class="btn" id="nudgeno">Not now</button>`;
    document.querySelector('header').after(bar);
    $('#nudgeyes').onclick = async () => {
        const k = matStack;
        if (!k || !stacks[k]) {
            bar.remove();
            return;
        }
        fits.forEach((id) => { const sh = byId(id); if (sh && !sh.st) {
            stacks[k].order.push(id);
            sh.st = k;
        } });
        bar.remove();
        render();
        await saveNow();
        matSend({ type: 'mat-stack', key: k }); // the mat picks up the new sheets
        toast(`Added ${fits.length} to "${stacks[k].name}".`);
    };
    $('#nudgeno').onclick = () => { fits.forEach((id) => nudgeNo.add(id)); bar.remove(); };
}
// ---------- search ----------
function setQuery(v) { q = v.trim().toLowerCase(); render(); }
// What the address bar or the toolbar asked the desk to show (see openDesk in background.ts).
function deskOpen(o) {
    if (o.focus === true)
        askFocus();
    else if (o.focus)
        focusFor(o.focus);
    if (o.q) {
        $('#search').classList.add('open');
        $('#q').value = o.q;
        setQuery(o.q);
    }
    if (o.stack && stacks[o.stack])
        openFan(o.stack);
}
$('#searchbtn').onclick = () => { $('#search').classList.add('open'); $('#q').focus(); };
$('#q').oninput = (e) => setQuery(e.target.value);
$('#q').onkeydown = (e) => {
    if (e.key === 'Escape') {
        e.target.value = '';
        setQuery('');
        $('#search').classList.remove('open');
        e.target.blur();
    }
    if (e.key === 'Enter') {
        const m = byRecent().find(hit);
        if (m) {
            toast(`Opened "${m.t}".`);
            goTo(m.id);
        }
        else
            toast(`No sheet matches "${e.target.value}".`);
    }
};
document.addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.matches('input')) {
    e.preventDefault();
    $('#searchbtn').click();
} });
// AI is on but Firefox no longer has your OK (a reload or reinstall can drop it). Browsers only
// let an extension ask from a click, so show a bar with a button instead of asking on load.
async function checkConsent() {
    document.querySelector('.consent')?.remove();
    if (!needsDataConsent || !cfg.aiOn)
        return;
    const need = [];
    if (!(await hasDataConsent()))
        need.push(...AI_DATA);
    if (cfg.aiSearch && !(await hasSearchConsent()))
        need.push(...SEARCH_DATA);
    if (!need.length)
        return;
    const bar = document.createElement('div');
    bar.className = 'consent';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>AI is on, but Firefox needs your OK again to send page data to your model server.</span><button class="btn go">Allow</button><button class="btn">Turn AI off</button>';
    const [allow, off] = bar.querySelectorAll('button');
    allow.onclick = () => api.permissions.request({ data_collection: need }).catch(() => false).then((ok) => { if (ok) {
        bar.remove();
        toast('Thanks. AI features are back.');
    } });
    off.onclick = () => { cfg.aiOn = false; saveSettings(api, cfg); bar.remove(); render(); };
    document.querySelector('header').after(bar);
}
// First run: a three-step card (desk, mat, sleep). Shown once.
async function welcome() {
    const { welcomed } = await api.storage.local.get('welcomed');
    if (welcomed)
        return;
    const c = document.createElement('section');
    c.className = 'welcome';
    c.setAttribute('aria-label', 'Welcome');
    c.innerHTML = `<h2>Welcome to your desk</h2><ol>
    <li><b>The desk</b> holds every open tab as a sheet. Drop one sheet on another to make a stack.</li>
    <li><b>The focus mat</b> holds what you're working on now. ${canTuck ? 'Your tab bar shows only these.' : ''} Drag sheets onto it, or press a stack's mat button.</li>
    <li><b>Sleep</b> (moon) frees a tab's memory. A green dot means the tab is loaded; no dot means it's asleep.</li></ol>
    <button class="btn go" id="welcomeok">Got it</button>`;
    document.body.appendChild(c);
    $('#welcomeok').onclick = () => { c.remove(); api.storage.local.set({ welcomed: true }); };
    $('#welcomeok').focus({ preventScroll: true });
}
getSettings(api).then((s) => { cfg = s; applyLook(); $('#mat').classList.toggle('open', !!cfg.matOpen); })
    .then(() => sync(true))
    .then(() => {
    const u = new URLSearchParams(location.search), f = u.get('focus');
    if (ONLY) {
        if ($('#settings').hidden)
            toggleSettings();
        return;
    }
    if (location.search)
        history.replaceState(null, '', location.pathname);
    deskOpen({ focus: f === '1' ? true : f || undefined, q: u.get('q') || undefined, stack: u.get('stack') || undefined });
    if (u.has('settings') && $('#settings').hidden)
        toggleSettings();
})
    .then(() => { if (!ONLY)
    welcome(); })
    .then(() => checkConsent())
    .then(() => api.runtime.sendMessage({ type: 'backfill' }).catch(() => { }));
