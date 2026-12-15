# Changelog

What changed in each version of Einstein's Desk. The newest version is at the top.
This file is also published at https://cloudstructured.com/einsteinsdesk/changelog.

How to add to it: put a line under **Unreleased** in the same pull request as the change,
in one of these groups: Added, Changed, Fixed, Removed, Security. Write it for people who use
the extension, not for developers. The release workflow turns Unreleased into the next version.

## [Unreleased]

## [1.2.2] - 2026-12-15

### Fixed
- **Grid stacks fit the window.** Stacks no longer run off the right edge, and each one shows whole rows above the mat instead of cutting the last row in half. A soft fade says there's more to scroll.
- **Calmer sheets.** Sheets on your mat get a small yellow tab on their top edge instead of a badge over the page. Stacks show fewer, smaller buttons on hover.
- **Desk footer tips** sit clear of the Focus mat tab.
- **Trail map names.** Topic names that make no sense (like the model repeating "2 to 4 words") are thrown out, two groups never share a name, and page names no longer sit on top of each other or on other dots. The map leaves room for the group list in the corner.
- **Trail view "?"** in the desk now opens the map's full legend.
- **Clearer address-bar tip** on the new tab: type **d focus** and your words, for example *d focus Lisbon trip*.

## [1.2.1] - 2026-12-15

### Added
- **Set your focus from a new tab.** Type what you're working on right on the new tab page (both layouts) and your matching tabs gather into one stack on your mat. From any page: type **d focus** and your focus in the address bar.
- **Focus works without AI.** With AI off it matches your words to tab titles and sites; with AI on, plainly matching tabs the model skipped show up under "Maybe related".
- **Keep your focus together.** While a Focus stack has your mat, tabs you open later that match it get a one-line offer to join it.
- **How to read the trail map.** A ? in its header explains dots, colors and lines.

### Changed
- **Settings are tidier.** Sections along the top (Look, Desk, Focus mat, New tab, AI, Data), one line per setting with a switch or a choice, and a ? that shows what it does instead of long text under everything.
- The quote on the desk and the "Earlier" stack are now on for new installs.
- Running Focus again for the same focus refreshes its stack instead of making a second one.
- **A light focus mat on the desk-color look.** Pick a light mat color in Settings (Mat color) and the mat switches to dark text, so a paper-white mat on the green desk is easy to read.

### Fixed
- **Zen: tabs off your focus mat are hidden from the sidebar again.** Zen 1.26b also draws hidden tabs and folded tab groups (a Zen bug, fixed in its next update), so Settings → Focus mat offers a one-line fix you can copy until then.
- The desk opens with your sheets centered, and the quote sits centered above the focus mat instead of off to one side.
- Stack names stay inside their stack on the desk, and new stacks (Focus, Earlier) no longer land on top of other sheets.
- New tab page: the line under the header no longer stays stuck at the top while you scroll.
- The desk header fits on one line on smaller windows (the search box folds into its button).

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
