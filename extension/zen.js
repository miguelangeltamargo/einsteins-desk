export const isZen = (i) => !!i && (!!i.zen || /zen/i.test(i.name || '') || /zen/i.test(i.vendor || ''));
export const zenVersion = (i) => !isZen(i) ? '' : i.zen?.version || i.version || '';
// Zen 1.26b draws tabs that extensions hid (dimmed, can't be clicked) and also draws the tabs
// of collapsed tab groups, so neither hiding nor a collapsed "Desk" folder clears the sidebar.
// Fixed upstream right after it (zen-browser/desktop#17213); until people update, a one-line
// userChrome.css rule (ZEN_CSS) clears them. Checked in a real Zen 1.26b.
export const zenDrawsHidden = (i) => /^1\.26b$/i.test(zenVersion(i));
export const ZEN_CSS = '/* Einstein\'s Desk: hide tabs that are off your focus mat (Zen 1.26b shows them) */\n#tabbrowser-tabs .tabbrowser-tab[hidden] { display: none !important; }\n';
export function tuckMode(how, can) {
    if (!can.hide && !can.group)
        return 'none'; // Safari: the mat is a list on the desk only
    if (!can.hide)
        return 'folder';
    if (how === 'folder' && can.group)
        return 'folder';
    return 'hide';
}
let info = null;
// runtime.getBrowserInfo is Firefox-only; Chrome and Safari get null.
export const browserInfo = (rt) => (info ??= rt.getBrowserInfo ? rt.getBrowserInfo().catch(() => null) : Promise.resolve(null));
