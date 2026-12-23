#!/usr/bin/env bash
# Smoke test: Backups: the first dump of the backup service.
# shellcheck source=scripts/ci/smoke/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

echo "16d. The backup service saved the database and the photos at start (#108)"
for _ in $(seq 1 10); do
  compose exec -T backup sh -c 'ls /backups/*.sql.gz' > backups.txt 2>/dev/null && break
  sleep 2
done
dump=$(head -n 1 backups.txt)
compose exec -T backup sh -c "gzip -dc $dump" > dump.sql
# shellcheck disable=SC2016 # backquotes of SQL, not a command
grep -q 'CREATE TABLE `products`' dump.sql
tail -n 1 dump.sql | grep -q 'Dump completed'
compose exec -T backup sh -c 'ls -d /backups/uploads-*' > /dev/null
