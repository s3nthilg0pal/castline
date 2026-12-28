#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
BIN="${POC_BIN:-$SCRIPT_DIR/blood-poc-bin}"
PORT="${POC_PORT:-18090}"
BASE="http://127.0.0.1:${PORT}"
DATA_DIR="$(mktemp -d /tmp/castline-poc-media.XXXXXX)"
SERVER_LOG="$(mktemp /tmp/castline-poc-server.XXXXXX.log)"
SERVER_PID=""
TMP_PNG="$(mktemp /tmp/castline-poc-img.XXXXXX.png)"
TMP_THUMB="$(mktemp /tmp/castline-poc-thumb.XXXXXX.jpg)"

cleanup() {
  local rc=$?
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill -TERM "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$DATA_DIR" "$TMP_PNG" "$TMP_THUMB" "$SERVER_LOG"
  exit "$rc"
}
trap cleanup EXIT

if [ ! -x "$BIN" ]; then
  echo "ERROR: PoC binary not found at $BIN" >&2
  exit 1
fi

export DATABASE_URL="${TEST_DATABASE_URL:-postgres://castline@127.0.0.1:54329/castline_test?sslmode=disable}"
export HOST="127.0.0.1"
export PORT="$PORT"
export POC_DATA_DIR="$DATA_DIR"
export AUTH_REQUIRED="true"
export AUTH_USER_HEADER="Remote-User"
export AUTH_PROXY_SECRET="poc-secret-token"

echo "[1/9] Starting Blood PoC server on ${BASE}..."
"$BIN" >"$SERVER_LOG" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 50); do
  if curl -fsS "${BASE}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 0.1
done

echo "[2/9] Testing GET /api/health..."
HEALTH="$(curl -fsS -D - "${BASE}/api/health")"
echo "$HEALTH" | grep -qi "X-Request-Id:"
echo "$HEALTH" | grep -q '"status":"ok"'
echo "$HEALTH" | grep -q '"db":"ok"'

echo "[3/9] Testing GET /api/poc/openapi..."
curl -fsS "${BASE}/api/poc/openapi" | grep -q '"openapi":"3.1.0"'

echo "[4/9] Testing authentication proxy enforcement (401 without headers / wrong secret, 200 with valid headers)..."
CODE_NO_AUTH="$(curl -sS -o /dev/null -w '%{http_code}' "${BASE}/api/poc/me")"
[ "$CODE_NO_AUTH" = "401" ]
CODE_BAD_SECRET="$(curl -sS -o /dev/null -w '%{http_code}' -H "Remote-User: senthil" -H "X-Proxy-Secret: wrong" "${BASE}/api/poc/me")"
[ "$CODE_BAD_SECRET" = "401" ]
ME="$(curl -fsS -H "Remote-User: senthil" -H "X-Proxy-Secret: poc-secret-token" "${BASE}/api/poc/me")"
echo "$ME" | grep -q '"user":"senthil"'

AUTH=(-H "Remote-User: senthil" -H "X-Proxy-Secret: poc-secret-token")

# Clean PoC tables for repeatable smoke test
eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
psql "$DATABASE_URL" -q -c "TRUNCATE TABLE poc_images, poc_items;"

echo "[5/9] Testing CRUD, validation, JSONB/NUMERIC/UUID, and SQL injection resistance..."
CODE_BAD_JSON="$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X POST -H "Content-Type: application/json" -d '{bad' "${BASE}/api/poc/items")"
[ "$CODE_BAD_JSON" = "422" ]
CODE_BAD_UUID="$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' "${BASE}/api/poc/items/not-a-uuid")"
[ "$CODE_BAD_UUID" = "400" ]
CODE_MISSING="$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' "${BASE}/api/poc/items/01a2bb25-c313-7bf1-9aca-ee5eb6483601")"
[ "$CODE_MISSING" = "404" ]

CREATED="$(curl -fsS "${AUTH[@]}" -X POST -H "Content-Type: application/json" \
  -d '{"model":"911 GT3 RS","manufacturer":"Mini GT","price_nzd":"28.50","metadata_json":"{\"steering\":\"LHD\"}"}' \
  "${BASE}/api/poc/items")"
ITEM_ID="$(echo "$CREATED" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
echo "  Created item id=$ITEM_ID"
curl -fsS "${AUTH[@]}" "${BASE}/api/poc/items/${ITEM_ID}" | grep -q '"price_nzd":"28.50"'

# SQL injection attempt must be safely treated as literal parameter
INJ_MODEL="Skyline'); DROP TABLE poc_items; --"
curl -fsS "${AUTH[@]}" -X POST -H "Content-Type: application/json" \
  -d "$(python3 -c 'import json,sys; print(json.dumps({"model":sys.argv[1],"manufacturer":"Hot Wheels"}))' "$INJ_MODEL")" \
  "${BASE}/api/poc/items" >/dev/null
COUNT_AFTER_INJ="$(curl -fsS "${AUTH[@]}" "${BASE}/api/poc/items?q=DROP" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")"
[ "$COUNT_AFTER_INJ" = "1" ]

echo "[6/9] Testing transaction rollback..."
ROLLBACK="$(curl -fsS "${AUTH[@]}" -X POST "${BASE}/api/poc/tx-rollback-test")"
echo "$ROLLBACK" | grep -q '"rolled_back":true'

echo "[7/9] Testing multipart PNG upload, thumbnail generation, and download..."
python3 - <<PY
import struct, zlib
w, h = 640, 320
def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
raw = b''.join(b'\x00' + bytes([200, 45, 45]) * w for _ in range(h))
ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)
png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
open('${TMP_PNG}', 'wb').write(png)
PY
IMG_META="$(curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_PNG};type=image/png" "${BASE}/api/poc/items/${ITEM_ID}/image")"
IMG_ID="$(echo "$IMG_META" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
echo "  Uploaded image id=$IMG_ID"
curl -fsS "${AUTH[@]}" "${BASE}/api/poc/images/${IMG_ID}" -o /dev/null
curl -fsS "${AUTH[@]}" "${BASE}/api/poc/images/${IMG_ID}/thumb" -o "$TMP_THUMB"
# Verify thumbnail is JPEG (SOI FF D8 FF)
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'not jpeg: {b!r}'"

# Reject non-image disguised as .png
CODE_FAKE="$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X POST -F "file=@${SERVER_LOG};filename=fake.png;type=image/png" "${BASE}/api/poc/items/${ITEM_ID}/image")"
[ "$CODE_FAKE" = "422" ]

echo "[8/9] Testing 20 concurrent HTTP POST/GET requests..."
CURL_PIDS=()
for i in $(seq 1 20); do
  (
    curl -fsS "${AUTH[@]}" -X POST -H "Content-Type: application/json" \
      -d "{\"model\":\"Concurrent-${i}\",\"manufacturer\":\"Tomica\"}" \
      "${BASE}/api/poc/items" >/dev/null
  ) &
  CURL_PIDS+=($!)
done
for pid in "${CURL_PIDS[@]}"; do
  wait "$pid"
done
TOTAL_ITEMS="$(psql "$DATABASE_URL" -tAc "SELECT count(*) FROM poc_items;")"
echo "  Total items in DB after 20 concurrent POSTs: $TOTAL_ITEMS (expected 22)"
[ "$TOTAL_ITEMS" = "22" ]

echo "[9/9] Testing graceful SIGTERM shutdown..."
kill -TERM "$SERVER_PID"
wait "$SERVER_PID"
EXIT_RC=$?
SERVER_PID=""
echo "  Server exited with code $EXIT_RC"
[ "$EXIT_RC" = "0" ]
grep -q '"event":"shutdown","status":"clean"' "$SERVER_LOG"

echo "ALL PHASE 0 POC SMOKE CHECKS PASSED!"
