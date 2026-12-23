#!/usr/bin/env bash
# Smoke test: Logs: one JSON line per request, with the user and the request id.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "16e. One JSON log line per request, with the user and the id given by Nginx (#95)"
curl -fsS -D request.txt -o /dev/null "$web/api/products"
id=$(grep -i '^x-request-id:' request.txt | cut -d' ' -f2 | tr -d '\r')
test "${#id}" -eq 32
compose logs --no-log-prefix backend > backend.log
grep -F "\"requestId\":\"$id\"" backend.log | jq -e '.route == "/api/products" and .status == 200' > /dev/null
grep -F '"route":"/api/auth/me"' backend.log | head -n 1 \
  | jq -e '.userId != null and .role == "ADMIN" and .durationMs >= 0' > /dev/null
# The logs of Nest itself are JSON too
grep -F '"context":"NestApplication"' backend.log \
  | jq -e 'select(.message == "Nest application successfully started")' > /dev/null
