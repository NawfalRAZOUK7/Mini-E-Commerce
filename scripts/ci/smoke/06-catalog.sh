#!/usr/bin/env bash
# Smoke test: Catalog: search, sort, pages; association pages; categories.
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
