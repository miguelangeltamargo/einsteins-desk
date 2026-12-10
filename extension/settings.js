// Settings shared by the desk page and the background script.
export const DEFAULTS = {
  showTitle: true,      // big "Einstein's Desk" title
  showHelp: true,       // one-line tips next to the buttons
  showFooter: false,    // legend at the bottom (dots, speaker, etc.)
  clickAction: 'open',  // 'open' = click goes to the tab, 'preview' = click shows a big preview first
  peek: true,           // Firefox/Zen: tab bar keeps only the most recent tabs, the rest live on the desk
  peekCount: 8,
  matFull: true,        // when a sheet leaves the mat, the next most recent tab takes its place
  pinned: 'box',        // pinned / Zen Essential tabs: 'box' = own section, 'hide' = not shown
  mode: 'lean',         // 'lean' = top bite only; 'full' (coming) = scrollable sheets, summaries
  aiOn: false,          // off by default: with it off the extension makes no network requests
  aiEndpoint: 'http://localhost:11434',  // Ollama server; localhost = SSH tunnel to the model PC while testing
  aiChatModel: 'qwen3.5:4b',
  aiEmbedModel: 'qwen3-embedding:0.6b',
  aiHistory: false,     // also suggest from browsing history (asks for the history permission when turned on)
};

export async function getSettings(api) {
  const { settings } = await api.storage.local.get('settings');
  return { ...DEFAULTS, ...(settings || {}) };
}

export const saveSettings = (api, s) => api.storage.local.set({ settings: s });
