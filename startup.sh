#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
PORT=3002 python3 -m http.server 3002
