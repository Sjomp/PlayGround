#!/bin/bash
#
# WEGWIJS game bootstrapper.
#
# Checks the manifest on the fixed GitHub release tag "wegwijs-port", compares
# its version with the installed game, downloads and verifies the update
# archive, then swaps only the game/ directory. retsurf-data/ (profile, site
# data and saves) is never touched. Any network, manifest, checksum or unpack
# error leaves the locally installed game in place.

GAMEDIR="${1:-${WEGWIJS_GAMEDIR:-$(cd "$(dirname "$0")" && pwd)}}"
GAMEDIR="${GAMEDIR%/}"
LOG="${WEGWIJS_UPDATE_LOG:-$GAMEDIR/update.log}"
MANIFEST_URL="${WEGWIJS_MANIFEST_URL:-https://github.com/Sjomp/PlayGround/releases/download/wegwijs-port/manifest.json}"
VERSION_FILE="$GAMEDIR/game-version"
TMP="$GAMEDIR/.update-tmp"

if [ -f "$LOG" ]; then
  mv -f "$LOG" "$LOG.prev" 2>/dev/null
fi
: > "$LOG"

log() {
  printf '[bootstrap] %s\n' "$*" >> "$LOG"
}

cleanup() {
  rm -rf "$TMP" 2>/dev/null
}

download() {
  local url="$1"
  local out="$2"
  local max_time="$3"

  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --connect-timeout 4 --max-time "$max_time" -o "$out" "$url" 2>> "$LOG"
    return $?
  fi
  if command -v wget >/dev/null 2>&1; then
    wget -q -T "$max_time" -O "$out" "$url" 2>> "$LOG"
    return $?
  fi
  log "geen curl of wget beschikbaar; offline verder"
  return 1
}

manifest_field() {
  local field="$1"
  local file="$2"
  sed -n 's/.*"'"$field"'"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$file" | head -n 1 | tr -d '\r'
}

sha256_of() {
  local file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" 2>/dev/null | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$file" 2>/dev/null | awk '{print $1}'
  elif command -v openssl >/dev/null 2>&1; then
    openssl dgst -sha256 "$file" 2>/dev/null | awk '{print $NF}'
  fi
}

if [ "${WEGWIJS_UPDATE_DISABLE:-0}" = "1" ]; then
  log "updatecontrole uitgeschakeld; lokale game wordt gebruikt"
  exit 0
fi

if [ ! -d "$GAMEDIR" ]; then
  log "portmap $GAMEDIR bestaat niet"
  exit 0
fi

rm -rf "$TMP"
if ! mkdir -p "$TMP"; then
  log "kan tijdelijke map niet aanmaken; lokale game wordt gebruikt"
  exit 0
fi
trap cleanup EXIT INT TERM

MANIFEST="$TMP/manifest.json"
if ! download "$MANIFEST_URL" "$MANIFEST" 8; then
  log "manifest niet bereikbaar; lokale game wordt gebruikt"
  exit 0
fi

version="$(manifest_field version "$MANIFEST")"
url="$(manifest_field url "$MANIFEST")"
expected_sha="$(manifest_field sha256 "$MANIFEST" | tr 'A-F' 'a-f' | tr -d '[:space:]')"

case "$version" in
  ''|*[!A-Za-z0-9._-]*)
    log "ongeldige manifestversie; lokale game wordt gebruikt"
    exit 0
    ;;
esac
case "$url" in
  https://*|http://*|file://*) ;;
  *)
    log "ongeldige manifest-URL; lokale game wordt gebruikt"
    exit 0
    ;;
esac
if [ "${#expected_sha}" -ne 64 ]; then
  log "ongeldige sha256 in manifest; lokale game wordt gebruikt"
  exit 0
fi
case "$expected_sha" in
  *[!0-9a-f]*)
    log "ongeldige sha256 in manifest; lokale game wordt gebruikt"
    exit 0
    ;;
esac

installed="$(tr -d '[:space:]' < "$VERSION_FILE" 2>/dev/null || true)"
if [ "$installed" = "$version" ] && [ -f "$GAMEDIR/game/play.html" ]; then
  log "game is al bijgewerkt naar versie $version"
  exit 0
fi

ARCHIVE="$TMP/wegwijs-game.tar.gz"
if ! download "$url" "$ARCHIVE" 60; then
  log "update-archief niet bereikbaar; lokale game wordt gebruikt"
  exit 0
fi

actual_sha="$(sha256_of "$ARCHIVE" | tr 'A-F' 'a-f')"
if [ "$actual_sha" != "$expected_sha" ]; then
  log "sha256-controle mislukt (verwacht $expected_sha, kreeg ${actual_sha:-geen}); lokale game wordt gebruikt"
  exit 0
fi

if tar -tzf "$ARCHIVE" 2>/dev/null | grep -Eq '(^|/)\.\.(/|$)'; then
  log "archief bevat onveilige paden; lokale game wordt gebruikt"
  exit 0
fi

if ! mkdir -p "$TMP/game" || ! tar -xzf "$ARCHIVE" -C "$TMP/game" 2>> "$LOG"; then
  log "uitpakken mislukt; lokale game wordt gebruikt"
  exit 0
fi
if [ ! -f "$TMP/game/play.html" ]; then
  log "update mist play.html; lokale game wordt gebruikt"
  exit 0
fi

rm -rf "$GAMEDIR/game.new" "$GAMEDIR/game.old"
if ! mv "$TMP/game" "$GAMEDIR/game.new"; then
  log "kan nieuwe game niet klaarzetten; lokale game wordt gebruikt"
  exit 0
fi

if [ -d "$GAMEDIR/game" ]; then
  if ! mv "$GAMEDIR/game" "$GAMEDIR/game.old"; then
    rm -rf "$GAMEDIR/game.new"
    log "kan oude game niet bewaren; lokale game wordt gebruikt"
    exit 0
  fi
fi

if mv "$GAMEDIR/game.new" "$GAMEDIR/game"; then
  rm -rf "$GAMEDIR/game.old"
  if printf '%s\n' "$version" > "$VERSION_FILE.tmp" &&
    mv -f "$VERSION_FILE.tmp" "$VERSION_FILE"; then
    log "bijgewerkt naar versie $version"
  else
    rm -f "$VERSION_FILE.tmp"
    log "game bijgewerkt naar $version, maar versiemarkering opslaan mislukte"
  fi
else
  if [ -d "$GAMEDIR/game.old" ]; then
    mv "$GAMEDIR/game.old" "$GAMEDIR/game" 2>/dev/null
  fi
  rm -rf "$GAMEDIR/game.new"
  log "wisselen mislukt; lokale game wordt gebruikt"
fi

exit 0
