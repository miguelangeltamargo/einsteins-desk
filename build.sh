#!/usr/bin/env bash
# Builds the Rust core into extension/core.wasm, then packs one zip per browser into dist/.
set -euo pipefail
cd "$(dirname "$0")"

cargo build --release --target wasm32-unknown-unknown --manifest-path core/Cargo.toml
cp core/target/wasm32-unknown-unknown/release/desk_core.wasm extension/core.wasm
echo "core.wasm: $(wc -c < extension/core.wasm | tr -d ' ') bytes"

rm -f dist/einsteins-desk.zip
node tools/pack.mjs

# Mozilla asks for the source of compiled code (core.wasm), so ship the repo as of the last commit.
git archive --format=zip -o dist/einsteins-desk-source.zip HEAD
echo "dist/einsteins-desk-source.zip (last commit; commit first if you changed anything)"
