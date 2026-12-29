# shellcheck shell=bash
# Shared by the smoke test scripts (#156): addresses of the stack started by
# docker compose, and a folder that keeps what one step hands to the next
# (tokens, ids). Each script runs as its own step of docker.yml.
set -euo pipefail

# Root of the repository (this file is in scripts/ci/smoke/)
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
STATE=${SMOKE_STATE:-${RUNNER_TEMP:-/tmp}/smoke}
mkdir -p "$STATE"

# Result of this step for the summary table (summary.sh), written even when it fails
script=$(basename "$0" .sh)
trap 'echo "$script $?" >> "$STATE/results"' EXIT
# Temporary files (order.json, invoice.pdf...) go there, not in the repository
cd "$STATE"

# shellcheck disable=SC2034 # used by the scripts that source this file
api=http://localhost:3000/api
# shellcheck disable=SC2034
web=http://localhost:8081
# shellcheck disable=SC2034
mailpit=http://localhost:8025/api/v1

# docker-compose.yml, plus the files of COMPOSE_FILE in the CI (docker-compose.ci.yml, #191)
compose() { docker compose --project-directory "$ROOT" "$@"; }
save() { printf '%s' "$2" > "$STATE/$1"; }
load() {
  [ -s "$STATE/$1" ] || { echo "::error::$1 is missing: the step that creates it failed or did not run"; exit 1; }
  cat "$STATE/$1"
}

# "! command" does not stop a script under "set -e" (bash ignores it on purpose):
# a check that something must NOT happen goes through refute instead
refute() {
  if "$@"; then
    echo "::error::This should not have happened: $*"
    exit 1
  fi
}
