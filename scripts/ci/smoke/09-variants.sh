#!/usr/bin/env bash
# Smoke test: Sizes: variants added, chosen and bought.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

manager_token=$(load manager_token)
customer=$(load customer_token)

echo "16. Sizes: the manager adds two, a customer must pick one and buys it (#118)"
test "$(curl -fsS "$api/products?q=T-shirt" | jq -c '[.[0].variants[].label]')" = '["S","M","L","XL"]'
sized=$(curl -fsS "$api/products/manage" -H "Authorization: Bearer $manager_token" \
  | jq '[.[] | select(.isActive and .stock > 0)][0].id')
for size in '{"label":"M","stock":3}' '{"label":"XL","stock":1,"priceDelta":2.5}'; do
  curl -fsS -X POST "$api/products/$sized/variants" -H "Authorization: Bearer $manager_token" \
    -H 'Content-Type: application/json' -d "$size" > variants.json
done
xl=$(jq '.[] | select(.label == "XL") | .id' variants.json)
test "$(curl -fsS "$api/products/$sized" | jq '[.stock, (.variants | length)]' -c)" = "[4,2]"
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/orders" -H "Authorization: Bearer $customer" \
  -H 'Content-Type: application/json' \
  -d "{\"items\":[{\"productId\":$sized,\"quantity\":1}],\"paymentToken\":\"tok_visa\"}")" = "400"
curl -fsS -X POST "$api/orders" -H "Authorization: Bearer $customer" -H 'Content-Type: application/json' \
  -d "{\"items\":[{\"productId\":$sized,\"variantId\":$xl,\"quantity\":1}],\"paymentToken\":\"tok_visa\"}" \
  > sized-order.json
test "$(jq -r '.[0].items[0].variantLabel' sized-order.json)" = "XL"
test "$(curl -fsS "$api/products/$sized" | jq '[.variants[] | select(.label == "XL") | .stock][0]')" -eq 0
