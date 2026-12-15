# Einstein's Desk: privacy policy

_Last updated: December 15, 2026_

**Einstein's Desk keeps everything on your computer. It sends nothing to us or anyone else, unless you turn on one of the optional features below that need the network.**

## What it stores, and where
To show your tabs as sheets on a desk, the extension saves, **only in your browser's local storage**:
- a small picture of the top of each open tab (about 320×240 pixels)
- tab titles and web addresses, read from the browser to label the sheets
- your desk layout (stack names, sheet positions), focus mat list, and settings
- the pages you pin to the new tab page and the pages you hide from it, and how you arranged its sections
- your **trail**: the pages you read for 20 seconds or more (address, title, how long, and which page you came from), the last 2,000 at most. The new tab page uses it to show your trail and the pages worth picking back up, and the trail map draws it as a map; both are made on your computer. You can turn the trail off in Settings, which deletes it, and Settings has a "Clear my trail" button.

Pictures are deleted when you close the tab. Removing the extension deletes all of it.

## What it does not do
- No accounts, no analytics, no ads, no tracking.
- Nothing is sent over the network, unless you turn on AI features or a photo background for the new tab page (see below).
- Nothing is sold or shared.

## Why it asks for these permissions
- **Tabs and all websites:** to read tab titles and addresses and to take the small picture of each page's top. Pages are only looked at, never changed.
- **Scripting:** to check how far a page is scrolled, so the picture shows the top of the page.
- **Storage:** to keep your desk layout and settings.
- **Tab hiding (Firefox/Zen only):** so the tab bar shows only the tabs on your focus mat.
- **Tab groups (Zen and Chrome):** where tabs can't be hidden, the tabs off your focus mat go into one collapsed "Desk" group instead. Only tabs the extension moved there are touched.
- **Menus (Firefox/Zen) and context menus (Chrome):** for "Sleep tab" and "Move to stack" when you right-click a tab (Firefox/Zen), and "Set my focus" on the toolbar icon.
- **History (optional, off by default):** only if you turn on history suggestions.
- **Alarms:** while AI is on, wakes the extension every few minutes to prepare new tab suggestions. Does nothing while AI is off.

## Address bar keyword
Typing **d** and a space in the address bar suggests your open tabs, desk stacks and trail pages. The suggestions are read only from your own browser, and nothing you type there is sent anywhere.

## AI features (opt-in, in testing)
AI features are off by default. With them off, the extension makes no network requests. If you turn them on in Settings, the extension talks only to the model server address you enter there. That is either:
- **a server you run yourself** (for example Ollama on your own computer), so nothing reaches us, or
- **the Einstein's Desk beta server** at `ai.cloudstructured.com`, if you joined the beta and signed in with your email (see below).

It never talks to any AI company. The "Test connection" button sends only fixed test text. If your server sits behind Cloudflare Access, you can enter an access key (key ID and secret) in Settings under Advanced. The key is stored only in your browser and sent only to that server address.

While AI is on, the extension also keeps a short text snippet of each open page (its description, headings and first lines, under 1 KB) in your browser's local storage, so the model can tell what each tab is about. When you use the focus prompt, it sends your focus text and the titles, sites and snippets of your open tabs to your model server. Turning AI off deletes the saved snippets.

While AI is on, the extension sends the titles, addresses and snippets of your trail and open tabs to your model server to suggest where to go next. This happens in the background every few minutes and shortly after you finish reading a page, not only when you open a new tab. The resulting suggestions (titles, addresses and sites, plus search result snippets if web search is on; none of your pages' text) are kept in your browser's local storage and deleted when you turn AI or the trail off, or clear the trail. Turning AI off also deletes the saved snippets, including those in the trail; the trail itself stays unless you turn it off. The trail map also sends the titles of up to 6 pages from each group it draws, so your model can give the group a short name; the names are kept in your browser's local storage.

**Web search (optional, off by default, needs AI on).** If you turn on "Find new pages on the web for my focus", your model writes up to about 6 short search queries from the titles and snippets of the tabs on your focus mat and of pages you read recently. They are sent to the search server you enter in Settings, a SearXNG server you run yourself. SearXNG passes the queries on to public search engines (such as Google, Bing and DuckDuckGo) without cookies or anything that identifies you, so those engines see the query text but not who sent it. In Firefox and Zen, the browser asks you to allow sending search terms before this can be turned on.

In Firefox and Zen, the browser asks you to allow sending page content and browsing activity before AI can be turned on, and you can take that back at any time in the add-on's permissions.

### Einstein's Desk beta server
If you joined the beta, the server address is `ai.cloudstructured.com`, run by the developer of Einstein's Desk on a computer they own. Everything the AI paragraphs above say goes "to your model server" then goes to this server: your focus text, and the titles, addresses and short snippets of your open tabs and trail. If web search is on, the search queries go there too.
- **What it's for:** only to answer your requests (turning text into embeddings, choosing and naming stacks, writing search queries). It isn't used to train models, sold or shared.
- **Signing in:** you type your email in Settings and the server emails you a 6-digit code (sent through our email provider, Resend). Your email and the code go to the server only when you press "Email me a code" and "Sign in". In Firefox and Zen, the browser asks you to allow this first. The server keeps a sign-in record for each browser you sign in on (your beta account, the kind of browser such as "Firefox on macOS", and when it was last used), and only a scrambled form (hash) of codes and sign-in tokens.
- **Who can reach it:** only people approved for the beta who signed in. Traffic is encrypted (HTTPS) and passes through Cloudflare, and the server checks your sign-in before anything reaches the model.
- **How long it's kept:** Your text is processed in memory and not saved. The AI server keeps no log of what you send, and the tunnel logs only connection events, never addresses or page text. Cloudflare's logs record each request's time, IP address and which beta account sent it. Search queries may appear in the search server's error log when a search engine fails.
- **Your sign-in:** stored only in your browser. Sign out in Settings to end it on the server too; sign-ins end by themselves after 90 days without use, and the developer can turn your access off at any time. To have your beta signup details deleted, write to the address below.

**Browsing history** is never read unless you turn on "Also suggest from my browsing history" in Settings. Only then does the extension ask the browser for history access, and turning the switch off gives that access back.

## New tab photo background (opt-in)
The new tab page can show a photo from [Unsplash](https://unsplash.com) behind it. This is off by default. If you turn it on (Arrange on a new tab, or the desk's settings):
- The extension asks `cloudstructured.com`, run by the developer of Einstein's Desk, for a few photos on the topic you picked from a fixed list (such as Nature or Ocean). That server passes the request on to Unsplash with the developer's Unsplash key, and tells Unsplash when a photo is shown, as Unsplash requires. It sends nothing about you or your tabs, keeps no logs, and uses your IP address only to limit how many requests one address can make in a minute.
- Your browser then loads the photo straight from Unsplash's image server (`images.unsplash.com`), so Unsplash sees your IP address, like any website you visit. Unsplash's own [privacy policy](https://unsplash.com/privacy) applies to that.
- The photo details (address, photographer's name, links) are kept in your browser's local storage so the same photo can stay for an hour or a day. Turning the photo off deletes them.

The extension replaces the new tab page with its own. It shows your trail and the pages you spent the most time on lately, all read from your own browser. With AI on, it also suggests pages you might have missed.

## Contact
einsteinsdesk@cloudstructured.com
