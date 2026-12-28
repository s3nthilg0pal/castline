#!/usr/bin/env bash
set -euo pipefail

# Idempotent Debian homelab deploy & upgrade script for Castline.
# Usage:
#   ./scripts/deploy-homelab.sh [--build] [--external-db]
#
# Flags:
#   --build        Build Docker images locally instead of pulling from GHCR.
#   --external-db  Skip bundled PostgreSQL container (requires DATABASE_URL in deploy/homelab/.env).

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_DIR="$ROOT_DIR/deploy/homelab"
ENV_FILE="$DEPLOY_DIR/.env"
BUILD_LOCAL=0
EXTERNAL_DB=0

for arg in "$@"; do
  case "$arg" in
    --build) BUILD_LOCAL=1 ;;
    --external-db) EXTERNAL_DB=1 ;;
    -h|--help)
      sed -n '3,11p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: $ENV_FILE not found." >&2
  echo "Copy $DEPLOY_DIR/.env.homelab.example to $ENV_FILE and configure secrets first." >&2
  exit 1
fi

COMPOSE_FILES=(-f "$DEPLOY_DIR/docker-compose.yml")
if [ "$BUILD_LOCAL" -eq 1 ]; then
  COMPOSE_FILES+=(-f "$DEPLOY_DIR/docker-compose.build.yml")
fi

dc() {
  docker compose --env-file "$ENV_FILE" "${COMPOSE_FILES[@]}" "$@"
}

if [ "$BUILD_LOCAL" -eq 1 ]; then
  echo "[1/4] Building Castline images locally..."
  dc build api web
else
  echo "[1/4] Pulling Castline images from GHCR..."
  dc pull api web
fi

if [ "$EXTERNAL_DB" -eq 0 ]; then
  echo "[2/4] Starting bundled PostgreSQL and waiting for healthy status..."
  dc up -d --wait db
else
  echo "[2/4] Using external PostgreSQL (skipping bundled db container)..."
fi

echo "[3/4] Running SQL migrations explicitly..."
dc --profile migrate run --rm migrate

echo "[4/4] Starting Castline API and Caddy web services..."
dc up -d api web

# shellcheck disable=SC1090
set -a && source "$ENV_FILE" && set +a
CHECK_HOST="${BIND_ADDRESS:-127.0.0.1}"
if [ "$CHECK_HOST" = "0.0.0.0" ]; then CHECK_HOST="127.0.0.1"; fi
CHECK_PORT="${HTTP_PORT:-8080}"

echo "Checking health at http://${CHECK_HOST}:${CHECK_PORT}/api/health ..."
for _ in $(seq 1 30); do
  if curl -fsS "http://${CHECK_HOST}:${CHECK_PORT}/api/health" >/dev/null 2>&1; then
    echo "Castline deployed and healthy!"
    curl -fsS "http://${CHECK_HOST}:${CHECK_PORT}/api/health"
    echo ""
    exit 0
  fi
  sleep 1
done

echo "WARNING: Health check did not respond in time. Inspect logs with:" >&2
echo "  docker compose --env-file $ENV_FILE ${COMPOSE_FILES[*]} logs -f api web" >&2
exit 1
