#!/usr/bin/env bash
set -euo pipefail

# Consistent backup of Castline PostgreSQL database and persistent media directory.
# Usage: DATABASE_URL=... DATA_DIR=... ./scripts/backup.sh [output_dir]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

DB_URL="${DATABASE_URL:-postgres://castline@127.0.0.1:54329/castline_dev?sslmode=disable}"
MEDIA_DIR="${DATA_DIR:-$ROOT_DIR/data}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${1:-$ROOT_DIR/backups/castline-$STAMP}"

mkdir -p "$OUT_DIR"

echo "Backing up PostgreSQL database to $OUT_DIR/database.dump ..."
pg_dump --format=custom --no-owner --no-privileges --file="$OUT_DIR/database.dump" "$DB_URL"

echo "Archiving media directory ($MEDIA_DIR) to $OUT_DIR/media.tar.gz ..."
if [ -d "$MEDIA_DIR" ]; then
  tar -czf "$OUT_DIR/media.tar.gz" -C "$MEDIA_DIR" .
else
  # Create empty archive so restore script always succeeds uniformly
  tar -czf "$OUT_DIR/media.tar.gz" --files-from /dev/null
fi

DB_SHA="$(sha256sum "$OUT_DIR/database.dump" | awk '{print $1}')"
MEDIA_SHA="$(sha256sum "$OUT_DIR/media.tar.gz" | awk '{print $1}')"

cat >"$OUT_DIR/manifest.json" <<JSON
{
  "application": "castline",
  "created_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "database_dump": "database.dump",
  "media_archive": "media.tar.gz",
  "sha256": {
    "database.dump": "$DB_SHA",
    "media.tar.gz": "$MEDIA_SHA"
  }
}
JSON

(
  cd "$OUT_DIR"
  sha256sum database.dump media.tar.gz > SHA256SUMS
)

echo "Backup complete: $OUT_DIR"
ls -lh "$OUT_DIR"
