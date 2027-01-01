#!/usr/bin/env bash
# Builds and signs an Android bundle in GitHub Actions and downloads it encrypted.
# Usage: scripts/fetch-signed.sh <version code>
set -euo pipefail
build=${1:?Usage: fetch-signed.sh <version code>}
cd "$(dirname "$0")/.."
mkdir -p out
tmp=$(mktemp -d)
trap 'rm -rf "${tmp:?}"' EXIT

openssl req -x509 -newkey rsa:3072 -nodes -days 1 -subj /CN=lahilo-download \
  -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
wf=mobile-release.yml
before=$(gh run list -w "$wf" -L 1 --json databaseId -q '.[0].databaseId // 0')
gh workflow run "$wf" -f build="$build" -f certificate="$(cat "$tmp/cert.pem")"
id=$before
while [ "$id" = "$before" ]; do
  sleep 5
  id=$(gh run list -w "$wf" -L 1 --json databaseId -q '.[0].databaseId // 0')
done
gh run watch "$id" --exit-status > /dev/null || { gh run view "$id" --log-failed; exit 1; }
gh run download "$id" -n lahilo-signed-encrypted -D "$tmp"
for f in "$tmp"/*.enc; do
  dest="out/$(basename "$f" .enc)"
  openssl cms -decrypt -binary -inform DER -in "$f" -inkey "$tmp/key.pem" -out "$dest"
  echo "Saved mobile/$dest"
done
