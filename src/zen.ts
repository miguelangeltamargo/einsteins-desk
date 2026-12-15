// Telling Zen apart from Firefox, and how off-mat tabs leave the tab bar there.
// Zen 1.26b answers runtime.getBrowserInfo() with name "Firefox" and an extra `zen: { version }`,
// so checking the name alone thinks Zen is Firefox. Older Zen builds said "Zen".
export interface BrowserInfo { name?: string; vendor?: string; version?: string; zen?: { version?: string } }

export const isZen = (i?: BrowserInfo | null): boolean => !!i && (!!i.zen || /zen/i.test(i.name || '') || /zen/i.test(i.vendor || ''));
export const zenVersion = (i?: BrowserInfo | null): string => !isZen(i) ? '' : i!.zen?.version || i!.version || '';

// Zen 1.26b draws tabs that extensions hid (dimmed, can't be clicked) and also draws the tabs
// of collapsed tab groups, so neither hiding nor a collapsed "Desk" folder clears the sidebar.
// Fixed upstream right after it (zen-browser/desktop#17213); until people update, a one-line
// userChrome.css rule (ZEN_CSS) clears them. Checked in a real Zen 1.26b.
export const zenDrawsHidden = (i?: BrowserInfo | null): boolean => /^1\.26b$/i.test(zenVersion(i));
export const ZEN_CSS = '/* Einstein\'s Desk: hide tabs that are off your focus mat (Zen 1.26b shows them) */\n#tabbrowser-tabs .tabbrowser-tab[hidden] { display: none !important; }\n';

// How off-mat tabs leave the tab bar. 'auto' hides them wherever the browser can (Firefox, Zen)
// and uses a collapsed "Desk" tab group where it can't (Chrome). A folder can be picked by hand.
export type TabBarHow = 'auto' | 'hide' | 'folder';
export function tuckMode(how: string, can: { hide: boolean; group: boolean }): 'hide' | 'folder' | 'none' {
  if (!can.hide && !can.group) return 'none'; // Safari: the mat is a list on the desk only
  if (!can.hide) return 'folder';
  if (how === 'folder' && can.group) return 'folder';
  return 'hide';
}

let info: Promise<BrowserInfo | null> | null = null;
// runtime.getBrowserInfo is Firefox-only; Chrome and Safari get null.
export const browserInfo = (rt: { getBrowserInfo?: () => Promise<BrowserInfo> }): Promise<BrowserInfo | null> =>
  (info ??= rt.getBrowserInfo ? rt.getBrowserInfo().catch(() => null) : Promise.resolve(null));
