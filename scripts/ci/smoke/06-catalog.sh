#!/usr/bin/env bash
# Smoke test: Catalog: search, sort, pages; association pages; categories; tickets;
# favorites and back-in-stock alerts.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "15. Catalog: search, sort and pages, total in X-Total-Count (#86)"
test "$(curl -fsS "$api/products?q=MUG" | jq '[.[].name] == ["Mug UPPA"]')" = "true"
curl -fsS -D headers.txt -o page.json "$api/products?sort=price_asc&limit=3&page=2"
grep -qi '^x-total-count: 10' headers.txt
test "$(jq length page.json)" -eq 3
test "$(jq '[.[].price] | . == sort' page.json)" = "true"
test "$(curl -s -o /dev/null -w '%{http_code}' "$api/products?limit=500")" = "400"

echo "15b. Associations list their products on sale; the page of one is public (#121)"
test "$(curl -fsS "$api/associations" | jq '[.[].productCount] | add')" -eq 10
test "$(curl -fsS "$api/associations/bds-anglet" | jq -r .name)" = "BDS Anglet"
test "$(curl -s -o /dev/null -w '%{http_code}' "$api/associations/nope")" = "404"

echo "15a. Categories: listed in order, the catalog filters by one (#122)"
test "$(curl -fsS "$api/categories" | jq -r '.[0].slug')" = "vetements"
test "$(curl -fsS "$api/categories" | jq '[.[] | select(.slug == "billetterie") | .productCount][0]')" -eq 2
test "$(curl -fsS "$api/products?category=billetterie" | jq -c '[.[].category.slug] | unique')" = '["billetterie"]'

echo "15h. Tickets: the seeded events are tickets, with their date and place (#123)"
curl -fsS "$api/products?category=billetterie" > tickets.json
jq -e 'length == 2 and all(.[]; .type == "TICKET" and .event.place != null and .event.startsAt != null)' tickets.json > /dev/null
test "$(curl -fsS "$api/products?q=Mug" | jq -r '.[0].type')" = "ITEM"

echo "15i. Favorites, and an email (Mailpit) when a product out of stock is back (#88, #125)"
customer=$(load customer_token)
manager_token=$(load manager_token)
mug=$(curl -fsS "$api/products?q=Mug" | jq '.[0].id')
curl -fsS -o /dev/null -X PUT "$api/favorites/$mug" -H "Authorization: Bearer $customer"
test "$(curl -fsS "$api/favorites" -H "Authorization: Bearer $customer" | jq -r '.[0].name')" = "Mug UPPA"
# The welcome party is sold out in the seeds
party=$(curl -fsS "$api/products?category=billetterie" | jq '[.[] | select(.stock == 0)][0].id')
curl -fsS -o /dev/null -X PUT "$api/stock-alerts/$party" -H "Authorization: Bearer $customer"
curl -fsS -o /dev/null -X PATCH "$api/products/$party" -H "Authorization: Bearer $manager_token" \
  -H 'Content-Type: application/json' -d '{"stock":50}'
for _ in $(seq 1 10); do
  curl -fsS "$mailpit/messages" > mails.json
  jq -e '.messages[] | select((.Subject | startswith("De retour")) and .To[0].Address == "smoke@example.com")' \
    mails.json > /dev/null && break
  sleep 1
done
jq -e '.messages[] | select((.Subject | startswith("De retour")) and .To[0].Address == "smoke@example.com")' \
  mails.json > /dev/null
test "$(curl -fsS "$api/stock-alerts" -H "Authorization: Bearer $customer" | jq length)" -eq 0
