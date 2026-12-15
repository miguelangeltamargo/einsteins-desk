# Einstein's Desk

A browser extension that shows open tabs as sheets of paper on a desk instead of a strip of tab titles. Built for a user with ADHD: see where you were at a glance, keep only a few tabs "in hand", leave the rest on the desk.

## Layout
- `src/*.ts`: the extension's code, in TypeScript. `tsc` compiles each file 1:1 into `extension/*.js` (readable, comments kept, no bundler). **Edit `src/`, never `extension/*.js`**, then run `npm run build`. The compiled JS is checked in so the extension loads without a build. `src/env.ts` holds the shared `api`, `esc()` and `$()`.
- `extension/`: Manifest V3, one codebase for **Zen/Firefox, Safari, Chrome** (test in that order).
  - `background.js`: captures each tab's "bite" (top of the page) and owns the **focus mat** (`mat` in storage: up to N tab ids, most recent first; on Firefox/Zen the tab bar shows only the mat via `tabs.hide`). The desk page changes the mat only by messaging the background (`mat-add`, `mat-remove`, `mat-sleep`).
  - `tokens.css`: the shared design tokens (type, corners, hairlines, brand colors), kept in step with the website's `site.css`. `desk.css` and `newtab.css` `@import` it; use its variables instead of new hex values.
  - `desk.html/.css/.js`: the desk + grid page. `settings.js`: shared settings and defaults. `db.js`: IndexedDB store for bites.
  - `*.js`: compiled from `src/` (see above). `core.wasm`: built from `core/`, checked in so the extension loads without a build.
- `core/`: Rust → `wasm32-unknown-unknown`, **no dependencies, no wasm-bindgen**. Raw exports: `alloc`, `dealloc`, `downscale`, `dhash`, `hamming`.
- `prototype/desk.html`: clickable design prototype with fake sites (published as a claude.ai artifact).
- `test/harness.html`: runs the real desk page against a fake `chrome.*` API. Serve the repo root (`python3 -m http.server 8765`) and open `/test/harness.html`.
- `test/newtab-harness.html`: the same for the new tab page, with a made-up trail and pins (`?photo=1` starts with the photo background on).
- `src/map.ts` + `extension/map.html/.css`: the trail map (`test/map-harness.html` runs it with a made-up week of reading; `?ai=0` groups by site). Layout is a small force simulation run to rest before drawing, seeded so the same trail gives the same map.
  - The desk's Trail view (Desk / Grid / Trail switch) shows `map.html?embed=1` in an iframe; `embed` hides the map's own title and "Open the desk" button.
- Desk "studio" setting (on by default): `#side` stacks sidebar and `#insp` details panel (peek opens there instead of the modal when the window is over 900px). Sheet size on the desk is `sheetSize` (s/m/l) via the `--ds` CSS variable.
- Desk `deskLook`: 'paper' (default, light, body.paper; tokens in tokens.css, shared with the new tab and trail map) or 'classic' (dark desk color).
- New tab `ntLayout`: 'page' (sections, default) or 'spot' (Spotlight: find box + mat + chips). `ntBg` is the background, separate from the layout.
- `src/zen.ts`: telling Zen from Firefox (Zen 1.26b's `getBrowserInfo()` says "Firefox" plus `zen.version`) and how off-mat tabs leave the tab bar (hidden where possible, a "Desk" group in Chrome). Zen 1.26b draws hidden tabs; Settings offers a userChrome.css line for it.
- `src/focus.ts`: Focus by words (works with AI off), and the merge that adds obvious word matches to the AI's picks as "maybe". Settings panel (`renderSettings` in desk.ts): tabs along the top, one `.srow` per setting with a `?` that unfolds its help.
- `src/photo.ts`: the optional Unsplash new tab background. The Unsplash key lives only in the `photo-proxy` worker (cloudstructured-site repo); never put one in the extension.
- `docs/how-to-integrate-ai.md`: the user's plan for AI features (focus prompt, recaps, missed-idea suggestions, local model).
- `docs/store.md`: how to publish to each store. `PRIVACY.md`: the privacy policy (keep it true when features change).
- `TODO.md`: the running to-do list. Keep it updated when features land or get requested.
- `CHANGELOG.md`: add a line under **Unreleased** for every change people will notice. `ROADMAP.md`: the public short version of TODO.md. Both are published on the website. Releases: `docs/release.md` (GitHub Actions bumps the version, builds the zips, makes the GitHub Release).

## Commands
```bash
npm ci && npm run build                      # compile src/*.ts -> extension/*.js (npm run check = types only)
./build.sh                                   # tsc, build core.wasm, then dist/ zips per browser (tools/pack.mjs) + source zip
cargo test --manifest-path core/Cargo.toml   # Rust tests
npm test                                     # unit tests (test/unit, node:test) + per-browser manifest checks
npm run lint                                 # web-ext lint on the Firefox build
npx web-ext lint -s extension                # Firefox manifest/code lint
npx web-ext run -s extension -f /Applications/Zen.app/Contents/MacOS/zen   # launch Zen with a temp profile
```

## Principles
- **Memory first.** The default ("lean") stores only a ~320×240 WebP bite per tab (8–20 KB) plus a text card. Never keep full-size screenshots or live page DOMs. Heavier features (scrollable sheets capped at 50 tabs, AI summaries) go behind the "full" setting.
- **Every sheet moves on its own.** A plain drag takes the top sheet of a stack. Shift + drag moves the whole stack (and the held stack lands on top when merged). The scroll wheel over a stack flips it. Dropping a sheet on another (25%+ overlap) makes a stack and asks for a name.
- **The focus mat is the working set** (default 8 sheets). Visiting a tab puts it on the mat, and the oldest falls off onto the desk. The browser's tab bar mirrors the mat. Only hide tabs that were visible, only show tabs we hid. Never touch tabs hidden by Zen workspaces. Never hide pinned or audible tabs.
- **Everything optional is a setting.** New features get a toggle in the settings panel.
- Tab titles and URLs are untrusted: always run them through `esc()` before putting them into HTML.
- Use `api` from `src/env.ts` (`globalThis.browser ?? globalThis.chrome`). Feature-detect APIs (`tabs.captureTab`, `tabs.hide`, `tabs.discard`) instead of sniffing the browser.

## Style
TypeScript compiled by plain `tsc` (pinned in package.json) to ES modules: no framework, no bundler, no runtime dependencies. Keep files small and readable; comments explain *why*.
