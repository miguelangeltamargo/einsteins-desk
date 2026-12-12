// Optional new tab background: a photo from Unsplash. Off by default. The extension never holds
// an Unsplash key: it asks the developer's small proxy at cloudstructured.com, which signs the request
// and keeps a batch per topic for an hour. Unsplash's rules we follow here:
// - show the photo from Unsplash's own image address (hotlink, no copies),
// - tell Unsplash once when a photo is used (`/seen`, their "download" count),
// - credit the photographer and Unsplash, with links that carry utm_source.
import { api } from './env.js';
import type { Settings } from './settings.js';

export const PHOTO_API = 'https://cloudstructured.com/einsteinsdesk/photo';
const UTM = 'utm_source=einsteins_desk&utm_medium=referral';
// Fixed topics, so nothing you type ever leaves the browser (and the proxy's cache stays small).
export const TOPICS: Record<string, string> = {
  nature: 'Nature', mountains: 'Mountains', ocean: 'Ocean', forest: 'Forest',
  architecture: 'Architecture', minimal: 'Minimal', space: 'Space', textures: 'Textures',
};
const EVERY: Record<string, number> = { tab: 0, hour: 3600e3, day: 864e5 };

export interface Photo { id: string; raw: string; color: string; name: string; profile: string; link: string; alt: string }
interface PhotoState { cur: Photo; at: number; topic: string; queue: Photo[] }

const okUrl = (u: unknown, host: RegExp) => { try { const x = new URL(String(u)); return x.protocol === 'https:' && host.test(x.hostname); } catch { return false; } };
// Only keep what we need, and only addresses on Unsplash's own sites.
function clean(p: any): Photo | null {
  if (!p || !/^[\w-]{4,32}$/.test(p.id) || !okUrl(p.raw, /^images\.unsplash\.com$/) || !okUrl(p.profile, /^unsplash\.com$/) || !okUrl(p.link, /^unsplash\.com$/)) return null;
  return { id: p.id, raw: p.raw, color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#1b2e26', name: String(p.name || 'Unknown').slice(0, 80), profile: p.profile, link: p.link, alt: String(p.alt || '').slice(0, 200) };
}

async function fetchBatch(topic: string): Promise<Photo[]> {
  const r = await fetch(`${PHOTO_API}/random?topic=${encodeURIComponent(topic)}`, { credentials: 'omit', cache: 'no-store' });
  if (!r.ok) throw new Error(r.status === 429 ? 'Too many photo requests right now. Try again in a minute.' : 'Couldn\'t load a photo.');
  const list = ((await r.json())?.photos || []).map(clean).filter(Boolean) as Photo[];
  if (!list.length) throw new Error('Couldn\'t load a photo.');
  return list;
}

// Tell Unsplash the photo was used. Once per photo; failures don't matter.
const markSeen = (id: string) => fetch(`${PHOTO_API}/seen?id=${encodeURIComponent(id)}`, { method: 'POST', credentials: 'omit' }).catch(() => {});

// The photo to show now. Keeps the same one for an hour or a day (setting), or takes the next
// one on every new tab. `next` = the "Next photo" button.
export async function currentPhoto(cfg: Settings, next = false): Promise<{ cur: Photo; upcoming?: Photo }> {
  const topic = TOPICS[cfg.ntTopic] ? cfg.ntTopic : 'nature';
  const { ntPhoto: s } = await api.storage.local.get('ntPhoto') as { ntPhoto?: PhotoState };
  const same = s?.topic === topic;
  if (!next && same && s.cur && Date.now() - s.at < (EVERY[cfg.ntEvery] ?? EVERY.day) && cfg.ntEvery !== 'tab') return { cur: s.cur, upcoming: s.queue[0] };
  let queue = same ? [...(s.queue || [])] : [];
  if (!queue.length) {
    try { queue = await fetchBatch(topic); }
    catch (e) { if (same && s.cur && !next) return { cur: s.cur }; throw e; } // offline: keep the last photo
  }
  const cur = queue.shift()!;
  await api.storage.local.set({ ntPhoto: { cur, at: Date.now(), topic, queue } });
  markSeen(cur.id);
  return { cur, upcoming: queue[0] };
}

// Unsplash resizes on its side: ask for about the screen's width.
export function sized(p: Photo) {
  const u = new URL(p.raw);
  u.searchParams.set('w', String(Math.min(2560, Math.round(innerWidth * (devicePixelRatio || 1)))));
  u.searchParams.set('q', '75'); u.searchParams.set('fit', 'max'); u.searchParams.set('auto', 'format');
  return u.toString();
}
export const credit = (p: Photo) => ({ profile: `${p.profile}?${UTM}`, unsplash: `https://unsplash.com/?${UTM}` });

// Turning photos off forgets the saved ones.
export const forgetPhotos = () => api.storage.local.remove('ntPhoto');
