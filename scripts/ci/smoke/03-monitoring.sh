#!/usr/bin/env bash
# Smoke test: Monitoring: health check, metrics, Prometheus, Grafana.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "7. The health check sees the database"
test "$(curl -fsS "$api/health" | jq -r .database)" = "up"

echo "8. The backend exposes Prometheus metrics, but not through Nginx"
# Saved first: "grep -q" stops reading at the first match, curl then fails
# writing the rest of this long page (exit 23) and pipefail fails the step
curl -fsS "$api/metrics" -o metrics.txt
grep -q "http_request_duration_seconds" metrics.txt
test "$(curl -s -o /dev/null -w '%{http_code}' "$web/api/metrics")" = "404"

echo "9. Prometheus scrapes the backend (up == 1)"
for _ in $(seq 1 12); do
  up=$(curl -fsS 'http://localhost:9090/api/v1/query?query=up%7Bjob%3D%22backend%22%7D' \
    | jq -r '.data.result[0].value[1] // "0"')
  [ "$up" = "1" ] && break
  sleep 5
done
test "$up" = "1"

echo "10. Grafana is up and has the dashboard"
for _ in $(seq 1 12); do
  curl -fsS http://localhost:3001/api/health >/dev/null && break
  sleep 5
done
curl -fsS -u "admin:$GRAFANA_ADMIN_PASSWORD" 'http://localhost:3001/api/search?query=Mini' \
  | jq -e 'map(.uid) | index("mini-ecommerce")' >/dev/null
