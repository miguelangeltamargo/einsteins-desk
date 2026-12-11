# Publishing Einstein's Desk

Build everything with `./build.sh` (commit first, so the source zip matches). It makes:

| File | For |
|---|---|
| `dist/einsteins-desk-firefox.zip` | Mozilla Add-ons (Zen and Firefox) |
| `dist/einsteins-desk-source.zip` | Mozilla's "source code" upload (needed because `core.wasm` and `extension/*.js` are built) |
| `dist/einsteins-desk-chrome.zip` | Chrome Web Store |
| `dist/safari/` | input for the Safari Xcode project |

Shared assets: icon `art/icon-1024.png`, privacy policy `PRIVACY.md` (needs a **public URL**; the GitHub repo is private).

## 1. Mozilla Add-ons (Zen, Firefox): free
Do this first: a signed add-on also lets Zen keep the extension installed, with no reloading in about:debugging after every restart.
1. Sign in at addons.mozilla.org/developers with a Mozilla account and accept the developer agreement.
2. **Submit a New Add-on** → upload `einsteins-desk-firefox.zip`.
   - **On your own** = signed `.xpi` only for you, no listing, usually signed in minutes. Good for daily use in Zen right away.
   - **On this site** = public listing, reviewed.
3. When asked about source code: upload `einsteins-desk-source.zip`. The build note is: "Needs Node 22 with npm, and Rust with the wasm32-unknown-unknown target. Run `./build.sh`. It runs `npm ci && npx tsc -p .` (TypeScript pinned in package-lock.json), which turns src/*.ts into the readable, unbundled extension/*.js, one file per source. Then it builds core.wasm from core/ (no dependencies)."
   - Data collection: the manifest says `required: none` and declares `websiteContent`, `browsingActivity` and `searchTerms` as optional. They are asked for only when the user turns on AI, or web search. Say so in the reviewer notes.
4. Listing (public only): summary (250 characters max), description, category (Tabs), 1+ screenshots, privacy policy link, support link.

## 2. Chrome Web Store: $5 once
Test first: Chrome isn't installed on this Mac. Install it, open `chrome://extensions`, turn on Developer mode, **Load unpacked** → `dist/chrome`.
1. Register at the Chrome Web Store developer dashboard (Google account, 2-step verification on, $5 fee).
2. **New item** → upload `einsteins-desk-chrome.zip`.
3. Store listing: description, category, 128×128 icon (`extension/icons/icon-128.png`), **at least 1 screenshot at 1280×800**, small promo tile **440×280**.
4. Privacy tab:
   - Single purpose: "Shows your open tabs as sheets of paper on a desk so you can see and organize them at a glance."
   - Permission reasons: `tabs` (read titles and addresses to label sheets), host access to all sites (take the small picture of each page's top), `scripting` (read the page's scroll position so the picture shows the top), `storage` (save layout and settings).
   - Data usage: nothing is collected (it all stays on the device). Tick the three certifications.
   - Privacy policy URL.
5. Submit. Broad host access usually means a longer review (days, sometimes a couple of weeks).

On Chrome the focus mat can't hide tabs. It works as a list in the desk page.

## 3. Safari (Mac App Store): $99 a year
Safari extensions ship inside a Mac app.
1. Install **Xcode** from the App Store, then run `sudo xcode-select -s /Applications/Xcode.app`.
2. Make the project (`safari/` is git-ignored):
   ```bash
   xcrun safari-web-extension-converter dist/safari --project-location safari --app-name "Einstein's Desk" --bundle-identifier <your reverse domain>.einsteinsdesk --macos-only --no-open
   ```
3. Free local test: open the project, Run. In Safari: Settings → Advanced → "Show features for web developers", then Develop → "Allow unsigned extensions", then turn the extension on in Settings → Extensions.
4. To publish: join the Apple Developer Program ($99/year). Create the app in App Store Connect with the same bundle id. Add screenshots, description, privacy policy URL, and App Privacy = "Data Not Collected". Then in Xcode: Product → Archive → Distribute → App Store Connect, and submit for review.

On Safari: no tab hiding (the focus mat is a list) and pictures only of the tab you're looking at.

## Before a public listing
- [ ] A public home for `PRIVACY.md` (make the repo public, or a public gist or page)
- [ ] Screenshots at 1280×800 (can be made from `test/harness.html`)
- [ ] Short and long descriptions
- [ ] Run `npx web-ext lint -s dist/firefox` and fix warnings
- [ ] Bump `version` in `extension/manifest.json` for every upload
