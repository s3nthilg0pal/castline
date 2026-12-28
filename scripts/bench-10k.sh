#!/usr/bin/env bash
set -euo pipefail

# Synthetic 10,000-car performance benchmark against live compiled castline-api + PostgreSQL.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if command -v mise >/dev/null 2>&1; then
  eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"
fi

BIN="$ROOT_DIR/apps/api/castline-api"
PORT="${BENCH_PORT:-18096}"
BASE="http://127.0.0.1:${PORT}"
MEDIA_DIR="$(mktemp -d /tmp/castline-bench-media.XXXXXX)"
LOG_FILE="$(mktemp /tmp/castline-bench.XXXXXX.log)"
DB_URL="postgres://castline@127.0.0.1:54329/castline_test?sslmode=disable"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill -TERM "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$MEDIA_DIR" "$LOG_FILE"
}
trap cleanup EXIT

"$ROOT_DIR/scripts/db-reset.sh" test >/dev/null
psql "$DB_URL" -q -v ON_ERROR_STOP=1 -f "$ROOT_DIR/database/seeds/0001_dev_seed.sql"

echo "Seeding 10,000 synthetic cars into castline_test..."
psql "$DB_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
WITH refs AS (
    SELECT
        array(SELECT id FROM diecast_manufacturers ORDER BY name) AS dms,
        array(SELECT id FROM vehicle_manufacturers ORDER BY name) AS vms,
        array(SELECT id FROM scales ORDER BY sort_order) AS scs,
        array(SELECT id FROM editions ORDER BY name) AS eds,
        array(SELECT id FROM categories ORDER BY name) AS cats,
        array(SELECT id FROM locations ORDER BY name) AS locs
)
INSERT INTO cars (
    vehicle_model, diecast_manufacturer_id, vehicle_manufacturer_id, scale_id,
    edition_id, category_id, location_id, colour, release_year, casting_number,
    product_number, quantity, ownership_status, is_favourite, notes, short_code
)
SELECT
    CASE (g % 8)
        WHEN 0 THEN '911 GT3 RS #' || g
        WHEN 1 THEN 'Skyline GT-R R34 #' || g
        WHEN 2 THEN 'RX-7 FD3S #' || g
        WHEN 3 THEN 'Supra RZ #' || g
        WHEN 4 THEN 'F40 Competizione #' || g
        WHEN 5 THEN 'NSX Type R #' || g
        WHEN 6 THEN 'M3 E30 Evo #' || g
        ELSE 'Civic Type R #' || g
    END,
    refs.dms[1 + (g % array_length(refs.dms, 1))],
    refs.vms[1 + (g % array_length(refs.vms, 1))],
    refs.scs[1 + (g % array_length(refs.scs, 1))],
    refs.eds[1 + (g % array_length(refs.eds, 1))],
    refs.cats[1 + (g % array_length(refs.cats, 1))],
    refs.locs[1 + (g % array_length(refs.locs, 1))],
    (ARRAY['Red','White','Blue','Silver','Black','Yellow','Green','Orange'])[1 + (g % 8)],
    1995 + (g % 32),
    'CST-' || lpad((g % 500)::text, 4, '0'),
    'PRD-' || lpad(g::text, 6, '0'),
    1 + (g % 3),
    'owned',
    (g % 25 = 0),
    'Synthetic benchmark record ' || g,
    'BM-' || lpad(g::text, 6, '0')
FROM refs, generate_series(1, 10000) AS g;
ANALYZE cars;
SQL

TOTAL_ROWS="$(psql "$DB_URL" -Atc "SELECT count(*) FROM cars;")"
echo "Total rows in cars table: $TOTAL_ROWS"

DATABASE_URL="$DB_URL" API_PORT="$PORT" DATA_DIR="$MEDIA_DIR" AUTH_USER_HEADER="Remote-User" AUTH_REQUIRED="true" \
  "$BIN" >"$LOG_FILE" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 40); do
  if curl -sf "${BASE}/api/health" >/dev/null; then break; fi
  sleep 0.1
done

AUTH=(-H "Remote-User: bench")
SCALE_ID="$(curl -sf "${AUTH[@]}" "${BASE}/api/scales" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['id'])")"
HOME_ID="$(curl -sf "${AUTH[@]}" "${BASE}/api/locations" | python3 -c "import sys,json; print([x['id'] for x in json.load(sys.stdin) if x['name']=='Home'][0])")"

bench() {
  local label="$1"
  local url="$2"
  # Warm-up
  curl -sf "${AUTH[@]}" "$url" >/dev/null
  # Average of 5 runs
  python3 - "$label" "$url" <<'PY'
import sys, time, urllib.request
label, url = sys.argv[1], sys.argv[2]
req = urllib.request.Request(url, headers={'Remote-User': 'bench'})
times = []
for _ in range(5):
    t0 = time.perf_counter()
    with urllib.request.urlopen(req) as resp:
        resp.read()
    times.append((time.perf_counter() - t0) * 1000.0)
avg = sum(times) / len(times)
print(f"{label:42s} avg={avg:6.1f} ms  min={min(times):6.1f} ms  max={max(times):6.1f} ms")
PY
}

echo "--- 10,000-car live HTTP benchmark ---"
bench "Default list (limit=36)" "${BASE}/api/cars?limit=36"
bench "FTS/search q=Skyline (limit=36)" "${BASE}/api/cars?q=Skyline&limit=36"
bench "Filter scale + sort year desc" "${BASE}/api/cars?scale_id=${SCALE_ID}&sort=release_year_desc&limit=36"
bench "Deep offset (offset=5000, limit=36)" "${BASE}/api/cars?limit=36&offset=5000"
bench "Location subtree (Home, desc=true)" "${BASE}/api/locations/${HOME_ID}/cars?include_descendants=true&limit=36"
bench "Location stats (recursive/overview)" "${BASE}/api/locations/stats"
