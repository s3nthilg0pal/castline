#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGDATA="${CASTLINE_PGDATA:-$ROOT_DIR/.local/pgdata}"

if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

if [ ! -f "$PGDATA/PG_VERSION" ]; then
  echo "No PostgreSQL cluster at $PGDATA."
  exit 0
fi

if pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
  echo "Stopping PostgreSQL at $PGDATA..."
  pg_ctl -D "$PGDATA" -m fast -w stop
else
  echo "PostgreSQL is not running."
fi
