#!/bin/bash
#
# PortMaster launcher for WEGWIJS on muOS (RG35XX SP and other aarch64 handhelds).
#
# WEGWIJS ships a private copy of the retsurf runtime under wegwijs/retsurf.
# The launcher prefers that bundled binary in kiosk mode; an installed retsurf
# port is still accepted as a fallback. Profile/config/saves live below
# wegwijs/retsurf-data so game updates never touch them.

# Resolved before the cd below: $0 may be relative.
export WEGWIJS_LAUNCHER="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"

XDG_DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}

if [ -n "${WEGWIJS_CONTROLFOLDER:-}" ]; then
  controlfolder="$WEGWIJS_CONTROLFOLDER"
elif [ -d "/opt/system/Tools/PortMaster/" ]; then
  controlfolder="/opt/system/Tools/PortMaster"
elif [ -d "/opt/tools/PortMaster/" ]; then
  controlfolder="/opt/tools/PortMaster"
elif [ -d "/mnt/mmc/MUOS/PortMaster/" ]; then
  controlfolder="/mnt/mmc/MUOS/PortMaster"
elif [ -d "/mnt/sdcard/MUOS/PortMaster/" ]; then
  controlfolder="/mnt/sdcard/MUOS/PortMaster"
elif [ -d "$XDG_DATA_HOME/PortMaster/" ]; then
  controlfolder="$XDG_DATA_HOME/PortMaster"
else
  controlfolder="/roms/ports/PortMaster"
fi

if [ -f "$controlfolder/control.txt" ]; then
  source "$controlfolder/control.txt"
  if [ -f "${controlfolder}/mod_${CFW_NAME:-}.txt" ]; then
    source "${controlfolder}/mod_${CFW_NAME:-}.txt"
  fi
  if type get_controls >/dev/null 2>&1; then
    get_controls
  fi
fi

if [ -n "${WEGWIJS_GAMEDIR:-}" ]; then
  GAMEDIR="$WEGWIJS_GAMEDIR"
elif [ -n "${directory:-}" ]; then
  case "$directory" in
    /*) PORTS_BASE="$directory" ;;
    *) PORTS_BASE="/$directory" ;;
  esac
  GAMEDIR="$PORTS_BASE/ports/wegwijs"
else
  GAMEDIR="$(cd "$(dirname "$WEGWIJS_LAUNCHER")" && pwd)/wegwijs"
fi
GAMEDIR="${GAMEDIR%/}"

if ! mkdir -p "$GAMEDIR"; then
  echo "ERROR: kan $GAMEDIR niet aanmaken" >&2
  exit 1
fi

# A crashed run's log survives the relaunch.
mv -f "$GAMEDIR/log.txt" "$GAMEDIR/log.prev.txt" 2>/dev/null
mv -f "$GAMEDIR/retsurf.log" "$GAMEDIR/retsurf.prev.log" 2>/dev/null
: > "$GAMEDIR/log.txt" && exec > >(tee -a "$GAMEDIR/log.txt") 2>&1

log() { printf '[wegwijs] %s\n' "$*"; }
log "start $(date '+%Y-%m-%d %H:%M:%S')"
log "GAMEDIR=$GAMEDIR"

DATA_DIR="$GAMEDIR/retsurf-data"
mkdir -p "$DATA_DIR" "$GAMEDIR/downloads"

# Keep Game Mode on the standard Gamepad API mapping, while preserving the rest
# of the user's retsurf config (settings, bookmarks, site data and saves).
ensure_gamepad_config() {
  local cfg="$1"
  local tmp="${cfg}.tmp"

  if [ ! -s "$cfg" ]; then
    printf '[game_mode]\ninput_map = "gamepad"\n' > "$cfg"
    return 0
  fi

  awk '
    function finish_section() {
      if (in_gm && !found) {
        print "input_map = \"gamepad\""
        found = 1
      }
    }
    BEGIN { in_gm = 0; found = 0; seen_gm = 0 }
    /^[[:space:]]*\[/ {
      finish_section()
      line = $0
      sub(/\r$/, "", line)
      if (line ~ /^[[:space:]]*\[game_mode\][[:space:]]*(#.*)?$/) {
        in_gm = 1
        seen_gm = 1
        found = 0
        print line
        next
      }
      in_gm = 0
      print line
      next
    }
    {
      line = $0
      sub(/\r$/, "", line)
      if (in_gm && line ~ /^[[:space:]]*input_map[[:space:]]*=/) {
        if (!found) {
          print "input_map = \"gamepad\""
          found = 1
        }
        next
      }
      print line
    }
    END {
      finish_section()
      if (!seen_gm) {
        print "[game_mode]"
        print "input_map = \"gamepad\""
      }
    }
  ' "$cfg" > "$tmp" && [ -s "$tmp" ] && mv "$tmp" "$cfg"
  rm -f "$tmp" 2>/dev/null
}

ensure_toml_value() {
  local cfg="$1" section="$2" key="$3" value="$4" tmp="${cfg}.tmp"

  awk -v section="$section" -v key="$key" -v value="$value" '
    function finish_section() {
      if (in_sec && !found) {
        print key " = " value
        found = 1
      }
    }
    BEGIN { in_sec = 0; found = 0; seen = 0 }
    /^[[:space:]]*\[/ {
      finish_section()
      line = $0
      sub(/\r$/, "", line)
      if (line ~ "^[[:space:]]*\\[" section "\\][[:space:]]*(#.*)?$") {
        in_sec = 1
        seen = 1
        found = 0
        print line
        next
      }
      in_sec = 0
      print line
      next
    }
    {
      line = $0
      sub(/\r$/, "", line)
      if (in_sec && line ~ "^[[:space:]]*" key "[[:space:]]*=") {
        if (!found) {
          print key " = " value
          found = 1
        }
        next
      }
      print line
    }
    END {
      finish_section()
      if (!seen) {
        print "[" section "]"
        print key " = " value
      }
    }
  ' "$cfg" > "$tmp" && [ -s "$tmp" ] && mv "$tmp" "$cfg"
  rm -f "$tmp" 2>/dev/null
}

ensure_gamepad_config "$DATA_DIR/config.toml"
# WEGWIJS gebruikt dit privéprofiel alleen lokaal in kioskmodus. Houd
# netwerkacties en extra tabs uit zodat de eerste start niet blijft hangen.
ensure_toml_value "$DATA_DIR/config.toml" "adblock" "enabled" "false"
ensure_toml_value "$DATA_DIR/config.toml" "update" "auto_check" "false"
ensure_toml_value "$DATA_DIR/config.toml" "browser" "restore_tabs" "false"
ensure_toml_value "$DATA_DIR/config.toml" "performance" "loaded_tabs" "1"

# Keep Start free for WEGWIJS (Opties). Start+Select still quits through
# PortMaster/retsurf; L3+R3 is the fallback browser Quick Access gesture.
if [ ! -f "$DATA_DIR/bindings.toml" ]; then
  cat > "$DATA_DIR/bindings.toml" <<'EOF'
# WEGWIJS gebruikt Start voor Opties in de game. De standaard Quick Access-plek
# van retsurf ligt daarom op een gecombineerde stickklik die op de RG35XX SP
# niet aanwezig is. Start + Select sluit de game nog steeds af.
[gamepad]
start = "none"
"l3+r3" = "quick_access"
EOF
fi

# Manifest check + atomic game update. Failures are logged and ignored so the
# installed game always starts offline.
if [ -f "$GAMEDIR/bootstrap.sh" ]; then
  bash "$GAMEDIR/bootstrap.sh" "$GAMEDIR" || true
else
  log "bootstrap.sh ontbreekt; lokale game wordt gebruikt."
fi

PLAY_HTML="$GAMEDIR/game/play.html"
if [ ! -f "$PLAY_HTML" ]; then
  echo "ERROR: game niet gevonden op $PLAY_HTML" >&2
  exit 1
fi

find_retsurf() {
  local candidate
  local sibling="${GAMEDIR%/*}/retsurf"

  for candidate in \
    "${WEGWIJS_RETSURF:-}" \
    "${RETSURF_BIN:-}" \
    "$GAMEDIR/retsurf/retsurf.aarch64" \
    "$GAMEDIR/retsurf/retsurf" \
    "$sibling/retsurf.aarch64" \
    "$sibling/retsurf" \
    "/mnt/mmc/ports/retsurf/retsurf.aarch64" \
    "/mnt/sdcard/ports/retsurf/retsurf.aarch64" \
    "/roms/ports/retsurf/retsurf.aarch64"; do
    [ -n "$candidate" ] || continue
    if [ -x "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done

  if command -v retsurf >/dev/null 2>&1; then
    command -v retsurf
    return 0
  fi
  return 1
}

# Some zip extractors drop execute bits; restore it for the bundled runtime.
if [ -f "$GAMEDIR/retsurf/retsurf.aarch64" ] && [ ! -x "$GAMEDIR/retsurf/retsurf.aarch64" ]; then
  chmod +x "$GAMEDIR/retsurf/retsurf.aarch64" 2>/dev/null || true
fi

RETSURF_BIN="$(find_retsurf || true)"
if [ -z "$RETSURF_BIN" ]; then
  echo "ERROR: retsurf is niet gevonden. Installeer WEGWIJS.zip opnieuw (de runtime zit daarin) of installeer de retsurf-port via PortMaster." >&2
  exit 1
fi

RETSURF_DIR="$(cd "$(dirname "$RETSURF_BIN")" && pwd)"
log "retsurf=$RETSURF_BIN"
log "retsurf-versie=$("$RETSURF_BIN" --version 2>&1 | head -n 1)"
log "game-versie=$(tr -d '[:space:]' < "$GAMEDIR/game-version" 2>/dev/null || echo onbekend)"

# Reuse the retsurf port's private libraries when the firmware lacks one.
if [ -d "$RETSURF_DIR/libs" ] &&
  LD_TRACE_LOADED_OBJECTS=1 "$RETSURF_BIN" 2>/dev/null | grep -q "not found"; then
  echo "retsurf: valt terug op de eigen libs/ map"
  export LD_LIBRARY_PATH="$RETSURF_DIR/libs${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi

# Firmwares without /etc/fonts/fonts.conf need retsurf's bundled fontconfig map.
fonts_in="$RETSURF_DIR/etc/fonts/fonts.conf.in"
fonts_conf="$DATA_DIR/fonts.conf"
if [ ! -f /etc/fonts/fonts.conf ] && [ -f "$fonts_in" ]; then
  if [ ! -s "$fonts_conf" ] || [ "$fonts_in" -nt "$fonts_conf" ] ||
    ! grep -q "$RETSURF_DIR" "$fonts_conf"; then
    sed "s|@GAMEDIR@|$RETSURF_DIR|g" "$fonts_in" > "$fonts_conf"
  fi
  export FONTCONFIG_FILE="$fonts_conf"
fi

[ -f "$RETSURF_DIR/swap-tuning.on" ] && export RETSURF_SWAP_TUNING=1

export HOME="$GAMEDIR"
export XDG_DATA_HOME="$GAMEDIR"
export SDL_GAMECONTROLLERCONFIG="${RETSURF_GAMECONTROLLERCONFIG:-${sdl_controllerconfig:-}}"
export RETSURF_DATA_DIR="$DATA_DIR"
export RETSURF_CONFIG="$DATA_DIR/config.toml"
export RETSURF_DOWNLOAD_DIR="$GAMEDIR/downloads"
# Bewaar de browserlog naast log.txt, zodat een zwart scherm te diagnosticeren is.
export RETSURF_LOG_FILE="$GAMEDIR/retsurf.log"
export RETSURF_LOG_LEVEL="${RETSURF_LOG_LEVEL:-info}"

cd "$GAMEDIR"

if [ -n "${GPTOKEYB:-}" ]; then
  $GPTOKEYB "$(basename "$RETSURF_BIN")" &
fi
if type pm_platform_helper >/dev/null 2>&1; then
  pm_platform_helper "$RETSURF_BIN"
fi

RETSURF_HELP="$("$RETSURF_BIN" --help 2>&1 || true)"
if printf '%s\n' "$RETSURF_HELP" | grep -q -- '--kiosk'; then
  log "start retsurf --kiosk"
  "$RETSURF_BIN" --kiosk "$PLAY_HTML"
elif printf '%s\n' "$RETSURF_HELP" | grep -q -- '--game-mode'; then
  log "start retsurf --game-mode (oudere retsurf zonder --kiosk)"
  "$RETSURF_BIN" --game-mode "$PLAY_HTML"
else
  log "start retsurf zonder kioskoptie (onbekende retsurf-versie)"
  "$RETSURF_BIN" "$PLAY_HTML"
fi
WEGWIJS_EXIT=$?
log "retsurf gestopt met code $WEGWIJS_EXIT"

if type pm_finish >/dev/null 2>&1; then
  pm_finish
fi
exit "$WEGWIJS_EXIT"
