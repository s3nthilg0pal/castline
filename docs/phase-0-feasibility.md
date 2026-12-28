# Castline — Phase 0 Blood Technical Feasibility Report

**Date:** 2026-12-28  
**Project:** Castline (`castline`) — Personal Diecast Collection Manager  
**PoC Location:** [`experiments/blood-poc/`](../experiments/blood-poc/)  
**Overall Verdict:** **GO** — Blood `0.0.25` satisfies all core backend requirements for Castline Phase 1–3 with small, well-scoped workarounds documented below.

---

## 1. Pinned Versions

| Component         | Version / Ref                              | Notes                                                                         |
| ----------------- | ------------------------------------------ | ----------------------------------------------------------------------------- |
| Blood compiler    | `0.0.25` (store vintage `#e480e909`)       | Pinned via `toolchain: "0.0.25"` in `package.blood`                           |
| Blood repo commit | `427981f4d5a53da52eaa1f70b75170bd23c2de46` | Locked in `experiments/blood-poc/package.lock` (`refs/tags/v0.0.25`)          |
| PostgreSQL        | `18.7`                                     | User-space via `mise.toml`; `pg_trgm` + native `uuidv7()` verified            |
| Node.js           | `26.15.0`                                  | `mise.toml`                                                                   |
| pnpm              | `10.34.10`                                 | `mise.toml`                                                                   |
| Vite+ (`vp`)      | `1.12.0`                                   | Installed globally (`VP_NODE_MANAGER=no` alongside `mise`)                    |
| Clang             | `22.1.8` (`conda:clang`)                   | `mise.toml` (note: `vfox:jdx/vfox-clang@22.1.3` installed an empty directory) |

### Locked Blood Packages (`experiments/blood-poc/package.lock`)

All 13 verified packages resolve to `https://github.com/anomalyco/blood.git` at commit `427981f4d5a53da52eaa1f70b75170bd23c2de46` (`v0.0.25`, BLAKE3-verified):

- Direct: `http`, `sql`, `sql.pg`, `pg`, `image`, `log`, `config`
- Transitive: `html`, `pool`, `schedule`, `tls`, `tls.io`, `toml`

---

## 2. 20-Capability Verification Matrix

| #   | Capability                       | Status                    | Blood API / Implementation                                                                                      | Verification Evidence                                                                                          | Caveats / Workarounds                                                                                                                                                                                                |
| --- | -------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Start HTTP server                | **Verified**              | `http.listen_on`, `http.serve_on_signals`                                                                       | `smoke-test.sh` `[1/9]`, `[9/9]`                                                                               | `http.serve` binds loopback only; use `http.listen_on(http.ANY_ADDR, port)` in containers.                                                                                                                           |
| 2   | Handle HTTP requests & responses | **Verified**              | `http.App`, `http.Request`, `http.Response`                                                                     | `smoke-test.sh` `[2/9]–[8/9]` + loopback test                                                                  | `Config.max_body` defaults to 1 MiB; raise to 16–20 MiB on upload server/endpoint.                                                                                                                                   |
| 3   | Typed REST API routes            | **Verified**              | `http.Endpoint`, `http.RouterBuilder.add_endpoint`                                                              | 10 routes registered & tested (`{id}` path params, method matching)                                            | Route conflicts fail at startup via `http.RouteConflict`.                                                                                                                                                            |
| 4   | Connect to PostgreSQL            | **Verified**              | `sql.pg.Pool.open_url`, `sql.pg.Pooled`                                                                         | Live PG 18.7 connection on `127.0.0.1:54329`                                                                   | `pkg/pg` dials IPv4 TCP only (no Unix socket / IPv6 dial).                                                                                                                                                           |
| 5   | Parameterised SQL queries        | **Verified**              | `sql"..."` bound params                                                                                         | `smoke-test.sh` `[5/9]` including SQLi payload `Skyline'); DROP TABLE poc_items; --`                           | Always bind via `$x` / `${expr}`; never pass user input to `sql.frag` / `sql.unsafe_raw`.                                                                                                                            |
| 6   | Map DB results to typed structs  | **Verified**              | `@derive(sql.Row)`, `query_as`, `query_one`, `query_opt`, `returning_one`                                       | `PocItemRow`, `PocImageRow`, `VersionRow`, `CountRow`, `IdRow`                                                 | Cast `UUID::text`, `JSONB::text`, `NUMERIC::text`, `TIMESTAMPTZ::text` in SQL for clean typed `str` / `Option<str>` mapping without float rounding.                                                                  |
| 7   | Database transactions            | **Verified**              | `sql.tx_write<T>() { mut tx => ... }`                                                                           | `smoke-test.sh` `[6/9]` CHECK constraint failure rolled back sentinel insert (`count_before == count_after`)   | Inside `sql.tx_write`, annotate type param (`sql.tx_write<i64>()`) when wrapped in `try/catch`.                                                                                                                      |
| 8   | JSON serialise / deserialise     | **Verified**              | `@derive(std.Json)`, `std.json.encode`, `std.json.decode<T>`                                                    | `poc_tests.blood` roundtrip + live API                                                                         | Non-matching JSON returns `std.json.Bad` -> mapped to `422`.                                                                                                                                                         |
| 9   | Request validation               | **Verified**              | Explicit validators (`is_valid_uuid`, required non-empty strings, numeric limits)                               | `400` invalid UUID, `422` missing required fields / bad JSON                                                   | Runtime traps exit process `101`; validate all untrusted input before parsing/indexing.                                                                                                                              |
| 10  | Multipart file uploads           | **Verified (custom)**     | Custom bounds-checked RFC 7578 parser (`multipart.blood`)                                                       | `poc_tests.blood` + `smoke-test.sh` `[7/9]` real PNG upload                                                    | `pkg/http` only provides `http.Form` for `application/x-www-form-urlencoded`; custom parser handles multipart cleanly.                                                                                               |
| 11  | Read & write image files         | **Verified**              | `std.sys.Fs.write_atomic`, `read_regular_bounded_nofollow`, `is_safe_storage_key`                               | `poc_tests.blood` (`MemFs`) + `smoke-test.sh` `[7/9]`                                                          | Atomic write + symlink refusal + generated random hex filenames prevent path traversal and partial files.                                                                                                            |
| 12  | Image thumbnails                 | **Verified**              | `image.inspect`, `image.decode`, `image.resample(..., .Lanczos)`, `image.flatten_rgba`, `image.jpeg_encode_420` | `poc_tests.blood` (PNG & JPEG) + `smoke-test.sh` `[7/9]` (verified JPEG SOI `FF D8 FF`)                        | `pkg/image` intentionally does **not** apply EXIF orientation — normalize EXIF client-side in browser on upload (canvas) while retaining server-side validation & thumbnail generation.                              |
| 13  | Concurrent requests              | **Verified**              | `http` poll reactor + `sql.pg.Pool`                                                                             | `smoke-test.sh` `[8/9]`: 20 concurrent POSTs completed in ~20 ms total (670–1226 µs each), exact DB count `22` | Pool bounds concurrent PG connections safely.                                                                                                                                                                        |
| 14  | Consistent error responses       | **Verified**              | `ErrorBody { error: { code, message, request_id } }` + `X-Request-Id` header                                    | Verified across `400`, `401`, `404`, `422`, `500`, `503` + structured JSON stderr logs                         | `std.Show` uses `fn show(x: Self, mut s: str)`. Multi-error `catch` arms require explicit per-type arms or nested `try/catch`.                                                                                       |
| 15  | Automated backend tests          | **Verified**              | `blood test` + `http.Call.Loopback` + `sql.Recorder(.Postgres)` + `MemFs`                                       | `ok listed=0 picked=10 executed=10 passed=10 failed=0 skipped=0 refused=0`                                     | `blood check` (`ok: check`) and `blood lint` (`ok: 0 lint findings`) also pass cleanly.                                                                                                                              |
| 16  | OpenAPI contract                 | **Verified (hybrid)**     | `http.openapi(endpoints())`                                                                                     | `smoke-test.sh` `[3/9]` returns `{"openapi":"3.1.0",...}`                                                      | Built-in `http.openapi` outputs only paths, methods, summary, operationId, and success status (no request/response schemas, query params, or errors). Maintain `contracts/openapi.yaml` explicitly + contract tests. |
| 17  | Linux native executable          | **Verified**              | `blood build -o blood-poc-bin`                                                                                  | **3.4 MB** x86-64 ELF binary; `ldd` shows **only `libc.so.6`** (+ `linux-vdso.so.1`, `ld-linux-x86-64.so.2`)   | Zero conda RPATH or external C library (`libpq`/`libssl`) runtime dependencies.                                                                                                                                      |
| 18  | Docker container packaging       | **Drafted (CI-verified)** | [`experiments/blood-poc/Dockerfile`](../experiments/blood-poc/Dockerfile)                                       | Multi-stage `debian:trixie-slim`, non-root `castline` user, `HEALTHCHECK`                                      | Docker is not installed on this local host; image build verification will run on a Docker host / GitHub Actions.                                                                                                     |
| 19  | Running behind Caddy             | **Drafted**               | [`experiments/blood-poc/Caddyfile`](../experiments/blood-poc/Caddyfile)                                         | Strips client identity headers, `forward_auth` for Authelia, proxies `/api/*` with `X-Proxy-Secret`            | Verified config design; live Caddy+Authelia smoke test occurs on deployment host.                                                                                                                                    |
| 20  | Trusted auth proxy identity      | **Verified**              | `authenticate()` checking `Remote-User` / `X-Auth-User` + optional `X-Proxy-Secret`                             | `poc_tests.blood` loopback + `smoke-test.sh` `[4/9]` (`401` missing/wrong secret, `200` valid)                 | Zero custom auth, password hashing, TLS, or JWT verification inside Blood.                                                                                                                                           |

---

## 3. Runtime, Security & Operational Limitations

1. **Pre-alpha language & unaudited crypto/TLS:**
   - Do **not** use Blood's `std.crypto`, `pkg/tls`, or `pkg/jwt` in production.
   - Use `sslmode=disable` for PostgreSQL only on loopback (`127.0.0.1`) or an isolated private Docker network.
   - Terminate TLS and perform authentication exclusively at Caddy + external auth proxy (e.g., Authelia).
   - Always strip client-supplied identity headers (`Remote-User`, `X-Auth-User`, `X-Proxy-Secret`, etc.) at Caddy.
2. **Runtime traps exit the server (`101`):**
   - A trap skips `defer` and graceful drain and terminates the process.
   - All HTTP handlers must avoid unchecked indexing (`v[i]` — use `get_view`/`get_cloned` or explicit bounds checks) and unsafe integer overflow, and handle recoverable errors explicitly.
3. **Blood `0.0.25` API / syntax quirks encountered:**
   - Package names allow only ASCII letters, digits, `_`, and `.` (no hyphens; e.g. `blood_poc`, `castline_api`).
   - Direct dependencies keep capabilities on `Dep`; do **not** duplicate them in `grants`, and keep one `Grant` per target package.
   - `std.Show.show` takes `(x: Self, mut s: str)` (appends to buffer).
   - `fails { str }` is invalid; define a typed error struct/enum.
   - `catch` multi-statement bodies require `{ ... }`, and catch-all arms cannot read fields across heterogeneous error types (use nested `try/catch` or explicit arms).
   - `sql.tx_write<T>()` needs explicit `<T>` when nested directly inside a `try` block.
   - `http.Response` `Content-Type` header and JSON error formatting work cleanly; `blood lint` enforces `@derive(Copy)` and flags silent `catch` swallows.
4. **PostgreSQL type mapping convention:**
   - Cast `UUID::text`, `JSONB::text`, `NUMERIC(12,2)::text`, `DATE::text`, and `TIMESTAMPTZ::text` in `SELECT`/`RETURNING`, and cast `CAST($x AS uuid)`, `CAST($x AS jsonb)`, `CAST($x AS numeric(12,2))`, `CAST($x AS date)` in `INSERT`/`UPDATE`. This guarantees exact decimal precision for NZD prices and full JSONB fidelity with zero ORM magic.
5. **Image EXIF orientation:**
   - `pkg/image` does not auto-rotate based on EXIF tags. During Phase 1, the frontend upload workflow will normalize image orientation (and can optionally generate a fast client preview), while the Blood backend validates magic bytes, enforces pixel/byte caps, preserves original bytes, and generates `JPEG 4:2:0` Lanczos thumbnails.
6. **Local environment note:**
   - Docker and Caddy binaries are not installed on this development machine; local dev uses `mise` PostgreSQL `18.7`, direct Blood server, and Vite+ dev proxy. Container images and `Caddyfile` will be exercised in CI / Debian deployment host.
