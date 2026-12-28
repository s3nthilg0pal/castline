#!/usr/bin/env bash
set -euo pipefail

# Restore a Castline backup created by scripts/backup.sh.
# Usage: ./scripts/restore.sh <backup_dir> <target_database_url> <target_media_dir>

if [ "$#" -ne 3 ]; then
  echo "Usage: $0 <backup_dir> <target_database_url> <target_media_dir>" >&2
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

BACKUP_DIR="$1"
TARGET_DB_URL="$2"
TARGET_MEDIA_DIR="$3"

for req in database.dump media.tar.gz SHA256SUMS; do
  if [ ! -f "$BACKUP_DIR/$req" ]; then
    echo "ERROR: Missing $req in $BACKUP_DIR" >&2
    exit 1
  fi
done

echo "Verifying backup checksums..."
(cd "$BACKUP_DIR" && sha256sum -c SHA256SUMS)

echo "Restoring PostgreSQL database..."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TARGET_DB_URL" "$BACKUP_DIR/database.dump"

echo "Restoring media directory to $TARGET_MEDIA_DIR ..."
mkdir -p "$TARGET_MEDIA_DIR"
tar -xzf "$BACKUP_DIR/media.tar.gz" -C "$TARGET_MEDIA_DIR"

echo "Restore complete."
