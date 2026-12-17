# Changelog

What changed in each version of Einstein's Desk. The newest version is at the top.
This file is also published at https://cloudstructured.com/einsteinsdesk/changelog.

How to add to it: put a line under **Unreleased** in the same pull request as the change,
in one of these groups: Added, Changed, Fixed, Removed, Security. Write it for people who use
the extension, not for developers. The release workflow turns Unreleased into the next version.

## [Unreleased]

### Changed
- **Clearing or turning off your trail asks first.** It says how many pages will be deleted, since that can't be undone.
- **Backspace no longer closes a sheet.** Use Delete, so a stray Backspace can't close a tab.
- **Faster keyboard use.** Tab moves from sheet to sheet instead of through every button on each sheet. New keys: Z puts a sheet to sleep, U mutes it. The tips list every key.
- Screen readers hear each sheet's name on its focus mat button, and grey text is darker and easier to read in the Paper look.

## [1.2.0] - 2026-12-15

### Changed
- **Sign in to the AI beta with your email.** In Settings → AI, type the model server and your email, then the 6-digit code we email you. No more access key ID and secret to copy; they're still under Advanced for servers behind Cloudflare Access.

## [1.1.0] - 2026-12-14

### Added
- **Arrange your new tab page.** Reorder, fold or turn off its sections, pin the pages you come back to, and hide suggestions you don't want (with Undo).
- **A photo background for new tabs (off by default).** A photo from Unsplash on a topic you pick, credited to its photographer. Turning it on makes the new tab page load photos over the network.
- **Trail map.** See the pages you read as an interactive map, grouped by topic (or by site with AI off). Open it from the new tab page, or with the new Trail view on the desk.
- **Stacks sidebar and details panel on the desk.** Find any stack from the sidebar; peeking at a sheet opens its details next to the desk. Turn it off in Settings.
- **Spotlight layout for new tabs.** Just your focus, one box that finds any open tab or page you read, and your mat. Pick it under Arrange.
- **Settings open where you are.** On the new tab page, Settings opens in a panel right there instead of taking you to the desk.
- **Sheet size setting.** Small (the new default), Medium or Large sheets on the desk.

### Changed
- **A new look: Paper.** The desk, grid, new tab page and trail map share one light, quiet style that matches the website. The dark desk colours are still there as Classic (Settings → Appearance), and as a new tab background.

## [1.0.0] - 2026-12-11

### Added
- **AI, if you want it (off by default).** Connect your own model server (Ollama) in Settings. With AI off, the extension makes no network requests at all.
- **Focus prompt.** Type what you're working on and the matching sheets gather into a named stack on your focus mat. Alt+Shift+F, or right-click the toolbar icon, works from anywhere.
- **A stack can own the focus mat.** The mat then shows only that stack until you let go of it.
- **New tab page: pick up where you left off.** Your recent reading trail, kept only on this computer. Works without AI. With AI on, it also suggests where to go next and new pages for your focus (web search through your own search server, separate opt-in).
- A pannable desk that grows as it fills, desk and mat colours, the mat along the bottom or the left side, and settings grouped by feature.
- **Address bar keyword.** Type **d** and a space to search your tabs, stacks and trail.
- **Chrome.** Where tabs can't be hidden, the tabs off your focus mat wait in a collapsed "Desk" group.
- **Desk zoom.** Pinch, Ctrl/Cmd + scroll, the + - 0 keys or the toolbar buttons.

### Changed
- Dragging a stack moves the whole stack; Cmd + drag or O takes its top sheet.
- The code moved to TypeScript. Nothing changes for you; it makes mistakes easier to catch before a release.
- Privacy policy updated for the AI features.

## [0.1.0] - 2026-12-05

First version, for testing (not in any store).

### Added
- Your open tabs as sheets of paper on a desk: drag to move, drop one on another to stack, scroll over a stack to flip through it.
- Spread out, Group by site, and a grid view of every stack.
- Focus mat: the few sheets you're working with. On Zen and Firefox the tab bar shows only those.
- Search sheets by title or site; close, mute and sleep buttons on every sheet.
- Essentials, Pinned and normal tabs in their own sections.
- One codebase for Zen/Firefox, Chrome and Safari, with a tiny Rust/WebAssembly image core that keeps each sheet's picture small.
