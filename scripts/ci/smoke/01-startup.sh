#!/usr/bin/env bash
# Smoke test: Startup: the backend, Nginx, the migrations and the seeds.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "1. The backend answers"
curl -fsS "$api" | grep -q "Hello World"

echo "2. Nginx serves the Vue app"
curl -fsS "$web/" | grep -q '<div id="app">'

echo "3. Nginx proxies /api to the backend"
curl -fsS "$web/api" | grep -q "Hello World"

echo "4. Migrations and seeds ran: 6 associations, 10 products, each sold by an association"
test "$(curl -fsS "$api/associations" | jq length)" -eq 6
test "$(curl -fsS "$api/products" | jq length)" -eq 10
test "$(curl -fsS "$api/products" | jq '[.[] | select(.association.slug == null)] | length')" -eq 0
