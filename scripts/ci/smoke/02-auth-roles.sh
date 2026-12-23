#!/usr/bin/env bash
# Smoke test: Auth and roles: admin and manager log in, ownership, anonymous requests.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "5. The seeded admin can log in"
token=$(curl -fsS -X POST "$api/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@mini-ecommerce.local","password":"ci-admin-password"}' \
  | jq -r .accessToken)
test "$(curl -fsS "$api/auth/me" -H "Authorization: Bearer $token" | jq -r .role)" = "ADMIN"

echo "5b. The seeded manager can log in and belongs to an association"
manager=$(curl -fsS -X POST "$api/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"manager@mini-ecommerce.local","password":"ci-manager-password"}' \
  | jq -c .user)
test "$(echo "$manager" | jq -r .role)" = "MANAGER"
test "$(echo "$manager" | jq -r .associationId)" != "null"

echo "5c. A manager cannot edit a product of another association (BR12)"
manager_token=$(curl -fsS -X POST "$api/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"manager@mini-ecommerce.local","password":"ci-manager-password"}' \
  | jq -r .accessToken)
other=$(curl -fsS "$api/products?association=bds-anglet" | jq '.[0].id')
test "$(curl -s -o /dev/null -w '%{http_code}' -X PATCH "$api/products/$other" \
  -H "Authorization: Bearer $manager_token" -H 'Content-Type: application/json' \
  -d '{"stock":1}')" = "403"

echo "6. Protected routes refuse anonymous requests"
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/products")" = "401"

# Used by the next steps (logging in again would hit the rate limit of #94)
save manager_token "$manager_token"
