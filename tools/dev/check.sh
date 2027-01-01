#!/usr/bin/env bash
#
# Fast static checks for WEGWIJS. No browser needed.
# Usage: tools/dev/check.sh [--release]
#   --release  also build the PortMaster zip/update assets into dist/wegwijs-release

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

WITH_RELEASE=0
for arg in "$@"; do
  case "$arg" in
    --release) WITH_RELEASE=1 ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) echo "Onbekende optie: $arg" >&2; exit 2 ;;
  esac
done

for file in src/*.js; do
  node --check "$file"
done

for script in \
  packaging/portmaster/WEGWIJS.sh \
  packaging/portmaster/wegwijs/bootstrap.sh \
  tools/portmaster/build-release.sh \
  tools/portmaster/publish-release.sh \
  tools/dev/sync-preview.sh \
  tools/dev/code-map.sh \
  start.sh capture.sh; do
  [ -f "$script" ] || continue
  bash -n "$script"
done

python3 - <<'PY'
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET

root = pathlib.Path('.')

json.loads((root / 'packaging/portmaster/wegwijs/port.json').read_text())
for path in root.glob('**/*.json'):
    if any(part in {'.git', 'dist', 'node_modules'} for part in path.parts):
        continue
    json.loads(path.read_text())

ET.parse(root / 'packaging/portmaster/wegwijs/gameinfo.xml')

html = (root / 'index.html').read_text()
missing = []
for url in re.findall(r'(?:src|href)="([^"]+)"', html):
    if url.startswith(('#', 'data:', 'http://', 'https://')):
        continue
    rel = url.split('?', 1)[0].split('#', 1)[0]
    if rel and not (root / rel).exists():
        missing.append(url)
if missing:
    print('Ontbrekende lokale verwijzingen in index.html:', ', '.join(sorted(set(missing))), file=sys.stderr)
    sys.exit(1)
PY

git diff --check

if [ "$WITH_RELEASE" = "1" ]; then
  bash tools/portmaster/build-release.sh "$ROOT/dist/wegwijs-release" >/dev/null
  echo "Release-assets gebouwd in dist/wegwijs-release"
fi

echo "OK: JavaScript, shell, JSON/XML, HTML-verwijzingen en git-diff gecontroleerd"
