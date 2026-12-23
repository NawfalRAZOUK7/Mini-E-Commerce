#!/usr/bin/env bash
# Smoke test: GDPR: export of the data, deletion of the account.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "15c. GDPR: a customer exports their data, then deletes their account (#124)"
gdpr=$(curl -fsS -X POST "$api/auth/register" -H 'Content-Type: application/json' \
  -d '{"email":"gdpr@example.com","password":"gdpr-password","firstName":"Gaby","lastName":"Test"}' \
  | jq -r .accessToken)
test "$(curl -fsS "$api/account/export" -H "Authorization: Bearer $gdpr" | jq -r .account.email)" = "gdpr@example.com"
test "$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$api/account" -H "Authorization: Bearer $gdpr" \
  -H 'Content-Type: application/json' -d '{"password":"gdpr-password"}')" = "204"
test "$(curl -s -o /dev/null -w '%{http_code}' "$api/auth/me" -H "Authorization: Bearer $gdpr")" = "401"
