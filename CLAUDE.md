# Einstein's Desk

A browser extension that shows open tabs as sheets of paper on a desk instead of a strip of tab titles. Built for a user with ADHD: see where you were at a glance, keep only a few tabs "in hand", leave the rest on the desk.

## Layout
- `extension/`: Manifest V3, one codebase for **Zen/Firefox, Safari, Chrome** (test in that order).
  - `background.js`: captures each tab's "bite" (top of the page) and owns the **focus mat** (`mat` in storage: up to N tab ids, most recent first; on Firefox/Zen the tab bar shows only the mat via `tabs.hide`). The desk page changes the mat only by messaging the background (`mat-add`, `mat-remove`, `mat-sleep`).
  - `desk.html/.css/.js`: the desk + grid page. `settings.js`: shared settings and defaults. `db.js`: IndexedDB store for bites.
  - `core.wasm`: built from `core/`, checked in so the extension loads without a build.
- `core/`: Rust → `wasm32-unknown-unknown`, **no dependencies, no wasm-bindgen**. Raw exports: `alloc`, `dealloc`, `downscale`, `dhash`, `hamming`.
- `prototype/desk.html`: clickable design prototype with fake sites (published as a claude.ai artifact).
- `test/harness.html`: runs the real desk page against a fake `chrome.*` API. Serve the repo root (`python3 -m http.server 8765`) and open `/test/harness.html`.
- `docs/how-to-integrate-ai.md`: the user's plan for AI features (focus prompt, recaps, missed-idea suggestions, local model).
- `docs/store.md`: how to publish to each store. `PRIVACY.md`: the privacy policy (keep it true when features change).
- `TODO.md`: the running to-do list. Keep it updated when features land or get requested.

## Commands
```bash
./build.sh                                   # build core.wasm, then dist/ zips per browser (tools/pack.mjs) + source zip
cargo test --manifest-path core/Cargo.toml   # Rust tests
npx web-ext lint -s extension                # Firefox manifest/code lint
npx web-ext run -s extension -f /Applications/Zen.app/Contents/MacOS/zen   # launch Zen with a temp profile
```

## Principles
- **Memory first.** The default ("lean") stores only a ~320×240 WebP bite per tab (8–20 KB) plus a text card. Never keep full-size screenshots or live page DOMs. Heavier features (scrollable sheets capped at 50 tabs, AI summaries) go behind the "full" setting.
- **Every sheet moves on its own.** A plain drag takes the top sheet of a stack. Shift + drag moves the whole stack (and the held stack lands on top when merged). The scroll wheel over a stack flips it. Dropping a sheet on another (25%+ overlap) makes a stack and asks for a name.
- **The focus mat is the working set** (default 8 sheets). Visiting a tab puts it on the mat, and the oldest falls off onto the desk. The browser's tab bar mirrors the mat. Only hide tabs that were visible, only show tabs we hid. Never touch tabs hidden by Zen workspaces. Never hide pinned or audible tabs.
- **Everything optional is a setting.** New features get a toggle in the settings panel.
- Tab titles and URLs are untrusted: always run them through `esc()` before putting them into HTML.
- Use `globalThis.browser ?? globalThis.chrome`. Feature-detect APIs (`tabs.captureTab`, `tabs.hide`, `tabs.discard`) instead of sniffing the browser.

## Style
Plain ES modules, no framework, no bundler. Keep files small and readable; comments explain *why*.
