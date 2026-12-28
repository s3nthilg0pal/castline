#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGPORT="${CASTLINE_PGPORT:-54329}"
PGUSER="${CASTLINE_PGUSER:-castline}"
TARGET="${1:-dev}"

case "$TARGET" in
  dev)  DB="castline_dev"; SEED=1 ;;
  test) DB="castline_test"; SEED=0 ;;
  *) echo "Usage: $0 [dev|test]" >&2; exit 1 ;;
esac

if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

"$ROOT_DIR/scripts/db-start.sh"

CONN="postgres://${PGUSER}@127.0.0.1:${PGPORT}/${DB}?sslmode=disable"
ADMIN="postgres://${PGUSER}@127.0.0.1:${PGPORT}/postgres?sslmode=disable"

echo "Recreating database ${DB}..."
psql "$ADMIN" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"${DB}\" WITH (FORCE);"
psql "$ADMIN" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${DB}\";"

shopt -s nullglob
for f in "$ROOT_DIR"/database/migrations/*.sql; do
  echo "Applying migration: $(basename "$f")"
  psql "$CONN" -v ON_ERROR_STOP=1 -f "$f"
done

if [ "$SEED" -eq 1 ]; then
  for f in "$ROOT_DIR"/database/seeds/*.sql; do
    echo "Applying seed: $(basename "$f")"
    psql "$CONN" -v ON_ERROR_STOP=1 -f "$f"
  done
fi

echo "Database ${DB} reset complete."
