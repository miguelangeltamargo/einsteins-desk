# Einstein's Desk

See your open tabs as sheets of paper on a desk. Stack them, spread them out, flip through them.

**[Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/einsteins-desk/)** · works in Firefox and Zen. (In review at Mozilla; the link goes live once it's approved.) Chrome and Safari are coming.

```
core/        Rust → WebAssembly: shrinks each page screenshot to a 320×240 "bite" and fingerprints it
extension/   The browser extension (Manifest V3, one codebase for Firefox/Zen, Chrome-family, Safari)
prototype/   The clickable design prototype (fake sites)
test/        harness.html: runs the real desk page against fake tabs (serve the repo root)
build.sh     Builds core.wasm into extension/ and zips it to dist/
```

## Build

```bash
./build.sh
```

Needs Rust with the `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`). `extension/core.wasm` is checked in, so you can load the extension without building.

## Load it

**Zen / Firefox**
1. Go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…** and pick `extension/manifest.json`
3. If sheets show no pictures: open `about:addons` → Einstein's Desk → **Permissions** → turn on access to all websites.
4. Click the toolbar button (or press **Alt+Shift+D**) to open the desk.

Temporary add-ons are removed when the browser restarts. Loading it permanently needs Mozilla signing (later).

**Chrome, Arc, Brave, Edge**
1. Go to `chrome://extensions` and turn on **Developer mode**
2. Click **Load unpacked** and pick the `extension/` folder

**Safari** (wraps the extension in a small Mac app via Xcode)
```bash
xcrun safari-web-extension-converter extension --project-location safari --app-name "Einstein's Desk" --macos-only
```
Then build and run it in Xcode, and turn it on in Safari → Settings → Extensions. You'll need Safari → Settings → Advanced → "Show features for web developers", then Develop → **Allow Unsigned Extensions**.

## How pictures are saved

- **Firefox / Zen:** captures the top of every loaded tab, even in the background, rendered straight at a small size.
- **Chrome / Safari:** can only capture the tab you're looking at, so a tab gets its picture once you visit it (and only while you're near the top of the page).
- The browser shrinks the screenshot to 640×480. Rust box-filters it to 320×240 and fingerprints it. If it looks the same as the saved one, nothing is written. Otherwise it's saved as WebP (JPEG on Safari), usually 8–20 KB.
- Bites live in IndexedDB. The desk only decodes images it shows.
- Use the moon button on a sheet to put that tab to sleep. It keeps its picture but frees its memory. (Chrome and Firefox only. Safari has no sleep API.)
