#!/usr/bin/env bash
# Builds the Rust core into extension/core.wasm, then zips the extension.
set -euo pipefail
cd "$(dirname "$0")"

cargo build --release --target wasm32-unknown-unknown --manifest-path core/Cargo.toml
cp core/target/wasm32-unknown-unknown/release/desk_core.wasm extension/core.wasm

mkdir -p dist
rm -f dist/einsteins-desk.zip
(cd extension && zip -qr ../dist/einsteins-desk.zip . -x '.*')
echo "Built extension/core.wasm ($(wc -c < extension/core.wasm | tr -d ' ') bytes) and dist/einsteins-desk.zip"
