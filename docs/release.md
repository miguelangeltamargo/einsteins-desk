# Releases, checks and store uploads

## On every pull request (CI)
`.github/workflows/ci.yml` runs on each PR and on every push to `main`:

- `npm run check`: TypeScript types
- `npm run build` must not change `extension/*.js` (the compiled files are checked in, so they must match `src/`)
- `npm test`: unit tests in `test/unit/` (Node's built-in runner, no extra packages) plus a check of the per-browser manifests that `tools/pack.mjs` writes
- `web-ext lint` on the Firefox build: errors fail, warnings are listed
- `cargo test` for the Rust core, and a wasm build
- a warning (not a failure) when the extension changed but `CHANGELOG.md` didn't

The Firefox, Chrome and Safari zips from each run are on the run's page under **Artifacts**.

Run the same thing locally: `npm ci && npm run check && npm test && npm run lint`.

## Making a release
1. Make sure `CHANGELOG.md` has lines under **Unreleased** (the release refuses to run without them).
2. GitHub → **Actions** → **Release** → **Run workflow**, branch `main`, pick `patch` (fixes), `minor` (features) or `major`.
3. The workflow bumps the version in `extension/manifest.json` and `package.json`, moves Unreleased to the new version in `CHANGELOG.md`, rebuilds, commits `Release vX.Y.Z`, tags it, and creates a GitHub Release with the zips:
   `einsteins-desk-X.Y.Z-firefox.zip`, `-chrome.zip`, `-safari.zip` (for the Xcode converter) and `-source.zip` (Mozilla asks for source because of TypeScript and wasm).

If `main` gets branch protection later, allow GitHub Actions to push to it, or the release step can't push its commit.

## Store uploads (optional, off by default)
The first submission to each store is done by hand on the store's website (listing, screenshots, privacy forms). Firefox's first version (1.0.0) is approved, so from 1.1.0 on, the Release workflow sends each new version to Mozilla. Chrome uploads need the box ticked. Each needs secrets in **Settings → Secrets and variables → Actions → New repository secret**:

**Mozilla Add-ons** ("Submit to Mozilla Add-ons" is ticked by default; without the secrets it's skipped with a warning)
- `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`: from https://addons.mozilla.org/en-US/developers/addon/api/key/ ("JWT issuer" and "JWT secret")
- The new version goes to Mozilla's review queue with the source zip and its CHANGELOG notes as the release notes. It's live once Mozilla approves it. Firefox and Zen then update people automatically.

**Chrome Web Store** (tick "Upload to the Chrome Web Store")
- `CWS_EXTENSION_ID`: the item id from the developer dashboard
- `CWS_PUBLISHER_ID`: the publisher id from the dashboard's account page
- `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`: an OAuth client for the Chrome Web Store API, made by following https://github.com/fregante/chrome-webstore-upload-keys

**Safari**: no upload from here. Build the Xcode project from the Safari zip with `xcrun safari-web-extension-converter` and submit through App Store Connect.

## Website changelog and roadmap
https://cloudstructured.com/einsteinsdesk/changelog and `/roadmap` are built from `CHANGELOG.md` and `ROADMAP.md` on `main` when the site deploys (once a day, on every push to the site, and right after a release if the `SITE_DISPATCH_TOKEN` secret is set: a fine-grained GitHub token with **Contents: read and write** on `cloudstructured-site` only).
