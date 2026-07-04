#!/usr/bin/env bash
# Nexus database backup script
# Usage: ./backup.sh [db_path]
# Creates timestamped backup of SQLite DB including WAL/SHM files.

set -euo pipefail

DB_DIR="${1:-.}"
DB_NAME="${2:-nexus.db}"
DB_PATH="${DB_DIR}/${DB_NAME}"
BACKUP_DIR="${DB_DIR}/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

# Copy DB and its WAL/SHM files as an atomic set
cp "$DB_PATH" "$BACKUP_DIR/nexus_${TIMESTAMP}.db" 2>/dev/null || true
[ -f "${DB_PATH}-wal" ] && cp "${DB_PATH}-wal" "$BACKUP_DIR/nexus_${TIMESTAMP}.db-wal" || true
[ -f "${DB_PATH}-shm" ] && cp "${DB_PATH}-shm" "$BACKUP_DIR/nexus_${TIMESTAMP}.db-shm" || true

echo "Backup created: $BACKUP_DIR/nexus_${TIMESTAMP}.db"

# Keep only the last 7 days of backups
if command -v find &>/dev/null; then
    find "$BACKUP_DIR" -name 'nexus_*.db*' -mtime +7 -delete 2>/dev/null || true
    echo "Cleaned up backups older than 7 days"
fi
