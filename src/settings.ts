// Settings shared by the desk page and the background script.
export const DEFAULTS = {
  showTitle: true,      // big "Einstein's Desk" title
  showHelp: true,       // one-line tips next to the buttons
  showFooter: false,    // legend at the bottom (dots, speaker, etc.)
  clickAction: 'open',  // 'open' = click goes to the tab, 'preview' = click shows a big preview first
  matOnlyTabs: true,    // Firefox/Zen: the tab bar shows only the sheets on the focus mat; the rest live on the desk
  tabBarHow: 'auto',    // how off-mat tabs leave the tab bar: 'auto' (hidden where possible, a "Desk" group in Chrome), 'hide', 'folder'
  matSize: 8,           // sheets on the focus mat (3 to 30)
  matFull: true,        // when a sheet leaves the mat, the next most recent tab takes its place
  pinned: 'line',       // pinned / Zen Essential tabs: 'line' = one folded line, 'box' = own section, 'hide' = not shown
  matSide: 'bottom',    // where the focus mat sits: 'bottom' or 'left'
  deskPan: true,        // the desk is a space you can pan in every direction; it grows as it fills
  showQuote: true,      // the quiet quote at the bottom of the desk
  messy: false,         // "Messy desk": loose sheets sit at slight angles
  matOpen: true,        // the focus mat starts open, so your working set is the first thing you see
  earlier: true,        // sheets you haven't touched for a day go into an "Earlier" stack, so today stands out
  sheetSize: 's',       // sheets on the desk: 's' small (roomy desk), 'm' medium, 'l' large
  deskLook: 'paper',    // desk, grid and trail map: 'paper' = light, like the new tab and website; 'classic' = the desk color
  studio: true,         // a sidebar of stacks on the left; peeks open in a details panel on the right
  deskC1: '#23392f', deskC2: '#1b2e26', // desk gradient (top → bottom)
  matC1: '#14211b', matC2: '#0e1814',   // focus mat gradient
  mode: 'lean',         // 'lean' = top bite only; 'full' (coming) = scrollable sheets, summaries
  trail: true,          // remember pages you read (only on this computer) for the new tab page; works without AI
  aiOn: false,          // off by default: with it off nothing goes to any model server
  // New tab page: section order, hidden and folded sections, background.
  ntOrder: ['mat', 'pins', 'new', 'trail', 'cont'] as string[],
  ntOff: [] as string[],    // sections you turned off
  ntFold: [] as string[],   // sections folded to their title
  ntBg: 'paper',            // 'paper' = light, like the website; 'plain' = desk colors; 'photo' = a photo from Unsplash (network, opt-in)
  ntLayout: 'page',         // 'page' = sections (default); 'spot' = Spotlight: one find box, your focus and mat, nothing else
  ntV2: true,               // set once the 'paper' look has been offered (see withDefaults)
  ntTopic: 'nature',        // one of TOPICS in photo.ts
  ntEvery: 'day',           // new photo on every new 'tab', every 'hour' or every 'day'
  aiEndpoint: 'http://localhost:11434',  // Ollama server; localhost = SSH tunnel to the model PC while testing
  aiKeyId: '',          // Cloudflare Access service token for a server behind Access (e.g. https://ai.example.com);
  aiKeySecret: '',      // both empty = send no key (localhost / SSH tunnel). Stored only in this browser.
  aiEmail: '',          // email sign-in (the beta server): the address you signed in with
  aiToken: '',          // its session token; sent instead of the access key. Stored only in this browser.
  aiChatModel: 'qwen3.5:4b',
  aiEmbedModel: 'qwen3-embedding:0.6b',
  aiSearch: false,      // find new pages on the web for your focus (queries go to the search server below)
  aiSearchUrl: '',      // SearXNG (or compatible) search URL; empty = <model server>/search
  aiHistory: false,     // also suggest from browsing history (asks for the history permission when turned on)
};

export type Settings = typeof DEFAULTS;
type Api = typeof browser;

// Older versions called these peek / peekCount.
const RENAMED: Record<string, string> = { peek: 'matOnlyTabs', peekCount: 'matSize' };
export function withDefaults(saved: unknown): Settings {
  const s: Record<string, unknown> = { ...((saved as object) || {}) };
  for (const [old, now] of Object.entries(RENAMED)) if (old in s) { if (!(now in s)) s[now] = s[old]; delete s[old]; }
  // Dec 2026: the new tab's default look became 'paper'. Settings saved before that hold the old
  // default 'plain'; move them over once (a later pick of 'plain' sticks, since ntV2 is then saved).
  if (saved && !('ntV2' in s) && (s.ntBg ?? 'plain') === 'plain') s.ntBg = 'paper';
  s.ntV2 = true;
  return { ...DEFAULTS, ...s } as Settings;
}

export async function getSettings(api: Api): Promise<Settings> {
  const { settings } = await api.storage.local.get('settings');
  return withDefaults(settings);
}

export const saveSettings = (api: Api, s: Settings) => api.storage.local.set({ settings: s });
