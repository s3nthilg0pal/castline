#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PATH="$HOME/.blood/bin:$HOME/.local/share/vite-plus/bin:$PATH"
if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

"$ROOT_DIR/scripts/db-start.sh"
"$ROOT_DIR/scripts/db-migrate.sh"

export DATABASE_URL="${DATABASE_URL:-postgres://castline@127.0.0.1:54329/castline_dev?sslmode=disable}"
export API_HOST="${API_HOST:-127.0.0.1}"
export API_PORT="${API_PORT:-8090}"
export DATA_DIR="${DATA_DIR:-$ROOT_DIR/.local/data}"
export AUTH_REQUIRED="${AUTH_REQUIRED:-false}"

mkdir -p "$DATA_DIR"

if [ ! -x "$ROOT_DIR/apps/api/castline-api" ]; then
  echo "Building Blood API binary..."
  (cd "$ROOT_DIR/apps/api" && blood build -o castline-api)
fi

API_PID=""
WEB_PID=""
cleanup() {
  if [ -n "$WEB_PID" ] && kill -0 "$WEB_PID" 2>/dev/null; then
    kill -TERM "$WEB_PID" 2>/dev/null || true
    wait "$WEB_PID" 2>/dev/null || true
  fi
  if [ -n "$API_PID" ] && kill -0 "$API_PID" 2>/dev/null; then
    kill -TERM "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "Starting Castline API on http://${API_HOST}:${API_PORT}..."
"$ROOT_DIR/apps/api/castline-api" &
API_PID=$!

echo "Starting Castline Web on http://127.0.0.1:5173..."
(cd "$ROOT_DIR" && vp run --filter @castline/web dev) &
WEB_PID=$!

wait "$API_PID" "$WEB_PID"
