#!/usr/bin/env bash
# "CI OK" (#156): waits until Backend, Frontend, Database, Docker and Audit have finished
# for one commit, then succeeds only if every one of them succeeded (skipped jobs inside
# a workflow count as success). The only check required by the branch ruleset.
#
# Environment: GH_TOKEN (actions: read), REPO (owner/name), SHA (the commit),
# EVENT (pull_request or push; empty = any), CI_OK_TIMEOUT (s, default 2700),
# CI_OK_INTERVAL (s, default 15).
# Writes a table to $GITHUB_STEP_SUMMARY and the results to $GITHUB_OUTPUT
# ("results": one "name<TAB>conclusion<TAB>url" line per workflow).
set -euo pipefail

WORKFLOWS=(Backend Frontend Database Docker Audit)
TIMEOUT=${CI_OK_TIMEOUT:-2700}
INTERVAL=${CI_OK_INTERVAL:-15}
deadline=$((SECONDS + TIMEOUT))

# Newest first: a workflow run again for the same commit (new push of the
# same commit, edited PR title) counts by its last run only
runs_of_commit() {
  local query="repos/$REPO/actions/runs?head_sha=$SHA&per_page=100"
  if [ -n "${EVENT:-}" ]; then query="$query&event=$EVENT"; fi
  gh api "$query" --jq '.workflow_runs | sort_by(.created_at) | reverse | .[]
    | [.name, .status, (.conclusion // "-"), .html_url] | @tsv'
}

declare -A status conclusion url
while true; do
  runs=$(runs_of_commit)
  waiting=()
  for workflow in "${WORKFLOWS[@]}"; do
    line=$(awk -F'\t' -v name="$workflow" '$1 == name { print; exit }' <<< "$runs")
    if [ -z "$line" ]; then
      status[$workflow]=not-started; conclusion[$workflow]=-; url[$workflow]=-
    else
      IFS=$'\t' read -r _ "status[$workflow]" "conclusion[$workflow]" "url[$workflow]" <<< "$line"
    fi
    [ "${status[$workflow]}" = completed ] || waiting+=("$workflow (${status[$workflow]})")
  done

  [ ${#waiting[@]} -eq 0 ] && break
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "::error::Still not finished after $((TIMEOUT / 60)) min: ${waiting[*]}"
    exit 1
  fi
  echo "Waiting for: ${waiting[*]}"
  sleep "$INTERVAL"
done

failed=()
{
  echo "### CI OK"
  echo
  echo "| Workflow | Result |"
  echo "|---|---|"
} >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
for workflow in "${WORKFLOWS[@]}"; do
  case "${conclusion[$workflow]}" in
    success|skipped|neutral) icon="✅" ;;
    *) icon="❌"; failed+=("$workflow") ;;
  esac
  echo "$workflow: ${conclusion[$workflow]} (${url[$workflow]})"
  echo "| [$workflow](${url[$workflow]}) | $icon ${conclusion[$workflow]} |" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
done

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  {
    echo "results<<RESULTS"
    for workflow in "${WORKFLOWS[@]}"; do
      printf '%s\t%s\t%s\n' "$workflow" "${conclusion[$workflow]}" "${url[$workflow]}"
    done
    echo "RESULTS"
  } >> "$GITHUB_OUTPUT"
fi

if [ ${#failed[@]} -gt 0 ]; then
  echo "::error::Failed: ${failed[*]}. Open it, fix it, push again (or re-run it, then re-run CI)."
  exit 1
fi
echo "Every workflow succeeded"
