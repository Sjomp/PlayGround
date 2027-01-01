#!/usr/bin/env bash
#
# Build the WEGWIJS PortMaster package and automatic-update release assets.
#
# Output directory (default: dist/wegwijs-release):
#   WEGWIJS.zip            PortMaster install zip (launcher + wegwijs/ incl. retsurf runtime)
#   wegwijs-game.tar.gz    game-only update archive (play.html, styles.css, src/, assets/)
#   manifest.json          update manifest read by bootstrap.sh
#   SHA256SUMS             checksums for all release files
#
# The install zip bundles the pinned retsurf PortMaster runtime under
# wegwijs/retsurf. Game updates stay small and never replace that runtime.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${1:-$ROOT/dist/wegwijs-release}"
TAG="${WEGWIJS_RELEASE_TAG:-wegwijs-port}"
REPO="${GITHUB_REPOSITORY:-Sjomp/PlayGround}"
BASE_URL="${WEGWIJS_RELEASE_BASE_URL:-https://github.com/$REPO/releases/download/$TAG}"
RETSURF_VERSION="${RETSURF_VERSION:-v0.15.0}"
RETSURF_PORTMASTER_URL="${RETSURF_PORTMASTER_URL:-https://github.com/mxmgorin/retsurf/releases/download/$RETSURF_VERSION/retsurf-portmaster.zip}"
RETSURF_PORTMASTER_SHA256="${RETSURF_PORTMASTER_SHA256:-fa858a68a73efeb55e85c13efce32c2933e875470d0f73293fe8c364a6d2da74}"
RETSURF_PORTMASTER_ZIP="${RETSURF_PORTMASTER_ZIP:-}"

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

for tool in zip unzip sha256sum; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "$tool is nodig om het PortMaster-pakket te bouwen." >&2
    exit 1
  fi
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Fetch (or reuse) the pinned retsurf PortMaster zip and verify its checksum.
if [ -z "$RETSURF_PORTMASTER_ZIP" ]; then
  RETSURF_PORTMASTER_ZIP="$TMP/retsurf-portmaster.zip"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --connect-timeout 10 --max-time 300 -o "$RETSURF_PORTMASTER_ZIP" "$RETSURF_PORTMASTER_URL"
  elif command -v wget >/dev/null 2>&1; then
    wget -q -T 300 -O "$RETSURF_PORTMASTER_ZIP" "$RETSURF_PORTMASTER_URL"
  else
    echo "curl of wget is nodig om retsurf $RETSURF_VERSION op te halen." >&2
    exit 1
  fi
fi
if [ ! -f "$RETSURF_PORTMASTER_ZIP" ]; then
  echo "retsurf-archief niet gevonden: $RETSURF_PORTMASTER_ZIP" >&2
  exit 1
fi
actual_retsurf_sha="$(sha256sum "$RETSURF_PORTMASTER_ZIP" | awk '{print $1}')"
if [ "$actual_retsurf_sha" != "$RETSURF_PORTMASTER_SHA256" ]; then
  echo "retsurf-sha256 klopt niet (verwacht $RETSURF_PORTMASTER_SHA256, kreeg $actual_retsurf_sha)." >&2
  exit 1
fi
if unzip -Z1 "$RETSURF_PORTMASTER_ZIP" | grep -Eq '(^|/)\.\.(/|$)'; then
  echo "retsurf-archief bevat onveilige paden." >&2
  exit 1
fi
if ! unzip -q "$RETSURF_PORTMASTER_ZIP" 'retsurf/*' -d "$TMP/retsurf-pkg" ||
  [ ! -f "$TMP/retsurf-pkg/retsurf/retsurf.aarch64" ]; then
  echo "retsurf-archief mist retsurf/retsurf.aarch64." >&2
  exit 1
fi

STAGE="$TMP/stage"
GAME_ARCHIVE_DIR="$TMP/game-archive"
mkdir -p "$STAGE/wegwijs/game" "$STAGE/wegwijs/retsurf" "$GAME_ARCHIVE_DIR"

# Launcher and PortMaster metadata/profile defaults.
cp "$ROOT/packaging/portmaster/WEGWIJS.sh" "$STAGE/WEGWIJS.sh"
cp -R "$ROOT/packaging/portmaster/wegwijs/." "$STAGE/wegwijs/"
chmod +x "$STAGE/WEGWIJS.sh" "$STAGE/wegwijs/bootstrap.sh"

# Bundle the retsurf runtime privately inside the WEGWIJS port folder. It is
# not registered as a separate port, and licensing files are preserved.
cp -R "$TMP/retsurf-pkg/retsurf/." "$STAGE/wegwijs/retsurf/"
rm -f "$STAGE/wegwijs/retsurf/port.json" \
  "$STAGE/wegwijs/retsurf/gameinfo.xml" \
  "$STAGE/wegwijs/retsurf/screenshot.png" \
  "$STAGE/wegwijs/retsurf/README.md"
chmod +x "$STAGE/wegwijs/retsurf/retsurf.aarch64"
for required_retsurf in retsurf.aarch64 licenses/LICENSE licenses/NOTICE etc/fonts/fonts.conf.in; do
  if [ ! -f "$STAGE/wegwijs/retsurf/$required_retsurf" ]; then
    echo "retsurf-runtime mist $required_retsurf" >&2
    exit 1
  fi
done

# Game runtime files: index.html is shipped as game/play.html for the kiosk launch.
cp "$ROOT/index.html" "$GAME_ARCHIVE_DIR/play.html"
cp "$ROOT/styles.css" "$GAME_ARCHIVE_DIR/styles.css"
cp -R "$ROOT/src" "$GAME_ARCHIVE_DIR/src"
cp -R "$ROOT/assets" "$GAME_ARCHIVE_DIR/assets"

# The game-only update archive must stay free of the runtime binary. It is
# shipped in WEGWIJS.zip under wegwijs/retsurf and preserved across updates.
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
