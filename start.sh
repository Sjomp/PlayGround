#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
PROJECT_DIR="$(pwd -P)"
PORT="${PORT:-3000}"
export PORT
BUILD_DIR="$PROJECT_DIR/dist"
WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
DEPLOYMENT_OUTPUT="$WEB_DIR/deployment-output.json"

# Install dependencies and build when the project provides a package manifest.
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
    /usr/bin/time -p npm ci --no-audit --no-fund
  else
    /usr/bin/time -p npm install --no-audit --no-fund
  fi
  if /usr/bin/time -p node -e "const p = require('./package.json'); process.exit(p.scripts && p.scripts.build ? 0 : 1)"; then
    /usr/bin/time -p npm run build
  fi
  if [[ ! -f "$BUILD_DIR/index.html" ]]; then
    /usr/bin/time -p mkdir -p "$BUILD_DIR"
    /usr/bin/time -p cp -R "$PROJECT_DIR/index.html" "$PROJECT_DIR/styles.css" "$PROJECT_DIR/src" "$PROJECT_DIR/assets" "$BUILD_DIR/"
  fi
else
  # Static project: assemble a self-contained build directory inside the project.
  /usr/bin/time -p rm -rf "$BUILD_DIR"
  /usr/bin/time -p mkdir -p "$BUILD_DIR"
  /usr/bin/time -p cp -R "$PROJECT_DIR/index.html" "$PROJECT_DIR/styles.css" "$PROJECT_DIR/src" "$PROJECT_DIR/assets" "$BUILD_DIR/"
fi

/usr/bin/time -p mkdir -p "$WEB_DIR"
/usr/bin/time -p node -e "require('node:fs').writeFileSync(process.argv[1], JSON.stringify({ project: process.argv[2], directory: process.argv[3] }))" \
  "$DEPLOYMENT_OUTPUT" "$PROJECT_DIR" "$BUILD_DIR"

cd "$BUILD_DIR"
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0
