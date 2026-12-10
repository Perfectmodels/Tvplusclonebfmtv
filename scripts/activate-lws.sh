#!/usr/bin/env bash
# Utiliser une racine Passenger dédiée et privée, contenant shared/runtime.env.
set -euo pipefail
umask 077
root=$(realpath "${1:?racine Passenger requise}")
release=${2:?répertoire sous releases requis}
[[ "$release" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]]
cd "$root"
exec 9>.activation.lock
flock -x 9
test -s "releases/$release/server.js"
test -s "releases/$release/.next/BUILD_ID"
test -d "releases/$release/.next/static"
test -s shared/runtime.env
test -s server.js
node --check "releases/$release/server.js"
(cd "releases/$release" && node -e "require('sharp');require('next/package.json')")
if [[ -e current && ! -L current ]]; then exit 1; fi
stage=$(mktemp -d .switch.XXXXXX)
trap 'rm -rf "$stage"' EXIT
if [[ -L current ]]; then
  prev=$(readlink current)
  if [[ "$prev" != "releases/$release" ]]; then
    ln -s "$prev" "$stage/previous"
    mv -Tf "$stage/previous" previous
  fi
fi
ln -s "releases/$release" "$stage/current"
mv -Tf "$stage/current" current
mkdir -p tmp
touch tmp/restart.txt
