# Einstein's Desk: privacy policy

_Last updated: December 6, 2026_

**Einstein's Desk keeps everything on your computer. It sends nothing to us or anyone else.**

## What it stores, and where
To show your tabs as sheets on a desk, the extension saves, **only in your browser's local storage**:
- a small picture of the top of each open tab (about 320×240 pixels)
- tab titles and web addresses, read from the browser to label the sheets
- your desk layout (stack names, sheet positions), focus mat list, and settings

Pictures are deleted when you close the tab. Removing the extension deletes all of it.

## What it does not do
- No accounts, no analytics, no ads, no tracking.
- Nothing is sent over the network, unless you turn on AI features (see below).
- Nothing is sold or shared.

## Why it asks for these permissions
- **Tabs and all websites:** to read tab titles and addresses and to take the small picture of each page's top. Pages are only looked at, never changed.
- **Scripting:** to check how far a page is scrolled, so the picture shows the top of the page.
- **Storage:** to keep your desk layout and settings.
- **Tab hiding (Firefox/Zen only):** so the tab bar shows only the tabs on your focus mat.
- **Menus (Firefox/Zen only):** for "Sleep tab" when you right-click a tab.

## AI features (opt-in, in testing)
AI features are off by default. With them off, the extension makes no network requests. If you turn them on in Settings, the extension talks only to the model server address you enter there, a server you run yourself (for example Ollama on your own computer). It never talks to us or to any AI company. The "Test connection" button sends only fixed test text.

While AI is on, the extension also keeps a short text snippet of each open page (its description, headings and first lines, under 1 KB) in your browser's local storage, so the model can tell what each tab is about. When you use the focus prompt, it sends your focus text and the titles, sites and snippets of your open tabs to your model server. Turning AI off deletes the saved snippets.

## Contact
Open an issue on the project's GitHub page.
