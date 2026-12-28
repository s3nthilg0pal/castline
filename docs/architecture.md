# Castline — Architecture & Phased Plan

## 1. High-Level Architecture

Castline is a single-repository, self-hosted web application designed for personal use with **10,000+ diecast collection entries**.

```text
Browser (Desktop / Mobile)
    │  HTTPS
    ▼
Caddy Reverse Proxy (TLS termination, strips client identity headers)
    ├──► External Auth Proxy (Authelia forward_auth -> sets Remote-User)
    ├──► Static SPA (apps/web built via Vite+)
    └──► /api/* (+ X-Proxy-Secret)
            │  HTTP (private network)
            ▼
       Blood 0.0.25 Backend (apps/api — 3.4 MB native Linux binary, libc only)
            ├──► PostgreSQL 18 (direct SQL via sql + sql.pg, parameterised, uuidv7, FTS + pg_trgm, JSONB)
            └──► Persistent Filesystem (/data/{cars,locations}/{originals,thumbnails}, atomic writes)
```

### Repository Structure

- `apps/api/` — Blood `0.0.25` backend organised by feature (`collection`, `manufacturers`, `series`, `editions`, `media`, `tags`, `locations`, `search`, `settings`, `infrastructure`, `main.blood`).
- `apps/web/` — React + TypeScript (strict) + Vite+ + Tailwind CSS v4 + shadcn/ui + `@phosphor-icons/react` + TanStack Router / Query / Form / Table / Virtual / Devtools.
- `packages/api-client/` — Typed fetch client + generated TypeScript types from `contracts/openapi.yaml` (no Axios).
- `contracts/openapi.yaml` — Authoritative OpenAPI 3.1 contract (hand-maintained with contract tests; `http.openapi` lacks schemas).
- `database/migrations/` — Version-controlled SQL migrations (`0001_initial_schema.sql` verified on PG 18.7).
- `database/seeds/` — Development seed SQL (`0001_dev_seed.sql`).
- `experiments/blood-poc/` — Completed Phase 0 feasibility PoC.
- `tests/e2e/` — Playwright end-to-end tests (desktop + mobile viewports).
- `scripts/` — Local PostgreSQL lifecycle, migration runner, backup/restore (`pg_dump`/`pg_restore` + media archive).

### Key Architectural Decisions

1. **Direct SQL, no ORM:** Parameterised `sql"..."` queries with `@derive(sql.Row)`. Exact types cast explicitly (`::text` / `CAST($x AS uuid|jsonb|numeric|date)`).
2. **Performance for 10,000+ entries:**
   - Database-level filtering, stable cursor pagination `(created_at DESC, id DESC)` (or sort-column + `id` tiebreaker).
   - Weighted `TSVECTOR` `search_document` maintained via triggers + `GIN` index + `pg_trgm` indexes for partial matching (`casting_number`, `product_number`, `vehicle_model`, `colour`, `notes`).
   - Avoid N+1 queries (batch-load images and tags via `ANY($1::uuid[])` or JSON aggregation in SQL).
   - Frontend virtualisation (`TanStack Virtual`) for large gallery grids, tables, and long autocomplete lists.
3. **Media Storage:**
   - Random hex storage keys (never user filenames), validated via `image.inspect` magic bytes + pixel/size limits, written atomically (`std.sys.Fs.write_atomic`), read with `read_regular_bounded_nofollow`.
   - Originals preserved; server generates Lanczos `JPEG 4:2:0` thumbnails (`pkg/image`). Browser normalizes EXIF orientation on upload.
   - DB-first cleanup on failures so orphan files are minimised.
4. **Trust Boundary & Security:**
   - Zero custom crypto/JWT/password hashing in Blood.
   - External auth proxy via Caddy (`forward_auth`) sets `Remote-User`; Caddy strips untrusted client identity headers and injects optional `X-Proxy-Secret`.
   - Both SPA and `/api/*` (including images) are behind auth.
5. **State Management (Frontend):**
   - Server state: TanStack Query (centralised query keys, optimistic favourites, infinite queries).
   - URL state: TanStack Router (type-safe params, search/filter/sort in URL).
   - Form state: TanStack Form + Zod.
   - Table state: TanStack Table + shadcn/ui.
   - Local UI prefs: React state / `localStorage`; persisted app prefs: backend `settings` table (`NZD` default currency).
   - No Redux or Axios.

---

## 2. Blood-Specific Technical Risks & Mitigations

| Risk                              | Severity | Mitigation                                                                                                                   |
| --------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Runtime trap kills server (`101`) | High     | Avoid unchecked indexing & overflowing math; validate all request input; use `get_view`/`get_cloned`; run `blood lint`.      |
| Unaudited Blood crypto/TLS        | High     | Never use Blood TLS/crypto for public traffic or auth. Terminate TLS at Caddy; `sslmode=disable` on private DB network only. |
| No built-in multipart parser      | Medium   | Reuse Phase 0 bounds-checked RFC 7578 parser (`multipart.blood`) with strict size/part caps.                                 |
| Skeleton-only `http.openapi`      | Low      | Maintain `contracts/openapi.yaml` explicitly and validate responses via contract tests.                                      |
| Pre-alpha compiler churn          | Medium   | Pin `toolchain: "0.0.25"` and `package.lock` (BLAKE3-verified commit); run CI checks on pinned version.                      |
| `pkg/image` skips EXIF rotation   | Low      | Normalize EXIF orientation client-side before upload; keep server-side magic-byte validation + thumbnailing.                 |
| `pkg/pg` IPv4-only TCP            | Low      | Configure local PG and Docker Compose with IPv4 `127.0.0.1` / service DNS resolving to IPv4.                                 |

---

## 3. Phased Implementation Plan

### Phase 0 — Technical Feasibility (Complete)

- [x] Pin toolchains (`blood 0.0.25`, `node 26.15.0`, `pnpm 10.34.10`, `vp 1.12.0`, `postgres 18.7`, `clang 22.1.8`).
- [x] Bootstrap local PG 18.7 cluster + `scripts/db-{start,stop,reset}.sh`.
- [x] Verify all 20 capabilities via `experiments/blood-poc/` (`check`, `lint`, `test` 10/10, `build` 3.4 MB binary, `smoke-test.sh` 9/9).
- [x] Create & verify `0001_initial_schema.sql` and `0001_dev_seed.sql` on PG 18.7.
- [x] Document `AGENTS.md`, `docs/phase-0-feasibility.md`, and `docs/architecture.md`.

### Phase 1 — Core Digital Garage

- **M1.1 Monorepo & Vite+ Setup:** Root `package.json`, `pnpm-workspace.yaml`, `vite.config.ts` (Vite Task orchestration), `apps/web` (React, TS strict, Tailwind v4, shadcn/ui, Phosphor Icons, TanStack Router/Query/Form/Devtools), `packages/api-client`, `contracts/openapi.yaml`.
- **M1.2 Blood Backend Foundation (`apps/api`):** Config, structured JSON logging + `X-Request-Id`, auth middleware, health endpoint, migration execution script, reusable `multipart.blood` and `media.blood`, error envelope helpers, loopback + live PG integration tests.
- **M1.3 Reference Data Read/Quick-Create APIs:** `/api/manufacturers/vehicles`, `/api/manufacturers/diecast`, `/api/series`, `/api/scales`, `/api/editions`, `/api/categories`, `/api/settings`.
- **M1.4 Collection CRUD, Search, Filter, Sort, Pagination:** `/api/cars`, `/api/cars/:id`, `/api/cars/:id/duplicate`, archive/restore/permanent delete, weighted FTS + trigram search, combined filters, stable sorting & cursor pagination, duplicate detection hints.
- **M1.5 Car Media Management:** `/api/cars/:id/images` (multipart upload, EXIF-normalized client upload, server validation & JPEG Lanczos thumbnails, primary selection, reorder, delete, original & thumbnail streaming/serving).
- **M1.6 Core Frontend Experience:** App shell (collapsible sidebar, mobile nav, light/dark theme), photography-first Gallery View (compact/comfortable/large densities, lazy loading, empty states, active filter chips), Quick-Add dialog + Full-Detail form (autocomplete, save & add another, duplicate warning, drag-drop/camera multi-upload), Car Detail page (carousel, full-screen viewer, prev/next nav, edit/duplicate/favourite/archive/delete).
- **M1.7 Phase 1 Deployment & Verification:** `Dockerfile`, `docker-compose.yml`, `Caddyfile`, Vitest unit tests, Playwright E2E smoke suite (desktop + mobile), `vp check` / `blood check` / `blood lint` / `blood test`.

### Phase 2 — Collection Organisation

- **M2.1 Views & Inventory Table:** List View, TanStack Table inventory view (server-side filter/sort, column visibility/resize/reorder, row selection, sticky headers, persistent prefs), Grouped View (by vehicle mfr, diecast mfr, scale, series, edition, location, acquisition year), TanStack Virtual for large datasets.
- **M2.2 Favourites, Tags & Custom Attributes:** Dedicated Favourites page with optimistic toggles; Tags CRUD + autocomplete; Custom Attribute definitions & JSONB validation (text, number, boolean, date, single/multi select).
- **M2.3 Smart Collections & Related Variants:** Dynamic saved filter JSON collections (CRUD, rename, favourite); automatic related variants on Car Detail page.
- **M2.4 Bulk Operations & Reference Data Management:** Transactional `/api/cars/bulk` (delete, archive, tag add/remove, manufacturer/series/edition/location/metadata updates) with confirmation & result reporting; `/manage` UI for manufacturers, series, scales, editions, categories, tags, custom attributes (in-use deletion guard, rename/merge).
- **M2.5 Global Command Palette:** `Cmd/Ctrl + K` via shadcn/ui Command (search cars, navigate, add car, smart collections, favourites, storage locations).

### Phase 3 — Physical Storage Management & Production Readiness

- **M3.1 Hierarchical Storage Backend:** `/api/locations`, `/api/locations/:id`, `/api/locations/:id/images`, `/api/locations/:id/cars`, direct vs recursive descendant counts & capacity, cycle-safe subtree relocation, guarded deletion.
- **M3.2 Storage UI & Relocation:** Tree + card overview, location detail page (direct vs descendant toggle, add car to location), searchable destination picker for single/bulk car & location relocation.
- **M3.3 QR Codes & Scanning:** `/api/locations/:id/qr` & car QR code generation (stable URL only), printable label layouts, mobile browser QR scanner with manual identifier fallback & graceful camera permission handling.
- **M3.4 CI/CD, Backup/Restore & Production Docs:** GitHub Actions workflow, `pg_dump`/`pg_restore` + media backup/restore scripts tested on a clean database, comprehensive self-hosting Debian deployment guide, final full verification across 10,000-row synthetic load check.
