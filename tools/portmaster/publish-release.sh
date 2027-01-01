#!/usr/bin/env bash
#
# Build and publish the WEGWIJS PortMaster zip + auto-update assets under the
# fixed GitHub release tag "wegwijs-port".
#
# Requires an authenticated gh CLI or GH_TOKEN with contents:write.
# Usage: tools/portmaster/publish-release.sh [output-dir]

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${1:-$ROOT/dist/wegwijs-release}"
TAG="${WEGWIJS_RELEASE_TAG:-wegwijs-port}"
REPO="${GITHUB_REPOSITORY:-Sjomp/PlayGround}"
TARGET="${WEGWIJS_RELEASE_TARGET:-$(git -C "$ROOT" rev-parse HEAD)}"

if ! command -v gh >/dev/null 2>&1; then
  echo "gh CLI is nodig om de release te publiceren." >&2
  exit 1
fi

if [ -z "${GH_TOKEN:-${GITHUB_TOKEN:-}}" ]; then
  echo "Stel GH_TOKEN (of GITHUB_TOKEN) in met contents:write." >&2
  exit 1
fi

bash "$ROOT/tools/portmaster/build-release.sh" "$OUT"

if gh release view "$TAG" --repo "$REPO" >/dev/null 2>&1; then
  gh release upload "$TAG" "$OUT"/* --repo "$REPO" --clobber
else
  gh release create "$TAG" "$OUT"/* \
    --repo "$REPO" \
    --target "$TARGET" \
    --title "WEGWIJS (PortMaster)" \
    --notes "WEGWIJS voor PortMaster op muOS/RG35XX SP. retsurf wordt apart via PortMaster geïnstalleerd. De game werkt zichzelf automatisch bij via manifest.json en wegwijs-game.tar.gz; WEGWIJS.zip is het installatiepakket."
fi
