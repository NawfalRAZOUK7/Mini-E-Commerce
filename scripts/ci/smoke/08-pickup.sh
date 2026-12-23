#!/usr/bin/env bash
# Smoke test: Pickup: code of a READY order, email in Mailpit, hand-over.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

manager_token=$(load manager_token)
customer=$(load customer_token)

echo "15d. Pickup: a READY order gets a code, the manager types it to hand the order over (#119)"
mug=$(curl -fsS "$api/products?q=Mug" | jq '.[0].id')
pickup=$(curl -fsS -X POST "$api/orders" -H "Authorization: Bearer $customer" -H 'Content-Type: application/json' \
  -d "{\"items\":[{\"productId\":$mug,\"quantity\":1}],\"paymentToken\":\"tok_visa\"}" | jq '.[0].id')
curl -fsS -o /dev/null -X PATCH "$api/orders/$pickup/status" -H "Authorization: Bearer $manager_token" \
  -H 'Content-Type: application/json' -d '{"status":"READY"}'
code=$(curl -fsS "$api/orders/me" -H "Authorization: Bearer $customer" | jq -r ".[] | select(.id == $pickup) | .pickupCode")
test "${#code}" -eq 6
test "$(curl -fsS "$api/orders" -H "Authorization: Bearer $manager_token" | jq -r ".[] | select(.id == $pickup) | .pickupCode")" = "null"

echo "15e. The customer got an email with the pickup code, caught by Mailpit (#112)"
for _ in $(seq 1 10); do
  curl -fsS "$mailpit/messages" > mails.json
  jq -e --arg s "Ta commande n° $pickup est prête" '.messages[] | select(.Subject == $s)' mails.json > /dev/null && break
  sleep 1
done
id=$(jq -r --arg s "Ta commande n° $pickup est prête" '.messages[] | select(.Subject == $s) | .ID' mails.json)
test "$(jq -r --arg s "Ta commande n° $pickup est prête" '.messages[] | select(.Subject == $s) | .To[0].Address' mails.json)" = "smoke@example.com"
curl -fsS "$mailpit/message/$id" | jq -r .Text | grep -q "${code:0:3} ${code:3}"

test "$(curl -fsS -X POST "$api/orders/pickup" -H "Authorization: Bearer $manager_token" \
  -H 'Content-Type: application/json' -d "{\"code\":\"$code\"}" | jq -r .status)" = "PICKED_UP"
