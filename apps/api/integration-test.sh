#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
BIN="${API_BIN:-$SCRIPT_DIR/castline-api}"
PORT="${API_TEST_PORT:-18095}"
BASE="http://127.0.0.1:${PORT}"
DATA_DIR="$(mktemp -d /tmp/castline-api-media.XXXXXX)"
SERVER_LOG="$(mktemp /tmp/castline-api-server.XXXXXX.log)"
TMP_PNG="$(mktemp /tmp/castline-api-img1.XXXXXX.png)"
TMP_JPG="$(mktemp /tmp/castline-api-img2.XXXXXX.jpg)"
TMP_THUMB="$(mktemp /tmp/castline-api-thumb.XXXXXX.jpg)"
SERVER_PID=""

cleanup() {
  local rc=$?
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill -TERM "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$DATA_DIR" "$TMP_PNG" "$TMP_JPG" "$TMP_THUMB" "$SERVER_LOG"
  exit "$rc"
}
trap cleanup EXIT

eval "$(mise env -s bash --cd "$ROOT_DIR" 2>/dev/null || true)"

export DATABASE_URL="${TEST_DATABASE_URL:-postgres://castline@127.0.0.1:54329/castline_test?sslmode=disable}"
export API_HOST="127.0.0.1"
export API_PORT="$PORT"
export DATA_DIR="$DATA_DIR"
export AUTH_REQUIRED="true"
export AUTH_USER_HEADER="Remote-User"
export AUTH_PROXY_SECRET="int-test-secret"

if [ ! -x "$BIN" ]; then
  echo "ERROR: API binary not found at $BIN" >&2
  exit 1
fi

echo "[1/12] Resetting castline_test & applying migrations + seeds..."
if ! pg_isready -h 127.0.0.1 -p 54329 -U castline >/dev/null 2>&1; then
  "$ROOT_DIR/scripts/db-start.sh" >/dev/null
fi
# Reset test db cleanly with migrations + seed data (reference + sample cars)
ADMIN="postgres://castline@127.0.0.1:54329/postgres?sslmode=disable"
psql "$ADMIN" -q -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS castline_test WITH (FORCE);"
psql "$ADMIN" -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE castline_test;"
DATABASE_URL="$DATABASE_URL" "$ROOT_DIR/scripts/db-migrate.sh" >/dev/null
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$ROOT_DIR/database/seeds/0001_dev_seed.sql"

echo "[2/12] Starting castline-api on ${BASE}..."
"$BIN" >"$SERVER_LOG" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 50); do
  if curl -fsS "${BASE}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 0.1
done

echo "[3/12] Testing health & auth enforcement..."
curl -fsS -D - "${BASE}/api/health" | grep -qi "X-Request-Id:"
[ "$(curl -sS -o /dev/null -w '%{http_code}' "${BASE}/api/me")" = "401" ]
[ "$(curl -sS -o /dev/null -w '%{http_code}' -H 'Remote-User: senthil' -H 'X-Proxy-Secret: wrong' "${BASE}/api/me")" = "401" ]
AUTH=(-H "Remote-User: senthil" -H "X-Proxy-Secret: int-test-secret")
curl -fsS "${AUTH[@]}" "${BASE}/api/me" | grep -q '"user":"senthil"'

echo "[4/12] Testing reference data list, quick-create & duplicate 409..."
DM_JSON="$(curl -fsS "${AUTH[@]}" "${BASE}/api/manufacturers/diecast")"
MINI_GT_ID="$(echo "$DM_JSON" | python3 -c "import sys,json; print([x['id'] for x in json.load(sys.stdin) if x['name']=='Mini GT'][0])")"
SCALE_64_ID="$(curl -fsS "${AUTH[@]}" "${BASE}/api/scales" | python3 -c "import sys,json; print([x['id'] for x in json.load(sys.stdin) if x['label']=='1:64'][0])")"
TAG_JDM_ID="$(curl -fsS "${AUTH[@]}" "${BASE}/api/tags" | python3 -c "import sys,json; print([x['id'] for x in json.load(sys.stdin) if x['name']=='JDM'][0])")"
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"name":"Mini GT"}' "${BASE}/api/manufacturers/diecast")" = "409" ]
NEW_MFR_CODE="$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"name":"Pop Race","country":"Hong Kong"}' "${BASE}/api/manufacturers/diecast")"
[ "$NEW_MFR_CODE" = "201" ]
[ "$(curl -fsS "${AUTH[@]}" "${BASE}/api/locations" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")" = "11" ]

echo "[5/12] Testing settings GET & PATCH (including runtime LLM overrides)..."
curl -fsS "${AUTH[@]}" "${BASE}/api/settings" | grep -q '"defaultCurrency":"NZD"'
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"galleryDensity":"large"}' "${BASE}/api/settings" | grep -q '"galleryDensity":"large"'
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"aiBaseUrl":"http://127.0.0.1:18099/v1","aiModel":"custom-vision-model","aiApiKey":"test-secret-key"}' "${BASE}/api/settings" | python3 -c "
import sys, json
raw = sys.stdin.read()
assert 'test-secret-key' not in raw, 'secret leaked in settings response!'
d = json.loads(raw)
assert d['aiBaseUrl'] == 'http://127.0.0.1:18099/v1' and d['aiModel'] == 'custom-vision-model' and d['aiApiKeyConfigured'] is True, d
"
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/status" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['enabled'] is True and d['model']=='custom-vision-model' and d['base_url']=='http://127.0.0.1:18099/v1' and d['using_custom_settings'] is True, d"
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"aiBaseUrl":"","aiModel":"","aiApiKey":""}' "${BASE}/api/settings" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['aiBaseUrl']=='' and d['aiModel']=='' and d['aiApiKeyConfigured'] is False, d"

echo "[6/12] Testing car creation (minimal required + validation 422)..."
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"vehicle_model":""}' "${BASE}/api/cars")" = "422" ]
CAR1="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' \
  -d "{\"vehicle_model\":\"GT-R Nismo\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\"}" \
  "${BASE}/api/cars")"
CAR1_ID="$(echo "$CAR1" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['purchase_currency']=='NZD' and d['quantity']==1 and d['ownership_status']=='owned' and d['is_public'] is True; print(d['id'])")"

CAR2="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' \
  -d "{\"vehicle_model\":\"GT-R Nismo\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\",\"scale_id\":\"${SCALE_64_ID}\",\"casting_number\":\"MGT-999\",\"purchase_price\":\"34.50\",\"is_favourite\":true,\"is_public\":false,\"tag_ids\":[\"${TAG_JDM_ID}\"]}" \
  "${BASE}/api/cars")"
CAR2_ID="$(echo "$CAR2" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['purchase_price']=='34.50' and d['is_public'] is False and len(d['tags'])==1; print(d['id'])")"
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"is_public":true}' "${BASE}/api/cars/${CAR2_ID}" | python3 -c "import sys,json; assert json.load(sys.stdin)['is_public'] is True"
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"is_public":false}' "${BASE}/api/cars/${CAR2_ID}" | python3 -c "import sys,json; assert json.load(sys.stdin)['is_public'] is False"

echo "[7/12] Testing search, combined filters, sorting, and pagination..."
curl -fsS "${AUTH[@]}" "${BASE}/api/cars?q=GRJ92" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['total']==1 and d['items'][0]['vehicle_model']=='Skyline GT-R'"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars?q=porsche&sort=model_asc&limit=2&offset=0" | python3 -c "import sys,json; d=json.load(sys.stdin); assert len(d['items'])==2 and d['total']==3 and d['has_more']"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars?limit=5&offset=0" | python3 -c "import sys,json; d=json.load(sys.stdin); assert len(d['items'])==5 and d['has_more'] and d['summary']['archived_count']==1"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars?is_favourite=true" | python3 -c "import sys,json; d=json.load(sys.stdin); assert all(x['is_favourite'] for x in d['items'])"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars?tag_id=${TAG_JDM_ID}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['total']>=4"

echo "[8/12] Testing duplicate detection..."
DUPS_COUNT="$(curl -fsS "${AUTH[@]}" "${BASE}/api/cars/duplicates?vehicle_model=GT-R%20Nismo&diecast_manufacturer_id=${MINI_GT_ID}&exclude_id=${CAR1_ID}" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")"
[ "$DUPS_COUNT" = "1" ]

echo "[9/12] Testing detail prev/next, PATCH, duplicate, favourite, archive & restore..."
curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${CAR2_ID}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['next_id'] is not None"
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"colour":"Midnight Purple"}' "${BASE}/api/cars/${CAR1_ID}" | grep -q '"colour":"Midnight Purple"'
DUP_ID="$(curl -fsS "${AUTH[@]}" -X POST "${BASE}/api/cars/${CAR2_ID}/duplicate" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['is_favourite'] is False and len(d['tags'])==1; print(d['id'])")"
curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d '{"is_favourite":true}' "${BASE}/api/cars/${CAR1_ID}/favourite" | grep -q '"is_favourite":true'
curl -fsS "${AUTH[@]}" -X POST "${BASE}/api/cars/${DUP_ID}/archive" | grep -q '"ownership_status":"archived"'
# Hidden from default active list, visible when include_archived=true
[ "$(curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${DUP_ID}" | python3 -c "import sys,json; print(json.load(sys.stdin)['archived_at'] is not None)")" = "True" ]
curl -fsS "${AUTH[@]}" -X POST "${BASE}/api/cars/${DUP_ID}/restore" | grep -q '"ownership_status":"owned"'

echo "[10/12] Testing multi-image upload, primary switch, reorder, serve & delete..."
python3 - <<PY
import struct, zlib
def make_png(path, w, h, rgb):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
make_png('${TMP_PNG}', 800, 400, (190, 30, 30))
make_png('${TMP_JPG}', 400, 300, (30, 90, 190))
PY
IMG1_ID="$(curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_PNG};type=image/png" "${BASE}/api/cars/${CAR1_ID}/images" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['is_primary'] is True; print(d['id'])")"
IMG2_ID="$(curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_JPG};type=image/png" "${BASE}/api/cars/${CAR1_ID}/images" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['is_primary'] is False; print(d['id'])")"
# Switch primary to IMG2
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"is_primary":true}' "${BASE}/api/cars/${CAR1_ID}/images/${IMG2_ID}" | grep -q '"is_primary":true'
# Reorder
curl -fsS "${AUTH[@]}" -X PUT -H 'Content-Type: application/json' -d "{\"image_ids\":[\"${IMG2_ID}\",\"${IMG1_ID}\"]}" "${BASE}/api/cars/${CAR1_ID}/images/reorder" | python3 -c "import sys,json; d=json.load(sys.stdin); assert len(d)==2 and d[0]['id']=='${IMG2_ID}'"
# Serve original & thumbnail (verify JPEG SOI on thumb)
curl -fsS "${AUTH[@]}" "${BASE}/api/media/cars/${IMG1_ID}/thumb" -o "$TMP_THUMB"
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'not jpeg: {b!r}'"
# Delete primary (IMG2) -> IMG1 must be promoted to primary
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${CAR1_ID}/images/${IMG2_ID}")" = "204" ]
curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${CAR1_ID}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert len(d['images'])==1 and d['images'][0]['id']=='${IMG1_ID}' and d['images'][0]['is_primary'] is True"

echo "[11/15] Testing permanent car delete & disk cleanup..."
ORIG_COUNT_BEFORE="$(find "$DATA_DIR/cars/originals" -type f | wc -l)"
[ "$ORIG_COUNT_BEFORE" = "1" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${CAR1_ID}")" = "204" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' "${BASE}/api/cars/${CAR1_ID}")" = "404" ]
ORIG_COUNT_AFTER="$(find "$DATA_DIR/cars/originals" -type f | wc -l)"
[ "$ORIG_COUNT_AFTER" = "0" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${DUP_ID}")" = "204" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${CAR2_ID}")" = "204" ]

echo "[12/15] Testing custom attributes CRUD & JSONB validation..."
ATTR_ID="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' \
  -d '{"key":"paint_finish","label":"Paint Finish","value_type":"single_select","options":["Gloss","Matte","Satin"]}' \
  "${BASE}/api/custom-attributes" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
curl -fsS "${AUTH[@]}" "${BASE}/api/custom-attributes" | grep -q '"paint_finish"'
# Reject invalid option value on car create
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d "{\"vehicle_model\":\"AttrBad\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\",\"custom_attributes\":\"{\\\"paint_finish\\\":\\\"Chrome\\\"}\"}" \
  "${BASE}/api/cars")" = "422" ]
# Accept valid option value
ATTR_CAR_ID="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' \
  -d "{\"vehicle_model\":\"AttrGood\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\",\"custom_attributes\":\"{\\\"paint_finish\\\":\\\"Matte\\\"}\"}" \
  "${BASE}/api/cars" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"label":"Finish Type"}' "${BASE}/api/custom-attributes/${ATTR_ID}" | grep -q '"Finish Type"'
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/custom-attributes/${ATTR_ID}")" = "204" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${ATTR_CAR_ID}")" = "204" ]

echo "[13/15] Testing smart collections CRUD..."
SC_ID="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' \
  -d '{"name":"E2E Smart","description":"Test filter","filters":"{\"scale_id\":\"all\"}","is_favourite":false}' \
  "${BASE}/api/smart-collections" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
curl -fsS "${AUTH[@]}" "${BASE}/api/smart-collections/${SC_ID}" | grep -q '"E2E Smart"'
curl -fsS "${AUTH[@]}" -X PATCH -H 'Content-Type: application/json' -d '{"name":"E2E Smart Renamed","is_favourite":true}' "${BASE}/api/smart-collections/${SC_ID}" | grep -q '"is_favourite":true'
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/smart-collections/${SC_ID}")" = "204" ]

echo "[14/15] Testing related variants, bulk operations, and reference data manage/merge..."
BC1="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"vehicle_model\":\"Bulk Skyline\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\",\"casting_number\":\"BLK-01\"}" "${BASE}/api/cars" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
BC2="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"vehicle_model\":\"Bulk Skyline\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\",\"casting_number\":\"BLK-01\"}" "${BASE}/api/cars" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${BC1}/related" | python3 -c "import sys,json; d=json.load(sys.stdin); assert any(x['id']=='${BC2}' for x in d)"
curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"action\":\"add_tags\",\"car_ids\":[\"${BC1}\",\"${BC2}\"],\"tag_ids\":[\"${TAG_JDM_ID}\"]}" "${BASE}/api/cars/bulk" | grep -q '"affected":2'
curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"action\":\"archive\",\"car_ids\":[\"${BC1}\",\"${BC2}\"]}" "${BASE}/api/cars/bulk" | grep -q '"affected":2'
curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"action\":\"restore\",\"car_ids\":[\"${BC1}\",\"${BC2}\"]}" "${BASE}/api/cars/bulk" | grep -q '"affected":2'
curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"action\":\"delete\",\"car_ids\":[\"${BC1}\",\"${BC2}\"]}" "${BASE}/api/cars/bulk" | grep -q '"affected":2'

# Reference data in-use delete guard (409) & merge
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/manufacturers/diecast/${MINI_GT_ID}")" = "409" ]
TMP_DM="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d '{"name":"Mini GT Dup"}' "${BASE}/api/manufacturers/diecast" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
TMP_CAR="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"vehicle_model\":\"MergeCar\",\"diecast_manufacturer_id\":\"${TMP_DM}\"}" "${BASE}/api/cars" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"source_id\":\"${TMP_DM}\",\"target_id\":\"${MINI_GT_ID}\"}" "${BASE}/api/manufacturers/diecast/merge" | grep -q '"name":"Mini GT"'
curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${TMP_CAR}" | grep -q "\"diecast_manufacturer_id\":\"${MINI_GT_ID}\""
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${TMP_CAR}")" = "204" ]

echo "[15/20] Testing Phase 3 location stats, CRUD, hierarchy, and cycle prevention..."
curl -fsS "${AUTH[@]}" "${BASE}/api/locations/stats" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['total_locations']==11 and d['assigned_cars']>=0"
HOME_ID="$(curl -fsS "${AUTH[@]}" "${BASE}/api/locations" | python3 -c "import sys,json; print([x['id'] for x in json.load(sys.stdin) if x['name']=='Home'][0])")"
CAB_ID="$(curl -fsS "${AUTH[@]}" "${BASE}/api/locations" | python3 -c "import sys,json; print([x['id'] for x in json.load(sys.stdin) if x['name']=='Display Cabinet 1'][0])")"
LOC_A="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"name\":\"Phase3 Test Shelf\",\"parent_id\":\"${CAB_ID}\",\"location_type\":\"shelf\",\"capacity\":10}" "${BASE}/api/locations" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['short_code'] and len(d['ancestors'])==2; print(d['id'])")"
LOC_B="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"name\":\"Phase3 Sub Box\",\"parent_id\":\"${LOC_A}\",\"location_type\":\"box\"}" "${BASE}/api/locations" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")"
# Cycle prevention: moving LOC_A inside its child LOC_B must return 422
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -d "{\"parent_id\":\"${LOC_B}\"}" "${BASE}/api/locations/${LOC_A}")" = "422" ]
# Cannot delete LOC_A while it has child LOC_B (409)
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/locations/${LOC_A}")" = "409" ]

echo "[16/20] Testing location car counts, descendant listing, and unassigned filter..."
LOC_CAR="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"vehicle_model\":\"ShelfTestCar\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\",\"location_id\":\"${LOC_B}\"}" "${BASE}/api/cars" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['short_code']; print(d['id'])")"
LOC_CAR_CODE="$(curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${LOC_CAR}" | python3 -c "import sys,json; print(json.load(sys.stdin)['short_code'])")"
curl -fsS "${AUTH[@]}" "${BASE}/api/locations/${LOC_A}/cars?include_descendants=false" | python3 -c "import sys,json; assert json.load(sys.stdin)['total']==0"
curl -fsS "${AUTH[@]}" "${BASE}/api/locations/${LOC_A}/cars?include_descendants=true" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['total']==1 and d['items'][0]['id']=='${LOC_CAR}'"
curl -fsS "${AUTH[@]}" "${BASE}/api/locations/${HOME_ID}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['total_car_count']>=1"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars?unassigned=true" | python3 -c "import sys,json; d=json.load(sys.stdin); assert all(x['location_id'] is None for x in d['items'])"

echo "[17/20] Testing location image upload, thumbnail serve, and delete..."
LIMG_ID="$(curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_PNG};type=image/png" "${BASE}/api/locations/${LOC_A}/images" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['is_primary'] is True; print(d['id'])")"
curl -fsS "${AUTH[@]}" "${BASE}/api/media/locations/${LIMG_ID}/thumb" -o "$TMP_THUMB"
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'not jpeg: {b!r}'"
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/locations/${LOC_A}/images/${LIMG_ID}")" = "204" ]

echo "[18/20] Testing QR payload endpoints and short-code lookup..."
LOC_B_CODE="$(curl -fsS "${AUTH[@]}" "${BASE}/api/locations/${LOC_B}" | python3 -c "import sys,json; print(json.load(sys.stdin)['short_code'])")"
curl -fsS "${AUTH[@]}" "${BASE}/api/locations/${LOC_B}/qr" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['kind']=='location' and d['url_path']=='/storage/${LOC_B}'"
curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${LOC_CAR}/qr" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['kind']=='car' and d['url_path']=='/cars/${LOC_CAR}'"
curl -fsS "${AUTH[@]}" "${BASE}/api/lookup/${LOC_CAR_CODE}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['kind']=='car' and d['id']=='${LOC_CAR}'"
curl -fsS "${AUTH[@]}" "${BASE}/api/lookup/${LOC_B_CODE}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['kind']=='location' and d['id']=='${LOC_B}'"
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' "${BASE}/api/lookup/DOES-NOT-EXIST")" = "404" ]

echo "[19/20] Testing delete-with-cars 409 guard and ?unassign_cars=true..."
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/locations/${LOC_B}")" = "409" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/locations/${LOC_B}?unassign_cars=true")" = "204" ]
curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${LOC_CAR}" | python3 -c "import sys,json; assert json.load(sys.stdin)['location_id'] is None"
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/locations/${LOC_A}")" = "204" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${LOC_CAR}")" = "204" ]

echo "[20/21] Testing graceful SIGTERM shutdown..."
kill -TERM "$SERVER_PID"
wait "$SERVER_PID"
EXIT_RC=$?
SERVER_PID=""
[ "$EXIT_RC" = "0" ]
grep -q '"event":"shutdown","service":"castline-api","status":"clean"' "$SERVER_LOG"

echo "[21/22] Testing AI vision identification and PostgreSQL AI import queue..."
MOCK_AI_PID=""
AI_SERVER_LOG="$(mktemp /tmp/castline-ai-server.XXXXXX.log)"
MOCK_AI_PY="$(mktemp /tmp/castline-mock-ai.XXXXXX.py)"
cat >"$MOCK_AI_PY" <<'PY'
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

CALL_COUNT = 0

class H(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        assert self.path == '/v1/models', f'bad GET path {self.path}'
        assert self.headers.get('Authorization') == 'Bearer test-key'
        resp = json.dumps({"data": [{"id": "mock-vision-1"}, {"id": "gemma3:4b"}]}).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(resp)))
        self.end_headers()
        self.wfile.write(resp)
    def do_POST(self):
        global CALL_COUNT
        CALL_COUNT += 1
        ln = int(self.headers.get('Content-Length', '0'))
        body = json.loads(self.rfile.read(ln).decode('utf-8'))
        assert self.path == '/v1/chat/completions', f'bad path {self.path}'
        assert self.headers.get('Authorization') == 'Bearer test-key'
        assert body['model'] == 'mock-vision-1'
        # Calls 1 & 2 return high confidence (sync identify + queue auto_create); call 3+ returns medium (needs_review).
        content_parts = body['messages'][1]['content']
        if CALL_COUNT >= 2:
            # Multi-photo queue jobs send 2 images + 1 text prompt in one LLM request.
            assert len(content_parts) == 3, f'expected 3 content parts for call {CALL_COUNT}, got {len(content_parts)}'
        conf = "high" if CALL_COUNT <= 2 else "medium"
        model_name = "911 GT3 RS" if CALL_COUNT <= 2 else "Skyline GT-R"
        content = json.dumps({
            "vehicle_manufacturer": "Porsche" if CALL_COUNT <= 2 else "Nissan",
            "vehicle_model": model_name,
            "vehicle_generation": "992" if CALL_COUNT <= 2 else "R34",
            "vehicle_year": 2023 if CALL_COUNT <= 2 else 1999,
            "colour": "Guards Red" if CALL_COUNT <= 2 else "Bayside Blue",
            "diecast_manufacturer": "Mini GT",
            "scale": "1:64",
            "edition": "Limited Edition",
            "packaging_type": "Box",
            "confidence": conf,
            "notes": f"Mock AI call #{CALL_COUNT}"
        })
        resp = json.dumps({"choices": [{"message": {"content": content}}]}).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(resp)))
        self.end_headers()
        self.wfile.write(resp)

HTTPServer(('127.0.0.1', 18099), H).serve_forever()
PY
python3 "$MOCK_AI_PY" >/tmp/castline-mock-ai.log 2>&1 &
MOCK_AI_PID=$!
for _ in $(seq 1 30); do
  if python3 -c "import socket; s=socket.create_connection(('127.0.0.1', 18099), 0.2); s.close()" 2>/dev/null; then break; fi
  sleep 0.1
done
AI_BASE_URL="http://127.0.0.1:18099/v1" AI_API_KEY="test-key" AI_MODEL="mock-vision-1" \
  "$BIN" >"$AI_SERVER_LOG" 2>&1 &
SERVER_PID=$!
for _ in $(seq 1 50); do
  if curl -fsS "${BASE}/api/health" >/dev/null 2>&1; then break; fi
  sleep 0.1
done
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/status" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['enabled'] is True and d['model']=='mock-vision-1'"
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/models" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['enabled'] is True and d['models']==['mock-vision-1','gemma3:4b'] and d['error'] is None, d"
curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_PNG};type=image/png" "${BASE}/api/cars/identify" | python3 -c "
import sys, json
d = json.load(sys.stdin)
assert d['vehicle_model'] == '911 GT3 RS', d
assert d['diecast_manufacturer'] == 'Mini GT', d
assert d['colour'] == 'Guards Red', d
assert d['confidence'] == 'high', d
assert d['matched_vehicle_manufacturer_id'] is not None, d
assert d['matched_diecast_manufacturer_id'] is not None, d
assert d['matched_scale_id'] is not None, d
assert d['matched_edition_id'] is not None, d
"

echo "[22/22] Testing PostgreSQL AI import queue (multi-photo single job, auto_create, needs_review -> approve, retry, delete safety)..."
JOB1_JSON="$(curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_PNG};type=image/png" -F "file=@${TMP_JPG};type=image/jpeg" -F "is_public=false" "${BASE}/api/ai/queue")"
JOB1_ID="$(echo "$JOB1_JSON" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['status']=='queued' and d['is_public'] is False and d['image_count']==2 and len(d['images'])==2, d; print(d['id'])")"
AUTO_CAR_ID=""
for _ in $(seq 1 60); do
  J1="$(curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue/${JOB1_ID}")"
  ST="$(echo "$J1" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")"
  if [ "$ST" = "auto_created" ]; then
    AUTO_CAR_ID="$(echo "$J1" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['created_car_id'] and d['confidence']=='high' and d['image_count']==2, d; print(d['created_car_id'])")"
    break
  fi
  if [ "$ST" = "failed" ] || [ "$ST" = "needs_review" ]; then
    echo "Job 1 ended in unexpected status: $J1" >&2
    exit 1
  fi
  sleep 0.1
done
[ -n "$AUTO_CAR_ID" ]
AUTO_IMG_IDS="$(curl -fsS "${AUTH[@]}" "${BASE}/api/cars/${AUTO_CAR_ID}" | python3 -c "
import sys, json
d = json.load(sys.stdin)
assert d['vehicle_model'] == '911 GT3 RS', d
assert d['is_public'] is False, d
assert len(d['images']) == 2, d
assert d['images'][0]['is_primary'] is True and d['images'][1]['is_primary'] is False, d
print(d['images'][0]['id'] + ' ' + d['images'][1]['id'])
")"
AUTO_IMG_1="$(echo "$AUTO_IMG_IDS" | awk '{print $1}')"
AUTO_IMG_2="$(echo "$AUTO_IMG_IDS" | awk '{print $2}')"

# Job 2 returns medium confidence with 2 photos -> must land in needs_review as ONE job
JOB2_JSON="$(curl -fsS "${AUTH[@]}" -X POST -F "file=@${TMP_PNG};type=image/png" -F "file=@${TMP_JPG};type=image/jpeg" "${BASE}/api/ai/queue")"
JOB2_ID="$(echo "$JOB2_JSON" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['image_count']==2 and len(d['images'])==2, d; print(d['id'])")"
JOB2_IMG2_ID="$(echo "$JOB2_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['images'][1]['id'])")"
for _ in $(seq 1 60); do
  J2="$(curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue/${JOB2_ID}")"
  ST2="$(echo "$J2" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")"
  if [ "$ST2" = "needs_review" ]; then
    echo "$J2" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['created_car_id'] is None and d['extracted']['vehicle_model']=='Skyline GT-R' and d['image_count']==2, d"
    break
  fi
  if [ "$ST2" = "failed" ] || [ "$ST2" = "auto_created" ]; then
    echo "Job 2 ended in unexpected status: $J2" >&2
    exit 1
  fi
  sleep 0.1
done
[ "$ST2" = "needs_review" ]
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue/${JOB2_ID}/media/thumb" -o "$TMP_THUMB"
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'not jpeg: {b!r}'"
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue/${JOB2_ID}/images/${JOB2_IMG2_ID}/thumb" -o "$TMP_THUMB"
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'second img not jpeg: {b!r}'"

# Retry resets needs_review back to queued, let it process again back to needs_review
curl -fsS "${AUTH[@]}" -X POST "${BASE}/api/ai/queue/${JOB2_ID}/retry" | python3 -c "import sys,json; assert json.load(sys.stdin)['status']=='queued'"
for _ in $(seq 1 60); do
  ST2="$(curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue/${JOB2_ID}" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")"
  [ "$ST2" = "needs_review" ] && break
  sleep 0.1
done
[ "$ST2" = "needs_review" ]

# Approve Job 2 -> creates car with BOTH photos attached, marks job completed
APPROVED_CAR_ID="$(curl -fsS "${AUTH[@]}" -X POST -H 'Content-Type: application/json' -d "{\"vehicle_model\":\"Skyline GT-R\",\"diecast_manufacturer_id\":\"${MINI_GT_ID}\"}" "${BASE}/api/ai/queue/${JOB2_ID}/approve" | python3 -c "
import sys, json
d = json.load(sys.stdin)
assert d['vehicle_model'] == 'Skyline GT-R', d
assert len(d['images']) == 2, d
assert d['images'][0]['is_primary'] is True and d['images'][1]['is_primary'] is False, d
print(d['id'])
")"
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue/${JOB2_ID}" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['status']=='completed' and d['created_car_id']=='${APPROVED_CAR_ID}', d"
curl -fsS "${AUTH[@]}" "${BASE}/api/ai/queue" | python3 -c "import sys,json; d=json.load(sys.stdin); assert d['counts']['auto_created']==1 and d['counts']['completed']==1 and d['counts']['total']==2, d"

# Deleting Job 1 must preserve BOTH images of the auto-created car on disk!
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/ai/queue/${JOB1_ID}")" = "204" ]
curl -fsS "${AUTH[@]}" "${BASE}/api/media/cars/${AUTO_IMG_1}/thumb" -o "$TMP_THUMB"
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'img1 not jpeg after job delete: {b!r}'"
curl -fsS "${AUTH[@]}" "${BASE}/api/media/cars/${AUTO_IMG_2}/thumb" -o "$TMP_THUMB"
python3 -c "b=open('${TMP_THUMB}','rb').read(3); assert b==b'\xff\xd8\xff', f'img2 not jpeg after job delete: {b!r}'"
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/ai/queue/${JOB2_ID}")" = "204" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${AUTO_CAR_ID}")" = "204" ]
[ "$(curl -sS "${AUTH[@]}" -o /dev/null -w '%{http_code}' -X DELETE "${BASE}/api/cars/${APPROVED_CAR_ID}")" = "204" ]

kill -TERM "$SERVER_PID" && wait "$SERVER_PID"
AI_EXIT_RC=$?
SERVER_PID=""
[ "$AI_EXIT_RC" = "0" ]
grep -q '"event":"ai_queue_worker_started"' "$AI_SERVER_LOG"
grep -q '"event":"ai_queue_worker_stopped"' "$AI_SERVER_LOG"
grep -q '"event":"shutdown","service":"castline-api","status":"clean"' "$AI_SERVER_LOG"

kill "$MOCK_AI_PID" 2>/dev/null || true
wait "$MOCK_AI_PID" 2>/dev/null || true
rm -f "$AI_SERVER_LOG" "$MOCK_AI_PY" /tmp/castline-mock-ai.log

echo "ALL PHASE 1 + 2A + 3A + AI + QUEUE API INTEGRATION TESTS PASSED (22/22)!"
