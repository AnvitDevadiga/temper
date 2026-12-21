#!/usr/bin/env bash
# Run one Tirion build task headlessly on the Temper repo and record the run.
# Usage: run-tirion.sh <task-file.md> <model> [timeoutSec]
set -u

TASK="${1:?usage: run-tirion.sh <task-file.md> <model> [timeoutSec]}"
MODEL="${2:?model}"
TIMEOUT="${3:-1200}"
OUT="${TASK%.md}"
REPO="$(cd "$(dirname "$0")/../.." && pwd)"

export TIRION_BUILD_PROVIDER_PROFILE=claude_code
START="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
tirion --cd "$REPO" \
  --prompt "Do the task described on stdin. When finished, reply with one short sentence." \
  --access workspace \
  --prompt-permission-mode fail-on-ask \
  --timeout "$TIMEOUT" \
  --max-model-requests 80 \
  --format result-json \
  --build-base-model "$MODEL" \
  --no-subagents \
  --no-memory-auto-save \
  < "$TASK" > "$OUT.result.json" 2> "$OUT.stderr.log"
CODE=$?
printf '{"task":"%s","model":"%s","started":"%s","ended":"%s","exit":%s}\n' \
  "$(basename "$TASK")" "$MODEL" "$START" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$CODE" \
  >> "$(dirname "$TASK")/tirion-runs.jsonl"
exit "$CODE"
