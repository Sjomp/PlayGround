#!/usr/bin/env bash
#
# Incrementally copy changed game files to dist/ for the live preview server.
# Usage:
#   tools/dev/sync-preview.sh                 # sync index/styles/src/assets
#   tools/dev/sync-preview.sh src/game.js     # sync specific files/folders
#
# Only files whose contents differ are copied, so this is safe to run often.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DIST="${WEGWIJS_DIST:-$ROOT/dist}"
CHANGED=0
TOTAL=0

sync_file() {
  local src="$1"
  local rel="${src#"$ROOT"/}"
  local dst="$DIST/$rel"

  [ -f "$src" ] || return 1
  TOTAL=$((TOTAL + 1))
  if [ -f "$dst" ] && cmp -s "$src" "$dst"; then
    return 0
  fi
  mkdir -p "$(dirname "$dst")"
  cp "$src" "$dst"
  CHANGED=$((CHANGED + 1))
}

sync_path() {
  local p="$1"
  local src

  case "$p" in
    "$ROOT"/*) src="$p" ;;
    /*) echo "Pad buiten de repo: $p" >&2; return 1 ;;
    *) src="$ROOT/$p" ;;
  esac

  if [ -d "$src" ]; then
    local file
    while IFS= read -r -d '' file; do
      sync_file "$file"
    done < <(find "$src" -type f -print0)
  elif [ -f "$src" ]; then
    sync_file "$src"
  else
    echo "Bestand of map niet gevonden: $p" >&2
    return 1
  fi
}

if [ "$#" -gt 0 ]; then
  for target in "$@"; do sync_path "$target"; done
else
  for target in index.html styles.css src assets; do sync_path "$target"; done
fi

echo "$CHANGED van $TOTAL bestand(en) gesynct naar ${DIST#"$ROOT"/}"
