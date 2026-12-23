#!/usr/bin/env bash
# Table of the smoke test steps (#156) in the summary of the run: passed, failed, or not
# run (a step after a failure is skipped). Run as the last step, even after a failure.
set -euo pipefail

dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
STATE=${SMOKE_STATE:-${RUNNER_TEMP:-/tmp}/smoke}
results="$STATE/results"
summary=${GITHUB_STEP_SUMMARY:-/dev/stdout}

passed=0
total=0
rows=()
for file in "$dir"/[0-9]*.sh; do
  name=$(basename "$file" .sh)
  # Line 2 of each script: "# Smoke test: <what it checks>."
  title=$(sed -n '2s/^# Smoke test: //p' "$file")
  code=$( (grep -E "^$name [0-9]+$" "$results" 2>/dev/null || true) | tail -n 1 | cut -d' ' -f2)
  total=$((total + 1))
  case "$code" in
    0) icon="✅ passed"; passed=$((passed + 1)) ;;
    "") icon="⏭️ not run" ;;
    *) icon="❌ failed" ;;
  esac
  rows+=("| \`$name\` | ${title%.} | $icon |")
done

{
  echo "### Smoke tests: $passed / $total passed"
  echo
  echo "| Step | Checks | Result |"
  echo "|---|---|---|"
  printf '%s\n' "${rows[@]}"
  echo
} >> "$summary"
