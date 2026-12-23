#!/usr/bin/env bash
# Smoke test: Rate limit: too many logins refused (last: blocks this IP for a minute).
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

# Last: it blocks the login of this IP for a minute
echo "17. Too many login attempts are refused with 429 and Retry-After (#94)"
for _ in $(seq 1 12); do
  status=$(curl -s -D limit.txt -o /dev/null -w '%{http_code}' -X POST "$api/auth/login" \
    -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password"}')
  [ "$status" = "429" ] && break
done
test "$status" = "429"
grep -qi '^retry-after:' limit.txt
