#!/usr/bin/env bash
# Smoke test: my account: name and password (#87), forgotten password (#113); GDPR: export of the data, deletion of the account.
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

echo "15f. Profile: a customer changes their name, then their password (#87)"
pro=$(curl -fsS -X POST "$api/auth/register" -H 'Content-Type: application/json' \
  -d '{"email":"profile@example.com","password":"profile-password","firstName":"Paul","lastName":"Test"}' \
  | jq -r .accessToken)
test "$(curl -fsS -X PATCH "$api/account" -H "Authorization: Bearer $pro" -H 'Content-Type: application/json' \
  -d '{"firstName":"Pauline"}' | jq -r .firstName)" = "Pauline"
sleep 1 # a token carries its time in seconds
fresh=$(curl -fsS -X POST "$api/account/password" -H "Authorization: Bearer $pro" -H 'Content-Type: application/json' \
  -d '{"currentPassword":"profile-password","newPassword":"profile-password-2"}' | jq -r .accessToken)
test "$(curl -s -o /dev/null -w '%{http_code}' "$api/auth/me" -H "Authorization: Bearer $pro")" = "401"
test "$(curl -fsS "$api/auth/me" -H "Authorization: Bearer $fresh" | jq -r .firstName)" = "Pauline"
curl -fsS -o /dev/null -X POST "$api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"profile@example.com","password":"profile-password-2"}'

echo "15g. Forgotten password: a link by email (Mailpit), valid once (#113)"
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/auth/forgot-password" -H 'Content-Type: application/json' \
  -d '{"email":"nobody@example.com"}')" = "204"
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/auth/forgot-password" -H 'Content-Type: application/json' \
  -d '{"email":"profile@example.com"}')" = "204"
for _ in $(seq 1 10); do
  curl -fsS "$mailpit/messages" > mails.json
  jq -e '.messages[] | select(.Subject == "Choisis un nouveau mot de passe" and .To[0].Address == "profile@example.com")' \
    mails.json > /dev/null && break
  sleep 1
done
id=$(jq -r '[.messages[] | select(.Subject == "Choisis un nouveau mot de passe" and .To[0].Address == "profile@example.com")][0].ID' mails.json)
secret=$(curl -fsS "$mailpit/message/$id" | jq -r .Text | grep -o 'reset-password#token=[A-Za-z0-9_-]*' | cut -d= -f2)
test "${#secret}" -ge 43
refute jq -e '.messages[] | select(.To[0].Address == "nobody@example.com")' mails.json
sleep 1 # a token carries its time in seconds
reset() {
  curl -s -o /dev/null -w '%{http_code}' -X POST "$api/auth/reset-password" -H 'Content-Type: application/json' \
    -d "{\"token\":\"$secret\",\"newPassword\":\"$1\"}"
}
test "$(reset profile-password-3)" = "204"
test "$(reset profile-password-4)" = "400"
test "$(curl -s -o /dev/null -w '%{http_code}' "$api/auth/me" -H "Authorization: Bearer $fresh")" = "401"
curl -fsS -o /dev/null -X POST "$api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"profile@example.com","password":"profile-password-3"}'
