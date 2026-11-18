#!/bin/sh
# Container start-up: apply pending migrations, seed if asked, then start the API.
# MySQL is already healthy here (depends_on: condition: service_healthy).
set -e

echo "Applying database migrations..."
node ./node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js

# Seeds are idempotent, so running them on every start is safe.
if [ "$SEED_ON_START" = "true" ]; then
  echo "Running seeds (SEED_ON_START=true)..."
  node dist/database/run-seeds.js
fi

echo "Starting the API..."
# exec: Node becomes PID 1 and receives the stop signal from Docker directly
exec node dist/main
