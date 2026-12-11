export function showError(el, e, actions = []) {
    const err = e;
    const msg = err?.message || String(e), detail = err?.detail || msg;
    el.replaceChildren();
    const p = document.createElement('p');
    p.className = 'errmsg';
    p.textContent = msg;
    el.appendChild(p);
    const row = document.createElement('div');
    row.className = 'errrow';
    for (const a of actions) {
        const b = document.createElement('button');
        b.className = 'btn sm';
        b.textContent = a.label;
        b.onclick = a.run;
        row.appendChild(b);
    }
    const c = document.createElement('button');
    c.className = 'btn sm';
    c.textContent = 'Copy details';
    c.onclick = () => navigator.clipboard.writeText(detail).then(() => (c.textContent = 'Copied'), () => (c.textContent = 'Couldn\'t copy'));
    row.appendChild(c);
    el.appendChild(row);
}
