#!/usr/bin/env bash
# Smoke test: Product photos: upload, served by Nginx, fake image refused.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

manager_token=$(load manager_token)

echo "14. The manager uploads a product photo, Nginx serves it from the volume (#82)"
printf '\x89PNG\r\n\x1a\nsmoke-test' > photo.png
own=$(curl -fsS "$api/products/manage" -H "Authorization: Bearer $manager_token" | jq '.[0].id')
image=$(curl -fsS -X POST "$api/products/$own/image" \
  -H "Authorization: Bearer $manager_token" -F "image=@photo.png;type=image/png" \
  | jq -r .imageUrl)
test "$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$web$image")" = "200 image/png"
echo '<script>alert(1)</script>' > fake.png
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/products/$own/image" \
  -H "Authorization: Bearer $manager_token" -F "image=@fake.png;type=image/png")" = "400"
