#!/usr/bin/env bash
# À lancer sur Linux x86_64 après le build standalone, dans une copie propre du dépôt.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
standalone=.next/standalone
test -s "$standalone/server.js"
test -s "$standalone/.next/BUILD_ID"
test -d .next/static
output=${1:?indiquer le chemin de la nouvelle archive .tar.gz}
test ! -e "$output"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -a "$standalone/." "$tmp/"
cp -a public "$tmp/public"
cp -a .next/static "$tmp/.next/static"
# Next peut tracer des fichiers dotenv présents au moment du build.
find "$tmp" -type f -name '.env*' -delete
(cd "$tmp" && node -e "require('sharp'); require('next/package.json')")
tar -C "$tmp" -czf "$output" .
sha256sum "$output"
