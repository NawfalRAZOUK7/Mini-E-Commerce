#!/usr/bin/env bash
# Backups of the shop (#108): a dump of the database and a copy of the product photos.
#
#   backup.sh            one backup now
#   backup.sh --daemon   one backup now, then one every BACKUP_INTERVAL seconds (Compose service)
#
# Settings (environment): DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD,
# BACKUP_DIR (/backups), BACKUP_KEEP_DAYS (7), BACKUP_INTERVAL (86400 = daily),
# UPLOADS_DIR (photos to copy, optional). Runbook: docs/runbook.md
set -euo pipefail

DB_HOST=${DB_HOST:-db}
DB_PORT=${DB_PORT:-3306}
DB_NAME=${DB_NAME:-mini_ecommerce}
DB_USER=${DB_USER:-app}
: "${DB_PASSWORD:?DB_PASSWORD is not set}"
BACKUP_DIR=${BACKUP_DIR:-/backups}
BACKUP_KEEP_DAYS=${BACKUP_KEEP_DAYS:-7}
BACKUP_INTERVAL=${BACKUP_INTERVAL:-86400}
UPLOADS_DIR=${UPLOADS_DIR:-}

# Read by the MySQL tools: the password never appears in the process list
export MYSQL_PWD=$DB_PASSWORD

log() { echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) backup: $*"; }

backup_once() {
  local stamp dump options
  stamp=$(date -u +%Y%m%d-%H%M%S)
  dump="$BACKUP_DIR/$DB_NAME-$stamp.sql.gz"
  mkdir -p "$BACKUP_DIR"

  # One consistent snapshot of InnoDB without locking the shop. The app user
  # has no PROCESS privilege, hence --no-tablespaces (not used here anyway)
  options=(--single-transaction --no-tablespaces --triggers --default-character-set=utf8mb4)
  # MySQL client only (absent from MariaDB): no GTID statement in the dump
  if mysqldump --help 2>/dev/null | grep -q -- '--set-gtid-purged'; then
    options+=(--set-gtid-purged=OFF)
  fi
  # Written next to it first: a failed dump never looks like a complete one
  mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" "${options[@]}" "$DB_NAME" \
    | gzip > "$dump.part"
  mv "$dump.part" "$dump"
  log "database saved to $dump ($(du -h "$dump" | cut -f1))"

  if [ -n "$UPLOADS_DIR" ] && [ -d "$UPLOADS_DIR" ]; then
    cp -R "$UPLOADS_DIR" "$BACKUP_DIR/uploads-$stamp"
    log "photos saved to $BACKUP_DIR/uploads-$stamp ($(find "$BACKUP_DIR/uploads-$stamp" -type f | wc -l) files)"
  fi

  # Keeps BACKUP_KEEP_DAYS days: -mtime +6 means "7 days old or more"
  find "$BACKUP_DIR" -maxdepth 1 -name "$DB_NAME-*.sql.gz" \
    -mtime +"$((BACKUP_KEEP_DAYS - 1))" -print -delete
  find "$BACKUP_DIR" -maxdepth 1 -type d -name 'uploads-*' \
    -mtime +"$((BACKUP_KEEP_DAYS - 1))" -print -exec rm -rf {} +
  # A dump interrupted by a crash
  find "$BACKUP_DIR" -maxdepth 1 -name '*.part' -mmin +60 -delete
}

if [ "${1:-}" = "--daemon" ]; then
  log "every $BACKUP_INTERVAL s, kept $BACKUP_KEEP_DAYS days in $BACKUP_DIR"
  while true; do
    # A failed backup is logged, the next one is still attempted
    backup_once || log "FAILED, next attempt in $BACKUP_INTERVAL s"
    sleep "$BACKUP_INTERVAL"
  done
else
  backup_once
fi
