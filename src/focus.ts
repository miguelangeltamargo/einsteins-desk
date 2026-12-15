// Focus without AI: match the words of your focus against each sheet's title, site and page text.
// The AI version (focusStack in ai.ts) understands meaning; this one only matches words, but it
// works for everyone, offline, and gives the AI version a second opinion on obvious matches.
export interface FocusSheet { id: number; t: string; d: string; text: string }
export interface FocusPick { id: number; score: number; keep: boolean }
export interface FocusResult { name: string; picks: FocusPick[]; no?: number[] }

const STOP = new Set('a an and are as at be but by for from how i in into is it its me my of on or our so that the their this to up we what when where which with you your about some more work working on doing do get make plan planning today stuff things'.split(' '));

// The words that carry meaning, cut to a stem so "planning", "plans" and "planned" meet.
export function focusWords(text: string): string[] {
  const out = new Set<string>();
  for (const w of text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/[^\p{L}\p{N}+#]+/u)) {
    if (!w || STOP.has(w) || (w.length < 3 && !/\d/.test(w))) continue;
    out.add(stem(w));
  }
  return [...out];
}
function stem(w: string) {
  if (w.length > 5) w = w.replace(/(ings?|ed|ly)$/, '');
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return w.slice(0, 7); // "typescript" matches "TypeScript handbook" and "typescriptlang.org"
}

// Score: a word in the title or site counts 3, in the page text 1 (at most once per word).
export function localFocus(focus: string, sheets: FocusSheet[], { yes = [] as number[], no = [] as number[], hint = '', max = 24 } = {}): FocusResult {
  const words = focusWords(`${focus} ${hint}`), noSet = new Set(no), yesSet = new Set(yes);
  const scored = sheets.filter((s) => !noSet.has(s.id)).map((s) => {
    const head = `${s.t} ${s.d}`.toLowerCase(), body = (s.text || '').toLowerCase();
    let score = 0;
    for (const w of words) score += head.includes(w) ? 3 : body.includes(w) ? 1 : 0;
    return { id: s.id, score: words.length ? score / (3 * words.length) : 0 };
  }).filter((p) => p.score > 0 || yesSet.has(p.id)).sort((a, b) => b.score - a.score).slice(0, max);
  const best = scored[0]?.score || 0;
  return {
    name: niceName(focus),
    // Keep the clear matches (a title or site hit, close to the best one); the rest are "maybe".
    picks: scored.map((p) => ({ ...p, keep: yesSet.has(p.id) || (p.score >= 1 / 3 && p.score >= best * 0.5) })),
  };
}

// "planning my trip to lisbon" -> "Planning my trip to lisbon", at most 40 characters.
export const niceName = (focus: string) => { const f = focus.trim().replace(/\s+/g, ' ').slice(0, 40); return f.charAt(0).toUpperCase() + f.slice(1); };

// AI and words agree on what's obvious: sheets whose title names the focus but the model left
// out come back as "maybe" (never ticked for you), so they're one tick away instead of missing.
export function mergeObvious(ai: FocusResult, words: FocusResult): FocusResult {
  const have = new Set(ai.picks.map((p) => p.id));
  const extra = words.picks.filter((p) => p.keep && !have.has(p.id)).map((p) => ({ ...p, keep: false }));
  return { ...ai, picks: [...ai.picks, ...extra] };
}

// A topic name from the model, checked before it goes on the map. Small models sometimes echo
// the prompt ("2 to 4 words"), add quotes or numbering, or ramble; those give '' so the map keeps
// its own guess. `taken` holds names already in use, so two groups never share one name.
export function cleanTopicName(raw: unknown, taken: Iterable<string> = []): string {
  let n = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  n = n.replace(/^(\[\d+\]|\d+[.):])\s*/, '').replace(/^["'“”‘’`*]+|["'“”‘’`*.:;,]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!n || n.length > 40 || n.split(' ').length > 6) return '';
  if (/\b\d+\s*(to|-|–)\s*\d+\s*words?\b|\bwords?\b.*\bgroup|^(name|names|group|topic|title|untitled|unknown|n\/a|none)\s*\d*$/i.test(n)) return '';
  if (!/\p{L}/u.test(n)) return '';
  const low = n.toLowerCase();
  for (const t of taken) if (t.trim().toLowerCase() === low) return '';
  return n.charAt(0).toUpperCase() + n.slice(1);
}
