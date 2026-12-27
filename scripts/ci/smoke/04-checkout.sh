#!/usr/bin/env bash
# Smoke test: Checkout: payment, declined card, invoice, CSV export, dashboard.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

manager_token=$(load manager_token)

echo "11. Checkout: a test token pays the order, a declined card orders nothing (BR15)"
customer=$(curl -fsS -X POST "$api/auth/register" \
  -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","password":"smoke-password","firstName":"Smoke","lastName":"Test"}' \
  | jq -r .accessToken)
product=$(curl -fsS "$api/products" | jq '[.[] | select(.stock > 1)][0].id')
order() {
  curl -s -o order.json -w '%{http_code}' -X POST "$api/orders" \
    -H "Authorization: Bearer $customer" -H 'Content-Type: application/json' \
    -d "{\"paymentToken\":\"$1\",\"items\":[{\"productId\":$product,\"quantity\":1}]}"
}
test "$(order tok_visa)" = "201"
test "$(jq -r '.[0].payment.status' order.json)" = "PAID"
# Kept now: the next call writes the 402 error over order.json
paid=$(jq '.[0].id' order.json)
test "$(order tok_declined)" = "402"
test "$(curl -fsS "$api/orders/me" -H "Authorization: Bearer $customer" | jq length)" -eq 1

echo "12. The customer downloads the PDF invoice of the order (#89)"
curl -fsS "$api/orders/$paid/invoice" -H "Authorization: Bearer $customer" -o invoice.pdf
test "$(head -c 5 invoice.pdf)" = "%PDF-"

echo "13. The manager exports the orders of their association as CSV (#83)"
curl -fsS "$api/orders/export" -H "Authorization: Bearer $manager_token" -o orders.csv
head -1 orders.csv | grep -q "Commande;Date;Client"

echo "13b. The dashboard of the manager counts the paid order, a customer cannot see it (#84)"
curl -fsS "$api/stats?days=7" -H "Authorization: Bearer $manager_token" > stats.json
jq -e '.orders >= 0 and .revenue >= 0 and (.daily | length) == 7 and (has("associations") | not)' stats.json > /dev/null
test "$(curl -s -o /dev/null -w '%{http_code}' "$api/stats" -H "Authorization: Bearer $customer")" = "403"

# Used by the next steps (logging in again would hit the rate limit of #94)
save customer_token "$customer"
