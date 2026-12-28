#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGPORT="${CASTLINE_PGPORT:-54329}"
PGUSER="${CASTLINE_PGUSER:-castline}"
DATABASE_URL="${DATABASE_URL:-postgres://${PGUSER}@127.0.0.1:${PGPORT}/castline_dev?sslmode=disable}"

if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "Error: psql not found on PATH." >&2
  exit 1
fi

# Ensure schema_migrations ledger exists
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
SQL

APPLIED=0
shopt -s nullglob
for file in "$ROOT_DIR"/database/migrations/*.sql; do
  base="$(basename "$file" .sql)"
  ver_str="${base%%_*}"
  # Strip leading zeros safely (base-10)
  ver="$((10#$ver_str))"
  already="$(psql "$DATABASE_URL" -tAc "SELECT 1 FROM schema_migrations WHERE version = ${ver};")"
  if [ "$already" = "1" ]; then
    echo "skip: migration ${base} (v${ver}) already applied"
    continue
  fi
  echo "apply: migration ${base} (v${ver})..."
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f "$file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c \
    "INSERT INTO schema_migrations (version, name) VALUES (${ver}, '${base}') ON CONFLICT (version) DO NOTHING;"
  APPLIED=$((APPLIED + 1))
done

if [ "$APPLIED" -eq 0 ]; then
  echo "All migrations are up to date."
else
  echo "Applied ${APPLIED} migration(s)."
fi
