#!/usr/bin/env bash
# Run the Temper crew for a set number of hours and keep it going if it stops.
# Usage: scripts/overnight.sh <config-file> [hours]
# Keeps the Mac awake with caffeinate. Keep the lid open and the charger plugged in.
set -u

CONFIG="${1:?usage: scripts/overnight.sh <config-file> [hours]}"
HOURS="${2:-8}"
RETRY_WAIT=1800
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
END=$(( $(date +%s) + $(printf '%.0f' "$(awk -v h="$HOURS" 'BEGIN { print h * 3600 }')") ))

say() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

if command -v caffeinate >/dev/null 2>&1; then
  caffeinate -dimsu -w $$ &
fi

say "overnight run for ${HOURS} hours, config ${CONFIG}"
while :; do
  REMAINING=$(( END - $(date +%s) ))
  if [ "$REMAINING" -le 0 ]; then
    say "time is up"
    exit 0
  fi
  HOURS_LEFT="$(awk -v s="$REMAINING" 'BEGIN { printf "%.4f", s / 3600 }')"
  node "$ROOT/dist/cli.js" run --config "$CONFIG" --hours "$HOURS_LEFT"
  CODE=$?
  case "$CODE" in
    0) say "crew finished"; exit 0 ;;
    130) say "stopped by a signal"; exit 130 ;;
    *) say "crew stopped with code ${CODE}; waiting ${RETRY_WAIT}s before resuming" ;;
  esac
  sleep "$RETRY_WAIT"
done
