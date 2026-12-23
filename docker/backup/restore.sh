#!/usr/bin/env bash
# Restores a backup made by backup.sh (#108). Replaces the tables of DB_NAME.
#
#   restore.sh --yes <dump.sql.gz | latest> [uploads-<stamp> folder]
#
# "latest" takes the newest dump of BACKUP_DIR and its photos.
# Stop the backend first (docker compose stop backend). Runbook: docs/runbook.md
set -euo pipefail

DB_HOST=${DB_HOST:-db}
DB_PORT=${DB_PORT:-3306}
DB_NAME=${DB_NAME:-mini_ecommerce}
DB_USER=${DB_USER:-app}
: "${DB_PASSWORD:?DB_PASSWORD is not set}"
BACKUP_DIR=${BACKUP_DIR:-/backups}
UPLOADS_DIR=${UPLOADS_DIR:-}
export MYSQL_PWD=$DB_PASSWORD

usage() {
  echo "usage: restore.sh --yes <dump.sql.gz | latest> [uploads-<stamp> folder]" >&2
  exit 2
}

# Overwrites the data of the shop: never by accident
[ "${1:-}" = "--yes" ] || usage
dump=${2:-}
photos=${3:-}
[ -n "$dump" ] || usage

if [ "$dump" = "latest" ]; then
  dump=$(find "$BACKUP_DIR" -maxdepth 1 -name '*.sql.gz' | sort | tail -n 1)
  [ -n "$dump" ] || { echo "No dump in $BACKUP_DIR" >&2; exit 1; }
  # The photos of the same backup, if they were saved
  stamp=$(basename "$dump" .sql.gz | grep -oE '[0-9]{8}-[0-9]{6}$')
  [ -d "$BACKUP_DIR/uploads-$stamp" ] && photos="$BACKUP_DIR/uploads-$stamp"
fi
[ -f "$dump" ] || { echo "No such dump: $dump" >&2; exit 1; }

# Checked before anything is touched: a cut dump would leave half a database
gzip -t "$dump"
gzip -dc "$dump" | tail -n 1 | grep -q 'Dump completed' \
  || { echo "$dump is not a complete dump" >&2; exit 1; }

echo "Restoring $dump into $DB_NAME on $DB_HOST:$DB_PORT"
gzip -dc "$dump" | mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" "$DB_NAME"
echo "Database restored"

if [ -n "$photos" ]; then
  [ -n "$UPLOADS_DIR" ] || { echo "UPLOADS_DIR is not set: photos not restored" >&2; exit 1; }
  cp -R "$photos/." "$UPLOADS_DIR/"
  echo "Photos restored from $photos"
fi
