#!/usr/bin/env bash
#
# Build the WEGWIJS PortMaster package and automatic-update release assets.
#
# Output directory (default: dist/wegwijs-release):
#   WEGWIJS.zip            PortMaster install zip (launcher + wegwijs/ folder)
#   wegwijs-game.tar.gz    game-only update archive (play.html, styles.css, src/, assets/)
#   manifest.json          update manifest read by bootstrap.sh
#   SHA256SUMS             checksums for all release files
#
# retsurf is intentionally never included in any asset.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${1:-$ROOT/dist/wegwijs-release}"
TAG="${WEGWIJS_RELEASE_TAG:-wegwijs-port}"
REPO="${GITHUB_REPOSITORY:-Sjomp/PlayGround}"
BASE_URL="${WEGWIJS_RELEASE_BASE_URL:-https://github.com/$REPO/releases/download/$TAG}"

if [ -n "${WEGWIJS_VERSION:-}" ]; then
  VERSION="$WEGWIJS_VERSION"
elif git -C "$ROOT" rev-parse --short=12 HEAD >/dev/null 2>&1; then
  VERSION="$(git -C "$ROOT" rev-parse --short=12 HEAD)"
  if ! git -C "$ROOT" diff --quiet -- index.html styles.css src assets packaging/portmaster 2>/dev/null ||
    [ -n "$(git -C "$ROOT" ls-files --others --exclude-standard -- src assets packaging/portmaster)" ]; then
    VERSION="${VERSION}-dirty"
  fi
else
  VERSION="$(date -u +%Y%m%d%H%M%S)"
fi

for required in \
  "$ROOT/index.html" \
  "$ROOT/styles.css" \
  "$ROOT/packaging/portmaster/WEGWIJS.sh" \
  "$ROOT/packaging/portmaster/wegwijs/bootstrap.sh" \
  "$ROOT/packaging/portmaster/wegwijs/port.json" \
  "$ROOT/packaging/portmaster/wegwijs/gameinfo.xml" \
  "$ROOT/packaging/portmaster/wegwijs/README.md" \
  "$ROOT/packaging/portmaster/wegwijs/retsurf-data/config.toml" \
  "$ROOT/packaging/portmaster/wegwijs/retsurf-data/bindings.toml"; do
  if [ ! -f "$required" ]; then
    echo "Ontbrekend bestand: $required" >&2
    exit 1
  fi
done

if ! command -v zip >/dev/null 2>&1; then
  echo "zip is nodig om het PortMaster-pakket te bouwen." >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

STAGE="$TMP/stage"
GAME_ARCHIVE_DIR="$TMP/game-archive"
mkdir -p "$STAGE/wegwijs/game" "$GAME_ARCHIVE_DIR"

# Launcher and PortMaster metadata/profile defaults.
cp "$ROOT/packaging/portmaster/WEGWIJS.sh" "$STAGE/WEGWIJS.sh"
cp -R "$ROOT/packaging/portmaster/wegwijs/." "$STAGE/wegwijs/"
chmod +x "$STAGE/WEGWIJS.sh" "$STAGE/wegwijs/bootstrap.sh"

# Game runtime files: index.html is shipped as game/play.html for the kiosk launch.
cp "$ROOT/index.html" "$GAME_ARCHIVE_DIR/play.html"
cp "$ROOT/styles.css" "$GAME_ARCHIVE_DIR/styles.css"
cp -R "$ROOT/src" "$GAME_ARCHIVE_DIR/src"
cp -R "$ROOT/assets" "$GAME_ARCHIVE_DIR/assets"

# Do not ship retsurf or any large binary/runtime from this repo by accident.
UNEXPECTED="$(find "$GAME_ARCHIVE_DIR" -type f \( -name 'retsurf' -o -name 'retsurf.*' -o -name '*.so' \) -print)"
if [ -n "$UNEXPECTED" ]; then
  echo "Onverwachte runtimebibliotheek in gamebestanden: $UNEXPECTED" >&2
  exit 1
fi

cp -R "$GAME_ARCHIVE_DIR/." "$STAGE/wegwijs/game/"
printf '%s\n' "$VERSION" > "$STAGE/wegwijs/game-version"

rm -rf "$OUT"
mkdir -p "$OUT"

tar -czf "$OUT/wegwijs-game.tar.gz" -C "$GAME_ARCHIVE_DIR" .

(
  cd "$STAGE"
  zip -qr "$OUT/WEGWIJS.zip" WEGWIJS.sh wegwijs
)

ARCHIVE_SHA="$(sha256sum "$OUT/wegwijs-game.tar.gz" | awk '{print $1}')"
ARCHIVE_SIZE="$(wc -c < "$OUT/wegwijs-game.tar.gz" | tr -d ' ')"
BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

cat > "$OUT/manifest.json" <<EOF
{
  "version": "$VERSION",
  "url": "$BASE_URL/wegwijs-game.tar.gz",
  "sha256": "$ARCHIVE_SHA",
  "size": $ARCHIVE_SIZE,
  "built_at": "$BUILT_AT"
}
EOF

(
  cd "$OUT"
  sha256sum WEGWIJS.zip wegwijs-game.tar.gz manifest.json > SHA256SUMS
)

echo "Versie: $VERSION"
echo "Release-tag: $TAG"
echo "Assets in: $OUT"
ls -lh "$OUT"
