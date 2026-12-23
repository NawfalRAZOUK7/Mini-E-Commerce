#!/usr/bin/env bash
# Smoke test: Security: headers of the site and the API, CORS, API documentation.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "16b. Security headers of the site and of the API (#111)"
curl -fsS -D site.txt -o /dev/null "$web/catalogue"
grep -qi "^content-security-policy: default-src 'self'; script-src 'self'" site.txt
grep -qi '^x-frame-options: deny' site.txt
grep -qi '^x-content-type-options: nosniff' site.txt
refute grep -qi '^server: nginx/' site.txt
curl -fsS -D api.txt -o /dev/null "$web/api/products"
grep -qi "^content-security-policy: default-src 'none'" api.txt
refute grep -qi '^x-powered-by' api.txt
# CORS: the frontend origin is allowed, another site is not
curl -fsS -D cors.txt -o /dev/null "$api/products" -H 'Origin: http://localhost:8081'
grep -qi '^access-control-allow-origin: http://localhost:8081' cors.txt
curl -fsS -D cors.txt -o /dev/null "$api/products" -H 'Origin: https://evil.example'
refute grep -qi '^access-control-allow-origin' cors.txt

echo "16c. The API documentation is served through Nginx (#93)"
curl -fsS -D docs.txt "$web/api/docs" > docs.html
grep -qi 'swagger-ui' docs.html
grep -qi "^content-security-policy: default-src 'self'" docs.txt
curl -fsS "$web/api/docs/openapi.json" > openapi.json
test "$(jq -r '.info.title' openapi.json)" = "Mini E-Commerce API"
jq -e '.paths["/api/auth/login"].post.security == []' openapi.json > /dev/null
jq -e '.paths["/api/orders"].post.security == null' openapi.json > /dev/null
jq -e '.components.securitySchemes.jwt.scheme == "bearer"' openapi.json > /dev/null
