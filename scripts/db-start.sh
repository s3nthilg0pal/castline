#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGDATA="${CASTLINE_PGDATA:-$ROOT_DIR/.local/pgdata}"
PGLOG="${CASTLINE_PGLOG:-$ROOT_DIR/.local/postgres.log}"
PGPORT="${CASTLINE_PGPORT:-54329}"
PGUSER="${CASTLINE_PGUSER:-castline}"
PGSOCK="${CASTLINE_PGSOCK:-/tmp/castline-pg}"

# Ensure mise-managed PostgreSQL binaries are on PATH if present
if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

if ! command -v initdb >/dev/null 2>&1 || ! command -v pg_ctl >/dev/null 2>&1; then
  echo "Error: initdb/pg_ctl not found on PATH. Run 'mise install' in $ROOT_DIR." >&2
  exit 1
fi

mkdir -p "$(dirname "$PGDATA")" "$PGSOCK"

if [ ! -f "$PGDATA/PG_VERSION" ]; then
  echo "Initializing PostgreSQL cluster at $PGDATA..."
  initdb -D "$PGDATA" -U "$PGUSER" --auth=trust --encoding=UTF8 --locale=C.UTF-8
  cat >> "$PGDATA/postgresql.conf" <<EOF

# Castline local development overrides
listen_addresses = '127.0.0.1'
port = ${PGPORT}
unix_socket_directories = '${PGSOCK}'
max_connections = 50
shared_buffers = 128MB
log_line_prefix = '%m [%p] '
EOF
fi

if pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
  echo "PostgreSQL already running at 127.0.0.1:${PGPORT}."
else
  echo "Starting PostgreSQL at 127.0.0.1:${PGPORT}..."
  pg_ctl -D "$PGDATA" -l "$PGLOG" -w start
fi

for db in castline_dev castline_test; do
  if ! psql "postgres://${PGUSER}@127.0.0.1:${PGPORT}/postgres?sslmode=disable" -tAc "SELECT 1 FROM pg_database WHERE datname='${db}'" | grep -q 1; then
    echo "Creating database ${db}..."
    createdb -h 127.0.0.1 -p "$PGPORT" -U "$PGUSER" "$db"
  fi
done

echo "PostgreSQL ready:"
echo "  dev:  postgres://${PGUSER}@127.0.0.1:${PGPORT}/castline_dev?sslmode=disable"
echo "  test: postgres://${PGUSER}@127.0.0.1:${PGPORT}/castline_test?sslmode=disable"
