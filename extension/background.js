// Captures a small "bite" (the top of the page) for each tab and stores it.
// Works in Firefox/Zen, Chrome-family browsers and Safari.
import { getBite, putBite, deleteBite, allBites, getText, putText, deleteText, allTexts, clearTexts, putVisit, clearVisits, stripVisits, recentVisits, trimVisits } from './db.js';
import { getSettings } from './settings.js';
import { cacheMap } from './trail.js';
import { api } from './env.js';
import { setupOmnibox } from './omnibox.js';
import { tuckMode as pickTuck } from './zen.js';
const W = 320, H = 240; // final bite size
const canCaptureAnyTab = typeof api.tabs.captureTab === 'function'; // Firefox / Zen only
// ---- Rust core (desk-core.wasm) ------------------------------------------
let core;
async function loadCore() {
    if (!core) {
        const bytes = await (await fetch(api.runtime.getURL('core.wasm'))).arrayBuffer();
        core = (await WebAssembly.instantiate(bytes, {})).instance.exports;
    }
    return core;
}
// ---- capture ---------------------------------------------------------------
const capturable = (url) => /^(https?|file):/.test(url || '');
// Returns { bmp, cropH } with the top of the page, or null if we can't get it right now.
async function grab(tab) {
    let info;
    try {
        [{ result: info }] = (await api.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => [window.scrollY, window.innerWidth, window.innerHeight],
        }));
    }
    catch {
        return null;
    } // restricted page (store, settings, PDF viewer…)
    const [scrollY, vw, vh] = info;
    const topH = Math.min(vh, Math.round((vw * H) / W));
    let dataUrl;
    try {
        if (canCaptureAnyTab) {
            // Firefox can capture the top of any loaded tab, even in the background,
            // and render it straight at ~2x bite size so the full-res image never exists.
            dataUrl = await api.tabs.captureTab(tab.id, {
                format: 'jpeg', quality: 80,
                rect: { x: 0, y: 0, width: vw, height: topH },
                scale: Math.min(1, (W * 2) / vw),
            });
        }
        else {
            // Chrome/Safari can only capture what's visible in the active tab.
            // Skip if the user has scrolled down, so the bite stays "the top of the page".
            if (!tab.active || scrollY > 40)
                return null;
            dataUrl = await api.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 80 });
        }
    }
    catch {
        return null;
    }
    const bmp = await createImageBitmap(await (await fetch(dataUrl)).blob());
    return { bmp, cropH: Math.min(bmp.height, Math.round((bmp.width * H) / W)) };
}
// ---- page text (AI only) ------------------------------------------------------
// A short snippet per page so the model knows what a sheet is about. Only kept while
// AI is on, only in this browser, and only sent to the model server you set.
const readable = (url) => /^https?:/.test(url || '');
async function saveText(tab) {
    if (!readable(tab.url) || tab.discarded || tab.id == null)
        return;
    const prev = await getText(tab.id).catch(() => null);
    if (prev && prev.url === tab.url && prev.title === tab.title)
        return;
    let text = '';
    try {
        [{ result: text }] = (await api.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => {
                const meta = (n) => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content || '';
                const desc = meta('description') || meta('og:description');
                const heads = [...document.querySelectorAll('h1,h2')].slice(0, 4).map((e) => e.innerText.trim()).filter(Boolean).join(' · ');
                const main = document.querySelector('main,article,[role=main]') || document.body;
                const body = (main?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 700);
                return [desc, heads, body].filter(Boolean).join('\n').slice(0, 1000);
            },
        }));
    }
    catch {
        return;
    } // restricted page
    await putText({ tabId: tab.id, url: tab.url, title: tab.title || '', text: String(text || ''), at: Date.now() });
}
let textQ = Promise.resolve();
async function backfillTexts() {
    if (!(await getSettings(api)).aiOn)
        return;
    const have = new Map((await allTexts().catch(() => [])).map((r) => [r.tabId, r]));
    for (const t of await api.tabs.query({})) {
        const r = have.get(t.id);
        if (!t.discarded && readable(t.url) && (!r || r.url !== t.url))
            textQ = textQ.then(() => saveText(t)).catch(() => { });
    }
    return textQ;
}
// ---- trail (on unless turned off; works without AI) ---------------------------------
// Logs the pages you actually read (20 s or more in front of you) and where you came
// from, for the new tab page. Only kept on this computer. Page snippets are added
// only while AI is on.
// `cur` is the page in front of you right now. It's kept in session storage because
// the background can be unloaded between events.
const MIN_DWELL = 20000;
const sess = api.storage.session ?? null;
let cur = null;
const getCur = async () => cur ?? (sess ? (await sess.get('trailCur')).trailCur ?? null : null);
const setCur = (c) => { cur = c; return sess?.set({ trailCur: c }); };
let trailQ = Promise.resolve();
// Close the current page's visit (log it if it was read) and start the next one.
// next: { tabId, url, title, from, via } or null (browser lost focus).
function trailStep(next) {
    trailQ = trailQ.then(async () => {
        const prev = await getCur(), now = Date.now();
        if (prev && !(next && prev.tabId === next.tabId && prev.url === next.url)) {
            const dwell = now - (prev.start ?? now);
            if (dwell >= MIN_DWELL && readable(prev.url) && (await getSettings(api)).trail) {
                const [last] = await recentVisits(1);
                if (last && last.url === prev.url && now - (last.at + last.dwell) < 5 * 60000) { // came straight back: same visit
                    last.dwell += dwell;
                    await putVisit(last);
                }
                else {
                    const t = await getText(prev.tabId).catch(() => null);
                    let d = '';
                    try {
                        d = new URL(prev.url).hostname.replace(/^www\./, '');
                    }
                    catch { }
                    await putVisit({ url: prev.url, title: prev.title, d, text: t?.url === prev.url ? t.text.slice(0, 500) : '', at: prev.start ?? now, dwell, from: prev.from || '', via: (prev.via || '') });
                    await trimVisits();
                }
                mapSoon(); // new reading: refresh the map shortly
            }
        }
        else if (prev && next)
            return; // same page: keep its start time
        await setCur(next ? { ...next, start: now } : null);
    }).catch((e) => console.warn('trail', e));
}
const fresh = new Set(); // tabs created but not visited yet
async function trailTo(tab, via) {
    if (!tab || tab.incognito || tab.id == null)
        return;
    const prev = await getCur();
    let from = prev?.url || '';
    if (via === 'switched' && fresh.has(tab.id)) {
        // First visit to a tab opened from another one: it came from that page.
        fresh.delete(tab.id);
        const opener = tab.openerTabId != null ? await api.tabs.get(tab.openerTabId).catch(() => null) : null;
        if (opener) {
            from = opener.url || '';
            via = 'opened';
        }
    }
    if (!readable(from) || from === tab.url)
        from = ''; // came from a new tab page, the desk, etc.
    trailStep({ tabId: tab.id, url: tab.url || '', title: tab.title || '', from, via });
}
async function capture(tabId) {
    const tab = await api.tabs.get(tabId).catch(() => null);
    if (!tab || tab.discarded || !capturable(tab.url))
        return;
    if ((await getSettings(api)).aiOn)
        await saveText(tab).catch(() => { });
    const shot = await grab(tab);
    if (!shot)
        return;
    // Stage 1: the browser's scaler cuts the top of the page to 2x the bite size.
    const c1 = new OffscreenCanvas(W * 2, H * 2), x1 = c1.getContext('2d');
    x1.imageSmoothingQuality = 'high';
    x1.drawImage(shot.bmp, 0, 0, shot.bmp.width, shot.cropH, 0, 0, W * 2, H * 2);
    shot.bmp.close();
    const src = x1.getImageData(0, 0, W * 2, H * 2).data;
    // Stage 2: Rust box-filters to the final size and fingerprints it.
    const k = await loadCore();
    const n1 = src.length, n2 = W * H * 4;
    const p1 = k.alloc(n1), p2 = k.alloc(n2);
    new Uint8Array(k.memory.buffer, p1, n1).set(src);
    k.downscale(p1, W * 2, H * 2, p2, W, H);
    const hash = k.dhash(p2, W, H);
    const pixels = new Uint8ClampedArray(k.memory.buffer.slice(p2, p2 + n2));
    k.dealloc(p1, n1);
    k.dealloc(p2, n2);
    const prev = await getBite(tabId);
    if (prev && prev.url === tab.url && k.hamming(prev.hash, hash) <= 2)
        return; // looks the same: don't rewrite
    const c2 = new OffscreenCanvas(W, H);
    c2.getContext('2d').putImageData(new ImageData(pixels, W, H), 0, 0);
    let blob = await c2.convertToBlob({ type: 'image/webp', quality: 0.6 });
    if (blob.type !== 'image/webp')
        blob = await c2.convertToBlob({ type: 'image/jpeg', quality: 0.7 }); // Safari
    await putBite({ tabId, url: tab.url || '', title: tab.title || '', hash, blob, at: Date.now() });
    api.runtime.sendMessage({ type: 'bite', tabId }).catch(() => { }); // desk page may not be open
}
// One capture at a time, and not more than ~2 a second (Chrome's limit).
const timers = new Map();
let queue = Promise.resolve();
function schedule(tabId, ms = 700) {
    clearTimeout(timers.get(tabId));
    timers.set(tabId, setTimeout(() => {
        timers.delete(tabId);
        queue = queue.then(() => capture(tabId)).catch(() => { }).then(() => new Promise((r) => setTimeout(r, 550)));
    }, ms));
}
// Firefox/Zen: fill in bites for loaded tabs we've never captured.
async function backfill() {
    if (!canCaptureAnyTab)
        return;
    const have = new Set((await allBites()).map((b) => b.tabId));
    for (const t of await api.tabs.query({})) {
        if (t.id != null && !have.has(t.id) && !t.discarded && capturable(t.url))
            schedule(t.id, 50);
    }
}
// ---- Focus mat -----------------------------------------------------------------
// The mat is an ordered list of tab ids (most recent first), at most `matSize` long.
// Visiting or opening a tab puts it on the mat; the oldest falls off onto the desk.
// You can also add/remove sheets from the desk page, or "sleep all" to clear it.
// On Firefox/Zen the tab bar shows only the mat (tabs.hide). We only ever hide tabs
// that were visible and only show tabs *we* hid, so Zen workspaces are never touched.
const canHide = typeof api.tabs.hide === 'function';
// Chrome can't hide tabs but has tab groups: there the off-mat tabs always go into the "Desk" group.
const canGroup = typeof api.tabs.group === 'function' && !!api.tabGroups;
const deskUrl = () => api.runtime.getURL('desk.html');
// Tabs inside a Zen folder or split view are left alone: hiding them leaves an empty box
// (the group container) in Zen's tab bar.
// Our own "Desk" folders (one per window) don't count: they're where off-mat tabs wait in Zen.
let deskGroups = new Set();
const groupsReady = api.storage.local.get('deskGroups').then((r) => { for (const id of r.deskGroups || [])
    deskGroups.add(id); }, () => { });
const grouped = (t) => t.groupId != null && t.groupId !== -1 && !deskGroups.has(t.groupId);
// How off-mat tabs leave the tab bar: hidden where the browser can (Firefox, Zen), a collapsed
// "Desk" folder (tab group) where it can't (Chrome) or when picked in settings. See zen.ts.
async function tuckMode(cfg) {
    return pickTuck(cfg.tabBarHow, { hide: canHide, group: canGroup });
}
const matEligible = (t) => !!t && !t.pinned && !grouped(t) && t.url !== deskUrl();
let matQ = Promise.resolve();
// A stack can own the mat (`matStack` = its key). Then the mat is exactly that stack's
// sheets, in stack order, with no size limit and no refilling from recent tabs: you
// chose this set, so nothing else sneaks in. Visiting another tab still shows it while
// you're on it. The stack lets go when you release it or the stack disappears.
async function stackMat(key, tabs, cfg) {
    const alive = new Map(tabs.map((t) => [t.id, t]));
    const { desk, matOut = [] } = await api.storage.local.get(['desk', 'matOut']);
    const st = desk?.stacks?.[key];
    if (!st) {
        await api.storage.local.set({ matStack: null });
        return null;
    } // stack is gone: back to normal
    const out = new Set(matOut);
    return st.order.filter((id) => matEligible(alive.get(id)) && !out.has(id));
}
// gone: a tab that is closing. Firefox still lists it in tabs.query() during onRemoved,
// which kept the mat from refilling until the next tab switch.
function matUpdate(change = null, gone) {
    matQ = matQ.then(async () => {
        await groupsReady;
        const cfg = await getSettings(api);
        const tabs = (await api.tabs.query({})).filter((t) => t.id !== gone);
        const alive = new Map(tabs.map((t) => [t.id, t]));
        const { matStack } = await api.storage.local.get('matStack');
        if (matStack) {
            const mat = await stackMat(matStack, tabs, cfg);
            if (mat) {
                await api.storage.local.set({ mat });
                await applyHide(mat, tabs, cfg);
                return;
            }
        }
        let { mat } = (await api.storage.local.get('mat'));
        if (!Array.isArray(mat)) { // first run: seed with the most recent visible tabs
            mat = tabs.filter((t) => matEligible(t) && !t.hidden).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0)).map((t) => t.id);
        }
        mat = mat.filter((id) => matEligible(alive.get(id)));
        mat = [...new Set(change ? change(mat, alive) : mat)].filter((id) => matEligible(alive.get(id))).slice(0, cfg.matSize);
        if (cfg.matFull && mat.length < cfg.matSize) {
            // Keep the mat full: pull in the next most recent tabs. Skip tabs you took off by hand
            // (until you visit them again) and tabs hidden by someone else (other Zen workspaces).
            const { matOut = [], peekHidden = [] } = await api.storage.local.get(['matOut', 'peekHidden']);
            const out = new Set(matOut), ours = new Set(peekHidden), on = new Set(mat);
            const next = tabs.filter((t) => matEligible(t) && !on.has(t.id) && !out.has(t.id) && !(t.hidden && !ours.has(t.id)))
                .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
            for (const t of next) {
                if (mat.length >= cfg.matSize)
                    break;
                mat.push(t.id);
            }
        }
        await api.storage.local.set({ mat });
        await applyHide(mat, tabs, cfg);
    }).catch((e) => console.warn('focus mat', e));
    return matQ;
}
const toFront = (id) => (m) => [id, ...m.filter((x) => x !== id)];
// Tabs taken off the mat by hand stay off until you visit them again.
async function markOut(id, out = true) {
    const { matOut = [] } = await api.storage.local.get('matOut');
    const set = new Set(matOut);
    out ? set.add(id) : set.delete(id);
    await api.storage.local.set({ matOut: [...set].slice(-200) });
}
async function applyHide(mat, tabs, cfg) {
    const how = await tuckMode(cfg);
    if (how === 'none')
        return; // Safari: the mat is a list on the desk only
    if (how === 'folder')
        return applyFolder(mat, tabs, cfg);
    await untuckAll(tabs);
    const { peekHidden = [] } = await api.storage.local.get('peekHidden');
    const ours = new Set(peekHidden.filter((id) => tabs.some((t) => t.id === id)));
    const keepSet = new Set(mat);
    const show = [], hide = [];
    for (const t of tabs) {
        if (!matEligible(t)) {
            if (t.id != null && ours.has(t.id))
                show.push(t.id);
            continue;
        }
        if (t.hidden && !ours.has(t.id))
            continue; // hidden by someone else (e.g. another Zen workspace)
        const keep = !cfg.matOnlyTabs || keepSet.has(t.id) || t.active || t.audible;
        if (keep && ours.has(t.id))
            show.push(t.id);
        if (!keep && !t.hidden)
            hide.push(t.id);
    }
    if (show.length) {
        await api.tabs.show(show).catch(() => { });
        show.forEach((id) => ours.delete(id));
    }
    if (hide.length) {
        const done = await api.tabs.hide(hide).catch(() => []);
        (done || []).forEach((id) => ours.add(id));
    }
    await api.storage.local.set({ peekHidden: [...ours] });
}
// Folder mode: off-mat tabs go into a collapsed "Desk" folder per window; mat tabs come out.
async function applyFolder(mat, tabs, cfg) {
    const { peekHidden = [] } = await api.storage.local.get('peekHidden');
    if (peekHidden.length && canHide) {
        await api.tabs.show(peekHidden).catch(() => { });
        await api.storage.local.set({ peekHidden: [] });
    }
    const keepSet = new Set(mat), byWin = new Map();
    for (const t of tabs) {
        if (t.id == null || t.windowId == null || t.pinned || grouped(t) || t.url === deskUrl())
            continue; // user folders, split views, pinned: left alone
        const keep = !cfg.matOnlyTabs || keepSet.has(t.id) || t.active || t.audible;
        const w = byWin.get(t.windowId) || byWin.set(t.windowId, { tuck: [], out: [] }).get(t.windowId);
        const inDesk = deskGroups.has(t.groupId);
        if (!keep && !inDesk)
            w.tuck.push(t.id);
        if (keep && inDesk)
            w.out.push(t.id);
    }
    const groups = await api.tabGroups.query({}).catch(() => []);
    const live = new Map(groups.filter((g) => deskGroups.has(g.id)).map((g) => [g.windowId, g.id]));
    for (const [win, w] of byWin) {
        if (w.out.length)
            await api.tabs.ungroup(w.out).catch(() => { });
        if (!w.tuck.length)
            continue;
        const gid = await api.tabs.group(live.has(win) ? { tabIds: w.tuck, groupId: live.get(win) } : { tabIds: w.tuck, createProperties: { windowId: win } }).catch((e) => { console.warn('desk folder', e); return null; });
        if (gid == null)
            continue;
        if (!live.has(win)) {
            live.set(win, gid);
            await api.tabGroups.update(gid, { title: 'Desk', color: 'green' }).catch(() => { });
        }
        await api.tabGroups.update(gid, { collapsed: true }).catch(() => { });
    }
    deskGroups = new Set(live.values());
    await api.storage.local.set({ deskGroups: [...deskGroups] });
}
// Back to plain hiding (or tucking turned off): empty our folders.
async function untuckAll(tabs) {
    if (!deskGroups.size || !api.tabs.ungroup)
        return;
    const ids = tabs.filter((t) => deskGroups.has(t.groupId)).map((t) => t.id);
    if (ids.length)
        await api.tabs.ungroup(ids).catch(() => { });
    deskGroups = new Set();
    await api.storage.local.set({ deskGroups: [] });
}
// Sleep everything on the mat except the tab you're on. Sleeping sends a tab back to the
// desk, and the next most recent tabs take their places (if "keep the mat full" is on).
async function sleepMat() {
    if (!api.tabs.discard)
        return;
    const { mat = [] } = (await api.storage.local.get('mat'));
    const tabs = await api.tabs.query({});
    const active = new Set(tabs.filter((t) => t.active).map((t) => t.id));
    const slept = mat.filter((id) => !active.has(id));
    for (const id of slept) {
        await markOut(id);
        await api.tabs.discard(id).catch(() => { });
    }
    await matUpdate((m) => m.filter((id) => !slept.includes(id)));
}
// Sleep one tab. If it's the tab you're on, jump to the next tab on the mat first
// (browsers can't put the active tab to sleep).
async function sleepTab(tab) {
    if (!api.tabs.discard || !tab || tab.id == null)
        return;
    const tabId = tab.id;
    if (tab.active) {
        const { mat = [] } = (await api.storage.local.get('mat'));
        const tabs = await api.tabs.query({ windowId: tab.windowId });
        const ids = new Set(tabs.map((t) => t.id));
        const nextId = mat.find((id) => id !== tab.id && ids.has(id))
            ?? tabs.filter((t) => t.id !== tab.id && !t.hidden).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0]?.id;
        if (nextId == null)
            return;
        await markOut(tabId); // before switching, so onActivated's refill doesn't pick it
        await api.tabs.update(nextId, { active: true });
    }
    await markOut(tabId);
    await api.tabs.discard(tabId).catch(() => { });
    await matUpdate((m) => m.filter((id) => id !== tabId)); // back to the desk; the next tab fills in
}
// Right-click a tab in the tab bar → "Sleep tab" (Firefox/Zen; Chrome has no tab context menu).
// Chrome calls it contextMenus and only gets the toolbar icon's "Set my focus…".
const tabMenus = !!api.menus;
const menus = api.menus ?? api.contextMenus;
function setupMenus() {
    if (!menus)
        return;
    menus.removeAll().then(() => {
        if (tabMenus) {
            menus.create({ id: 'sleep-tab', title: 'Sleep tab', contexts: ['tab'] });
            menus.create({ id: 'off-mat', title: 'Take off focus mat', contexts: ['tab'] });
        }
        menus.create({ id: 'focus', title: '✦ Set my focus…', contexts: ['action'] }); // right-click the toolbar icon
    }).catch(() => { });
}
menus?.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === 'sleep-tab')
        sleepTab(tab);
    if (info.menuItemId === 'focus')
        openDesk({ focus: true });
    if (info.menuItemId === 'off-mat' && tab?.id != null) {
        const id0 = tab.id;
        await markOut(id0);
        matUpdate((m) => m.filter((id) => id !== id0));
    }
});
// ---- events ------------------------------------------------------------------
api.tabs.onActivated.addListener(({ tabId }) => { api.tabs.get(tabId).then((t) => trailTo(t, 'switched')).catch(() => { }); schedule(tabId); markOut(tabId, false).then(() => matUpdate(toFront(tabId))); });
api.tabs.onCreated.addListener((t) => { if (t.id == null)
    return; fresh.add(t.id); matUpdate(toFront(t.id)); });
api.tabs.onRemoved.addListener((tabId) => matUpdate(null, tabId));
api.storage.onChanged.addListener((ch) => {
    if (ch.mat || ch.matStack)
        mapSoon(20000); // what you're focused on changed: refresh new-page suggestions
    if (ch.matStack)
        return void matUpdate(); // a stack took or left the mat
    if (ch.desk && !ch.settings) { // stack sheets may have changed: only matters while a stack owns the mat
        api.storage.local.get('matStack').then((r) => r.matStack && matUpdate());
        return;
    }
    if (!ch.settings)
        return;
    matUpdate();
    const was = !!ch.settings.oldValue?.aiOn, on = !!ch.settings.newValue?.aiOn;
    if (on && !was) {
        backfillTexts();
        mapSoon(60000);
    }
    if (ch.settings.newValue?.aiSearch && !ch.settings.oldValue?.aiSearch)
        mapSoon(5000);
    if (!on && was) {
        clearTexts().catch(() => { });
        stripVisits().catch(() => { });
        api.storage.local.remove('mapCache');
    } // turning AI off forgets page text, also inside the trail
    const trailWas = ch.settings.oldValue?.trail ?? true, trailOn = ch.settings.newValue?.trail ?? true;
    if (!trailOn && trailWas) {
        clearVisits().catch(() => { });
        setCur(null);
        api.storage.local.remove('mapCache');
    } // turning the trail off forgets it
});
api.runtime.onStartup?.addListener(() => { setupMenus(); matUpdate(); });
api.runtime.onInstalled?.addListener(() => { setupMenus(); matUpdate(); });
api.tabs.onUpdated.addListener((tabId, change, tab) => {
    if (change.url && tab.active)
        trailTo(tab, 'link'); // followed a link (or typed an address) in the tab you're on
    if (change.title && tab.active)
        getCur().then((c) => { if (c && c.tabId === tabId && c.url === tab.url)
            setCur({ ...c, title: tab.title || '' }); });
    if (change.status === 'complete' && (tab.active || canCaptureAnyTab))
        schedule(tabId, 900);
});
api.tabs.onRemoved.addListener((tabId) => { deleteBite(tabId).catch(() => { }); deleteText(tabId).catch(() => { }); });
// Opens (or switches to) the desk. focus: true shows the "What's your focus today?" box,
// focus: 'text' runs it for that text, q searches the desk, stack fans that stack out.
async function openDesk(o = {}) {
    const url = api.runtime.getURL('desk.html');
    const existing = (await api.tabs.query({})).find((t) => (t.url || '').startsWith(url));
    if (existing) {
        await api.tabs.update(existing.id, { active: true });
        await api.windows.update(existing.windowId, { focused: true });
        if (o.focus || o.q || o.stack)
            api.runtime.sendMessage({ type: 'desk-open', ...o }).catch(() => { });
    }
    else {
        const p = new URLSearchParams();
        if (o.focus)
            p.set('focus', o.focus === true ? '1' : o.focus);
        if (o.q)
            p.set('q', o.q);
        if (o.stack)
            p.set('stack', o.stack);
        await api.tabs.create({ url: p.size ? `${url}?${p}` : url });
    }
}
api.action.onClicked.addListener(() => openDesk());
setupOmnibox(openDesk);
api.commands?.onCommand.addListener((cmd) => {
    if (cmd === 'open-desk')
        openDesk();
    if (cmd === 'focus')
        openDesk({ focus: true });
    if (cmd === 'sleep-mat')
        sleepMat();
    if (cmd === 'sleep-tab')
        api.tabs.query({ active: true, currentWindow: true }).then(([t]) => sleepTab(t));
});
api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type === 'add-key') {
        addKey(msg, sender).then(sendResponse);
        return true;
    } // sendResponse: Chrome ignores returned promises
    if (msg?.type === 'backfill') {
        backfill();
        backfillTexts();
    }
    if (msg?.type === 'map-refresh')
        mapSoon(2000); // a new tab used the cached map: refresh it for the next one
    if (msg?.type === 'texts') {
        backfillTexts().then(() => sendResponse(true));
        return true;
    } // desk waits for fresh text before a focus run
    if (msg?.type === 'mat-add')
        matUpdate((m) => [...[].concat(msg.ids).reverse().reduce((acc, id) => [id, ...acc.filter((x) => x !== id)], m)]);
    if (msg?.type === 'mat-remove')
        markOut(msg.id).then(() => matUpdate((m) => m.filter((id) => id !== msg.id)));
    if (msg?.type === 'mat-sleep')
        sleepMat();
    if (msg?.type === 'mat-stack') {
        // Taking the mat: forget "taken off by hand" for this stack's sheets so they all show.
        api.storage.local.get(['matOut', 'desk']).then(({ matOut = [], desk }) => {
            const ids = new Set(desk?.stacks?.[msg.key]?.order || []);
            return api.storage.local.set({ matOut: matOut.filter((id) => !ids.has(id)), matStack: msg.key || null });
        });
    }
    if (msg?.type === 'sleep-tab')
        api.tabs.get(msg.id).then(sleepTab).catch(() => { });
    // The new tab page's focus bar: gather the sheets for this focus on the desk.
    if (msg?.type === 'open-desk' && sender.url?.startsWith(api.runtime.getURL('')))
        openDesk({ focus: typeof msg.focus === 'string' ? msg.focus.slice(0, 200) : undefined, q: typeof msg.q === 'string' ? msg.q.slice(0, 200) : undefined });
});
// "Add to Einstein's Desk" on the beta key page (claim.js). Only that page may hand us a key,
// and only for a model server on cloudstructured.com. AI stays off: in Firefox, turning it on
// asks for data consent, which has to come from a click in Settings.
const KEY_PAGE = 'https://cloudstructured.com/einsteinsdesk/claim/';
async function addKey(msg, sender) {
    try {
        if (sender?.id !== api.runtime.id || !String(sender?.url || '').startsWith(KEY_PAGE))
            return { ok: false, error: 'wrong page' };
        const host = String(msg.server || '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
        if (!/^([a-z0-9-]+\.)*cloudstructured\.com$/i.test(host))
            return { ok: false, error: 'unknown server' };
        const id = String(msg.id || '').trim(), secret = String(msg.secret || '').trim();
        if (!id || !secret || id.length > 200 || secret.length > 200)
            return { ok: false, error: 'missing key' };
        const { settings } = await api.storage.local.get('settings');
        await api.storage.local.set({ settings: { ...(settings || {}), aiEndpoint: `https://${host}`, aiKeyId: id, aiKeySecret: secret } });
        return { ok: true };
    }
    catch (e) {
        return { ok: false, error: e.message };
    }
}
// Leaving the browser ends the current visit; coming back starts one on the active tab.
api.windows?.onFocusChanged?.addListener((wid) => {
    if (wid === api.windows.WINDOW_ID_NONE) {
        trailStep(null);
        return;
    }
    api.tabs.query({ active: true, windowId: wid }).then(([t]) => t && trailTo(t, 'switched')).catch(() => { });
});
// ---- background map (AI only) ------------------------------------------------------
// Keeps the new tab page's suggestions ready: every 5 minutes, and ~30 s after you finish
// reading a page, new visits go to the model server in one batch for embeddings (through
// ai.js, so the AI switch and Firefox's data consent still decide), the map is rebuilt
// and cached. With AI off this does nothing; the new tab page uses the plain trail.
let mapping = false, mapT;
async function mapNow() {
    if (mapping)
        return;
    const cfg = await getSettings(api);
    if (!cfg.aiOn || !cfg.trail)
        return;
    mapping = true;
    try {
        await cacheMap();
    }
    catch (e) {
        console.warn('background map', e.message);
    }
    finally {
        mapping = false;
    }
}
function mapSoon(ms = 30000) { clearTimeout(mapT); mapT = setTimeout(mapNow, ms); }
api.alarms?.create('map', { periodInMinutes: 5 });
api.alarms?.onAlarm.addListener((a) => { if (a.name === 'map')
    mapNow(); });
