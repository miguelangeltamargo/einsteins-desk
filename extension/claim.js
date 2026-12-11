"use strict";
// Runs only on the beta key page (cloudstructured.com/einsteinsdesk/claim/...).
// The page hides an "Add to Einstein's Desk" button; this script shows it, and a click hands
// the server address and key to the background script, which saves them in Settings.
// Nothing is sent anywhere: the key goes from the page into this browser's storage.
(() => {
    const api = globalThis.browser ?? globalThis.chrome;
    const b = document.getElementById('ed-add-key');
    if (!b)
        return;
    const note = document.getElementById('ed-add-key-note');
    b.hidden = false;
    if (note)
        note.hidden = false;
    b.addEventListener('click', async () => {
        b.disabled = true;
        try {
            const r = await api.runtime.sendMessage({ type: 'add-key', server: b.dataset.server, id: b.dataset.keyId, secret: b.dataset.keySecret });
            if (!r?.ok)
                throw new Error(r?.error || 'no answer');
            b.textContent = 'Added to Einstein’s Desk';
            if (note)
                note.textContent = 'Last step: open the desk, go to Settings and turn on AI.';
        }
        catch (e) {
            b.disabled = false;
            if (note)
                note.textContent = `That didn't work (${e.message}). Copy the three values above into Settings instead.`;
        }
    });
})();
