# Einstein's Desk — to-do

Prototype: `prototype/desk.html` · live at https://claude.ai/artifact/RpWg36XYBBq8yvudMZmMSj
Test order: **Zen → Safari → Chrome.** Ship to all three stores (Mozilla AMO, App Store for Safari, Chrome Web Store).

## Open: come back to these (reviewed Dec 12, 2026)
Everything still unfinished that came up while building, shipping and securing the beta. Details for the older items are in the sections further down.

### Ship what's built
- [ ] Test the `site-style` branch in Zen (Paper look for desk, grid, trail map and new tab; Studio sidebar; Spotlight layout). So far only tested in headless Chrome.
- [ ] Push the local branches `newtab-arrange` and `site-style` (site-style already contains newtab-arrange) and open a PR.
- [ ] Merge the open PRs: einsteins-desk #3 (zen-chrome), #4 (CI); cloudstructured-site #1 (CI deploy). Whichever of #3/#4 merges second needs CHANGELOG `## [Unreleased]` lines for its changes. (#2 TypeScript is merged.)
- [ ] Make sure zen-chrome's commits after f3b0ee2 (desk zoom, stack drag rules, privacy wording, Version 1.0.0, license, README link) are pushed to PR #3. They are also in site-style.
- [ ] Publish the site from `~/Code/cloudstructured-site`: new email addresses, zoomable screenshots, real AMO link, Cloudstructured logos (`git push` + `npx wrangler deploy`).
- [ ] Firefox: AMO review of 1.0.0 is pending. Fill in the listing details (screenshots, support email, homepage) while waiting.
- [x] Zen 1.26b hidden tabs: already reported upstream (zen-browser/desktop#17213) and fixed after 1.26b. Until people update: the userChrome.css line in Settings → Focus mat. Still needed: `zen.urlbar.replace-newtab=false` so Cmd+T opens our new tab.

### Unsplash photo background
Code side is done: photos are hotlinked from Unsplash's own image URLs, the proxy's `/seen` calls Unsplash's download endpoint when a photo is shown, and the credit links the photographer and Unsplash with `utm_source=einsteins_desk`.
- [ ] Create the Unsplash app (unsplash.com/oauth/applications).
- [ ] Deploy `photo-proxy` from `~/Code/cloudstructured-site/photo-proxy`: `npx wrangler secret put UNSPLASH_KEY`, then `npx wrangler deploy`. Commit the folder (it's untracked).
- [ ] Load a photo in Zen and confirm the credit line and the download ping work for real; take a screenshot of it for the Production application.
- [ ] Apply for Production (free, 5,000 requests/hour) before the store release. Demo mode is 50/hour.
- [ ] Regenerate the site's privacy page from PRIVACY.md when photos ship; add a photo shot to the site.

### Email and community
- [ ] Beta worker still sends from `beta@cloudstructured.com` (MAIL_FROM default). Decide on `noreply@` and switch it.
- [ ] Gmail "Send mail as" on cloudstructured@gmail.com so replies come from `einsteinsdesk@` / `contact@cloudstructured.com`.
- [ ] Discord server (site footer says "coming soon").

### Stores
- [ ] Chrome Web Store: $5 developer account; test in real Chrome (only smoke-tested in Chrome for Testing). Check that the service worker's in-memory state survives being shut down.
- [ ] Safari: Xcode wrapper (`xcrun safari-web-extension-converter`), test, App Store listing.
- [ ] Trademark check on "Einstein" in the name before the bigger listings.
- [x] PRIVACY.md beta-server retention line filled in (no more placeholder).

### Desk polish and bugs
- [x] Dec 15 UX pass: settings tabs + ? help, desk centering and quote, stack labels and placement, new tab focus bar + header line, trail map legend, Focus without AI, focus nudge, Zen detection (tested in a real Zen 1.26b on Linux).
- [ ] Hand-test the Dec 15 pass in Zen on the Mac (and the userChrome.css line from Settings → Focus mat).
- [ ] Zen 1.26.1b+ (with the upstream fix for zen-browser/desktop#17213): confirm hidden tabs leave the sidebar without the userChrome line.
- [x] UX audit P0s (Spread out/Group by site undo, keyboard reach, real dialogs, accent, quieter default) and P1/P2s are done.
- [ ] Bottom focus mat squeezes sheets at narrow widths (~420px).
- [ ] `test/harness.html` is stale: needs `getManifest`, permissions, `storage.local.remove` and `#focus` stubs.

### Infrastructure and security
- [x] AI gateway Worker (`ed-ai-gateway`), WAF rule (only chat/embed/tags/search allowed) and the signup fixes + Turnstile are deployed.
- [ ] Email sign-in (branch `email-signin` here + cloudstructured-site): apply `schema.sql` to D1, `RESEND_API_KEY` on the gateway, WAF rule allows `/auth/*`, remove the Access app on ai.cloudstructured.com. After that the `CF_API_TOKEN` (expires ~Mar 10, 2027) is only needed to delete old service tokens.
- [ ] Turn on 2FA on the Cloudflare account.
- [ ] Ollama caps on the PC via `setx` (context/length limits as a second layer behind the gateway).
- [ ] Confirm `ssh.cloudstructured.com` is protected by Cloudflare Access.
- [ ] Commit the uncommitted change in `~/Code/cloudstructured-site`. The checklist in `ai-gateway/README.md` there is the source of truth for what's left.
- [ ] SearXNG: re-run the reboot test (WSL "Ubuntu Keepalive" task brings it back).
- [ ] Ubuntu Server dual boot, at the very end. Shrinking C: is blocked by restore points.

### Later / paid tier
- [ ] Billing for the hosted AI tier. Accounts are there: testers sign in with their email (gateway sessions), no more service tokens.
- [ ] End-to-end encrypted sync (see **Secure sync** below).

## Done
- [x] Desk view: sheets move one at a time, Shift + drag moves a stack, scroll over a stack to flip it
- [x] Drop a sheet on another to stack (by overlap); name stacks when created or by clicking the name
- [x] Spread everything out (no overlap) / Tidy (Group by site in the extension)
- [x] Grid: stacks side by side, most recent first; dashed box with a handle to reshape; scroll down tall stacks
- [x] Stack view: drag to reorder; "Pull out" keeps it open
- [x] Close (with undo), mute and sleep buttons on every sheet
- [x] Prototype: Option + scroll over a loaded sheet scrolls its page
- [x] Extension v0.1 (one codebase for Zen/Firefox, Chrome, Safari) + Rust/WASM image core
- [x] Settings panel; leaner header; title/help/footer can be hidden; click = go to tab or preview
- [x] Focus mat (was "Peek"): the 8 sheets you're working with. Visiting a tab puts it on; add with a sheet's mat button or by dragging onto the mat; drag off to remove; "Sleep all" (Alt+Shift+S). On Zen/Firefox the tab bar shows only the mat.
- [x] Search sheets by title or site (/ to open, Enter goes to the first match)
- [x] Grid: big stacks spread as wide as the screen by default; small ones use 2 rows
- [x] Grid keeps its scroll position when you close a sheet
- [x] Focus mat stays full (setting); sleeping keeps sheets on the mat; right-click a tab → Sleep tab / Take off focus mat; Alt+Shift+Z sleeps the current tab
- [x] Essentials, Pinned and normal tabs each get their own section (☆ marks a site as Essential, since Zen doesn't tell extensions)
- [x] Sleeping a mat tab (button, right-click, Alt+Shift+Z, Sleep all) sends it to the desk and the next tab fills in

## Now: testing
- [x] **Zen:** load it, browse normally for a day, fix what feels off
- [ ] **Safari:** build the Xcode wrapper (`xcrun safari-web-extension-converter`), test
- [ ] **Chrome:** load unpacked, test in real Chrome. (No tab hiding there: done as a collapsed "Desk" tab group, smoke-tested in Chrome for Testing.)
- [ ] **200-tab test.** Measure the desk page's memory and the bite store with 50 / 100 / 200 tabs (about:memory in Zen, Task Manager in Chrome). Target: under ~30 MB for the desk with 200 tabs in lean mode.

## Next
- [ ] Stacks survive a browser restart (tab ids change on restart; match by URL)
- [ ] Focus mat: confirm it plays well with Zen workspaces and pinned/essential tabs
- [ ] **Blank empty tab in Zen's tab list:** likely a Zen folder or split view whose tabs we hid (the group box stays). Fixed by leaving grouped tabs alone; confirm in Zen.
- [ ] Sleep button on Zen's tab itself: extensions can't touch the tab bar. Possible later as an optional Zen mod (Sine / userChrome.js) that calls the extension.
- [x] Icons; per-browser builds (`./build.sh` → dist/); privacy policy; publishing guide in docs/store.md
- [ ] Publish (Firefox 1.0.0 submitted to AMO Dec 11, in review): AMO first, then listings (Firefox → Chrome → Safari). Usable by everyone without AI first. Listing needs: a public privacy policy URL, a support email, screenshots, Xcode for the Safari port.
- [ ] **Local stats (opt-in, nothing leaves the machine).** A "Stats" section in Settings with export (JSON) and delete.
  - Performance: picture save time and size, total storage, desk load time with N tabs
  - Usage: mat adds, Sleep all, searches, stacks made, going to tabs from the desk vs. the tab bar
  - AI (later): suggestions kept vs. removed, recaps opened, time from opening the desk to resuming work
  - Errors: failed picture saves, failed model calls
  - Feeds the 200-tab test and answers "did this help me learn, not just organize?"
- [ ] **Remote reports (only if published).** Opt-in, anonymous errors and performance, sent to your own PC over Cloudflare rather than a third-party service. Declare data collection in the manifest (Mozilla) and the store privacy forms (Chrome, Safari).

## Bigger features
- [ ] **Full mode vs lean mode (setting).** Lean = top bite only. Full = scrollable sheets, capped at the **50 most recent** tabs; the rest keep only their bite. Find the smallest format for the scrollable part (tiles loaded only while scrolling, lower quality further down).
- [ ] **Option + scroll in the real extension** (part of full mode): capture more of the page for loaded tabs.
- [ ] **Expand a sheet on the desk.** Drag a corner or press a button to make a sheet bigger and *live* right on the desk, so several sites can run side by side without split view. Research: most sites block being embedded (X-Frame-Options/CSP), so this may need header rules (declarativeNetRequest) or the browser's own split view.
- [ ] **Low-memory "background" mode for a tab.** Not asleep: keeps basics running (e.g. music keeps playing) but uses less memory. Research what each browser allows (throttling, freezing, discarding all but audio).
- [ ] **AI integration: see [docs/how-to-integrate-ai.md](docs/how-to-integrate-ai.md) and the flow diagrams in [docs/ai-architecture.md](docs/ai-architecture.md).** Model host = the GTX 1080 PC over Cloudflare WARP (setup in the `cloudfoundations` project); the Mac only builds and tests. Build step 1 = focus prompt that gathers related sheets into a stack.
  - [x] `extension/ai.js` (`chat()`, `embed()`, `testConnection()`), AI settings (off by default, endpoint + model names) and a Test connection button. Tested against Ollama on the Windows PC through an SSH tunnel (`ssh -N -L 11434:127.0.0.1:11434 <pc>`).
  - [x] Access key (Cloudflare Access service token) in AI settings, sent as `CF-Access-Client-Id/Secret`. Model server reachable at `https://ai.cloudstructured.com` without the SSH tunnel; Ollama starts at boot on the PC.
  - [x] Build step 1: focus prompt (✦ Focus button when AI is on). Page snippets (`texts` store, AI only) → embeddings rank sheets → chat model keeps/drops the top 24 and names the stack → you tick sheets in/out → new stack + top sheets on the mat. Last focus saved in `focus` for the recap step.
  - [x] A stack can own the focus mat (`matStack`): mat = that stack only, no size limit, no refill from recent tabs; sheets added to the mat join the stack. Focus stacks take the mat automatically. Shift+drag a stack onto the mat, or the button in the stack view. "Let go of the mat" goes back to normal.
  - [x] Focus from anywhere: Alt+Shift+F, or right-click the toolbar icon → "Set my focus…" (Firefox/Zen).
  - [x] Feedback batch (Dec 10): settings grouped by feature with a sticky header, click outside closes; mat along the bottom (or left, setting) with its own gradient; spread-out desk you can pan, growing as it fills (setting); desk gradient; ◆ button on every stack gives it the whole mat; Laurence J. Peter quote; mat refills the moment a tab closes.
  - [ ] Step 2: visit log + "where you left off" recap.
  - [x] Thought map v1: trail logging (pages read 20 s+, from/via, capped at 2,000, AI only) + new tab page (trail, Continue along your direction, You might have missed via MMR). History is an optional permission, off by default.
  - [ ] Check whether Zen/Firefox fills `referringVisitId` in history visits; if so, use it to rebuild trails from history.
  - [x] A visual map of the trail: `map.html` (Trail map), linked under "Your trail" on the new tab page. Dots = pages (size = time read, brightness = how recent), lines = how you got from one to the next, grouped by topic (AI vectors) or by site. Pan, zoom, search, Today/3 days/Week/Month. With AI on, the model names the topics.
  - [x] Trail map on the desk: Desk / Grid / Trail switch (site-style branch).
  - [x] Background map: every 5 min and after each read, new visits go to the GPU in one batch for embeddings; suggestions are cached so a new tab opens instantly.
  - [x] Decision (Dec 10): for the beta the trail stays in the browser; the GPU only computes embeddings. Sync across devices comes soon after, as end-to-end encrypted sync (see **Secure sync** below).
  - [x] New tab = **new pages for your focus** (opt-in web search via SearXNG on the PC): model writes queries from the mat → search → drop seen pages → embeddings re-rank (MMR, max 2 per site). **Off your focus** bubbles: recent off-topic reading clustered into named topics, dimmed to the side, 1–2 new links each. Searches only when the mat changes (min 3 min) or every 30 min.
  - [x] Chrome: "Set my focus…" on the toolbar icon (`contextMenus` in the Chrome build).
- [x] **New tab page you can arrange** (Arrange button): reorder, turn off and fold sections; pin pages to a Pinned row (drag or Alt + arrows to reorder); hide pages from suggestions (with Undo, "Show hidden pages again"). New tab uses your desk colors.
- [x] **Photo background (opt-in, off by default):** a photo from Unsplash through the `photo-proxy` worker in cloudstructured-site (key never in the extension), topic from a fixed list, new photo per tab / hour / day, credit line with links.
  - [ ] Unsplash: create the app, set `UNSPLASH_KEY`, deploy `photo-proxy`; apply for Production (5,000/hour) before the store release. Steps in **Open › Unsplash** above.
  - [ ] Regenerate the site's privacy page from PRIVACY.md when this ships.
  - [ ] Maybe later: named groups of pinned pages; open a pinned page in its open tab instead of reloading it.
- [ ] FigJam board of the AI flows (needs the Figma connector)
- [ ] **AI summaries** (opt-in, part of full mode). A short summary per sheet and per stack ("what was I doing here?"). Could also produce a lighter text "render" of a sheet that needs less memory than an image. Decide: on-device model vs API, privacy, cost, memory.
- [ ] **Memory deep dive (Rust).** Beyond sleeping tabs + tiny bites: cache format, decoding only what's on screen, how aggressively to sleep tabs.
- [ ] **Appearance customization.** Desk and mat gradients, Paper/Classic look, sheet size (S/M/L) and Paper/Spotlight new tab are done; still to come: more sheet styles, and so on.
- [ ] Maybe redesign the stack view (currently one long sideways row).

## Fidget toys (roadmap, not started)
Little things on the desk to play with while thinking. Each one optional, off by default, and cheap on memory (CSS/canvas, no heavy assets).
- [ ] Spinning globe: drag to spin, it slows down on its own.
- [ ] Newton's cradle: drag an end ball up, let go, and it clacks back and forth.
- [ ] Gyroscope / fidget spinner with selectable skins.
- [ ] Einstein bobblehead sticking out his tongue: nudge it and it wobbles.
- [ ] More ideas to come.

## Secure sync (soon after the beta)
Your trail and map on every device, without the server ever being able to read them. This is **end-to-end encrypted sync**, not federated learning.
- [ ] **GPU forgets text:** the model server computes embeddings and drops the page text right away. No logs of request bodies.
- [ ] **Encrypt in the browser:** the trail, page snippets and embeddings are encrypted on the device before upload, with a key that only exists on your devices (e.g. derived from a passphrase with a slow KDF like Argon2/PBKDF2, or a device key shared by QR code).
- [ ] **Embeddings count as private data.** They can often be turned back into roughly the original text, so they are encrypted like everything else, never uploaded in the clear.
- [ ] **Server = encrypted mailbox:** stores and relays only ciphertext blobs (per user, versioned) between devices. Even if it's hacked, it can't read them.
- [ ] **Map math stays on the device** after decrypting (it's cheap: vectors are 256 numbers each). The GPU only ever sees text that needs embedding, one batch at a time.
- [ ] **Paid tier ties:** user accounts, key recovery (recovery code; lose passphrase + code = data gone, said plainly), "delete everything" that wipes the server copy, export.
- [ ] Privacy policy and store forms updated before it ships.

## Model server
- [x] Ollama on the Windows PC (GTX 1080, CUDA), qwen3.5:4b + qwen3-embedding:0.6b, starts at boot, behind Cloudflare Access at `ai.cloudstructured.com`.
- [ ] Move the model server to Ubuntu Server (dual boot) at the very end. Scripts in `server/` on the old `claude/llm-server-dual-boot-setup-b12a09` worktree.

## Business (after the free version ships)
- [ ] **Stronger UX/UI concept** before marketing to people with ADHD.
- [ ] **Paid hosted AI server** people can buy: email sign-in and per-user sessions are done (gateway); still needed: plans and billing.
- [ ] Revisit **federated learning** only for the paid, many-user version (learning from everyone's trails without collecting them centrally). Not needed for one user and one server.

