// One plain sentence, one action, and a "Copy details" button for the raw server text.
export interface ErrAction { label: string; run: () => unknown }
export function showError(el: HTMLElement, e: unknown, actions: ErrAction[] = []) {
  const err = e as { message?: string; detail?: string } | null;
  const msg = err?.message || String(e), detail = err?.detail || msg;
  el.replaceChildren();
  const p = document.createElement('p'); p.className = 'errmsg'; p.textContent = msg; el.appendChild(p);
  const row = document.createElement('div'); row.className = 'errrow';
  for (const a of actions) {
    const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = a.label; b.onclick = a.run; row.appendChild(b);
  }
  const c = document.createElement('button'); c.className = 'btn sm'; c.textContent = 'Copy details';
  c.onclick = () => navigator.clipboard.writeText(detail).then(() => (c.textContent = 'Copied'), () => (c.textContent = 'Couldn\'t copy'));
  row.appendChild(c); el.appendChild(row);
}
