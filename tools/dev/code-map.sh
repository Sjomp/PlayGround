#!/usr/bin/env bash
#
# Print the section map of the game source so a change can be located quickly
# without reading whole files. With arguments, grep those terms instead.
# Usage: tools/dev/code-map.sh [zoekterm ...]

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

if [ "$#" -gt 0 ]; then
  grep -rnEi --include='*.js' --include='*.css' --include='*.html' "$*" src index.html styles.css | head -n 80
  exit 0
fi

python3 - <<'PY'
import pathlib
import re

files = sorted(pathlib.Path('src').glob('*.js'))
for path in files:
    lines = path.read_text().splitlines()
    sections = []
    for i, line in enumerate(lines):
        if line.startswith('/* ---- '):
            sections.append((i + 1, line[8:].replace('---- */', '').strip()))
            continue
        m = re.match(r'^/\*  (.+?)\s{2,}\*/$', line)
        if m:
            title = m.group(1).strip()
            if title and not set(title) <= {'-'}:
                sections.append((i + 1, title))
    print(f'{path} ({len(lines)} regels)')
    for lineno, title in sections:
        print(f'  {lineno:5d}  {title}')
PY
