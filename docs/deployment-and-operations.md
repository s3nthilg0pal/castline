# Deployment & Operations Guide

Castline is designed for straightforward, single-developer self-hosting on a Debian Linux host using **Docker Compose**, **PostgreSQL 18**, **Caddy**, and an external authentication proxy (e.g. Authelia via `forward_auth`).

## 1. Architecture & Trust Boundary

```text
Internet (HTTPS / TLS terminated by Caddy)
    │
    ▼
┌────────────────────────────────────┐
│  Caddy Reverse Proxy               │
│  • Strips client-supplied          │
│    Remote-User / X-Proxy-Secret    │
│  • Authenticates via forward_auth  │
│    (Authelia or compatible proxy)  │
│  • Serves compiled React SPA       │
│  • Proxies /api/* → castline-api   │
└─────────────────┬──────────────────┘
                  │ Private Docker network (castline_internal)
                  ▼
┌────────────────────────────────────┐     ┌──────────────────────────────┐
│  castline-api (Blood 0.0.25)       │────▶│  PostgreSQL 18               │
│  • Verifies X-Proxy-Secret         │     │  (private network only,      │
│  • Reads Remote-User               │     │   never exposed publicly)    │
│  • Persistent /data volume         │     └──────────────────────────────┘
│    (cars/ & locations/ images)     │
└────────────────────────────────────┘
```

### Security Rules Enforced

- **No public backend or database ports:** `castline-api` and PostgreSQL bind exclusively to the private `castline_internal` network.
- **No unaudited Blood TLS/crypto/JWT:** Caddy terminates TLS and performs authentication via `forward_auth`.
- **Identity header stripping:** Caddy strips incoming `Remote-User` and `X-Proxy-Secret` headers from untrusted clients before injecting authenticated headers.
- **Auth applies to media:** `/api/media/cars/*` and `/api/media/locations/*` require the same proxy authentication as all other API routes.
- **Secrets outside Git:** Configure `AUTH_PROXY_SECRET`, `POSTGRES_PASSWORD`, and `DATABASE_URL` in `.env` (copied from `.env.example`).

## 2. Debian Docker Compose Deployment

> **Homelab quick start:** See [deploy/homelab/README.md](../deploy/homelab/README.md) for the turnkey homelab deployment bundle using pre-built GHCR images (or local builds), reverse-proxy recipes (Traefik, Nginx Proxy Manager, Tailscale Serve, standalone Caddy), host Ollama, and `scripts/deploy-homelab.sh`.

1. Clone the repository and copy environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with strong values for POSTGRES_PASSWORD and AUTH_PROXY_SECRET
   ```
2. Build and start the database first, then run migrations explicitly:
   ```bash
   docker compose up -d postgres
   # Wait for postgres healthy status, then execute migrations explicitly:
   ./scripts/db-migrate.sh
   ```
3. Start the application and Caddy reverse proxy:
   ```bash
   docker compose up -d --build
   ```
4. Verify health:
   ```bash
   curl -sf https://your-domain.example/api/health
   ```

### Using an Existing PostgreSQL Instance

Instead of running the bundled `postgres` service, omit it from your override/compose start command and point `DATABASE_URL` in `.env` to your existing PostgreSQL 18+ instance (ensure the `pg_trgm` extension can be enabled during migrations).

### Container Hardening

- Multi-stage `Dockerfile` produces a minimal runtime image containing the statically linked Blood binary (`~4 MB`, `libc.so.6` only).
- Both the `api` and `web` services run as non-root users.
- Persistent volumes store PostgreSQL data and `/data/{cars,locations}/{originals,thumbnails}`.

## 3. Database Migrations

Migrations are version-controlled SQL files under `database/migrations/` and are executed explicitly (never implicitly on container startup):

```bash
DATABASE_URL="postgres://castline:PASSWORD@127.0.0.1:5432/castline?sslmode=disable" ./scripts/db-migrate.sh
```

The script tracks applied migrations in `schema_migrations` and is safe to re-run idempotently.

## 4. Backup & Restoration

Castline stores all user data in two places: PostgreSQL and the persistent media directory (`DATA_DIR`).

### Create a Backup

```bash
DATABASE_URL="postgres://castline:PASSWORD@127.0.0.1:5432/castline?sslmode=disable" \
DATA_DIR="/srv/castline/data" \
./scripts/backup.sh /srv/backups/castline-$(date -u +%Y%m%d)
```

Outputs:

- `database.dump` (`pg_dump --format=custom --no-owner --no-privileges`)
- `media.tar.gz` (`cars/` and `locations/` originals & thumbnails)
- `manifest.json` (timestamp and SHA-256 digests)
- `SHA256SUMS` (checksum verification file)

### Restore a Backup

```bash
./scripts/restore.sh \
  /srv/backups/castline-20261228 \
  "postgres://castline:PASSWORD@127.0.0.1:5432/castline?sslmode=disable" \
  /srv/castline/data
```

The restore script verifies `SHA256SUMS` before calling `pg_restore --clean --if-exists --no-owner --no-privileges` and extracting `media.tar.gz`.

### Verified Round-Trip Test (2026-12-28)

Tested end-to-end against PostgreSQL 18.7 with a seeded database and a real uploaded PNG image:

- `database.dump` (63 KB) + `media.tar.gz` + `SHA256SUMS` created cleanly.
- Restored into a fresh `castline_restore_verify` database and clean media directory.
- Verified exact row counts (`cars=15`, `locations=11`, `images=1`) and matching image SHA-256 checksums (`sha256_match=OK`).

## 5. Observability

- Structured JSON request logs written to `stderr` containing `event`, `request_id`, `method`, `route_id`, `status`, and `duration_ms`.
- Every HTTP response includes an `X-Request-Id` header echoed from the proxy or generated per request.
- Secrets, credentials, and authentication tokens are never logged.
- `GET /api/health` checks live PostgreSQL connectivity and returns `200` (or `503` if degraded).
- Graceful `SIGTERM` shutdown drains active requests cleanly (exit code `0`).

## 6. 10,000-Car Performance Benchmark

Measured on 2026-12-28 against the compiled Blood `0.0.25` `castline-api` binary and local PostgreSQL 18.7 with **10,015 rows** in `cars` (`scripts/bench-10k.sh`, average of 5 warm HTTP requests per query):

| Query                                                 |     Average |     Min |     Max |
| :---------------------------------------------------- | ----------: | ------: | ------: |
| Default list (`limit=36`)                             | **14.7 ms** | 10.1 ms | 27.0 ms |
| Full-text / partial search `q=Skyline` (`limit=36`)   | **33.4 ms** | 29.0 ms | 43.9 ms |
| Filter `scale_id` + sort `release_year_desc`          | **14.3 ms** | 12.5 ms | 18.7 ms |
| Deep pagination (`offset=5000, limit=36`)             | **21.5 ms** | 17.6 ms | 27.3 ms |
| Location subtree (`Home`, `include_descendants=true`) | **14.4 ms** | 11.2 ms | 19.7 ms |
| Storage overview stats (`/api/locations/stats`)       |  **3.5 ms** |  2.2 ms |  7.7 ms |

All tested queries comfortably complete in **under 35 ms** at 10,000+ entries with zero external search engine or cache layer.

## 7. Optional AI Vision Car Identification

Castline includes an optional photo-to-details workflow backed by any **OpenAI-compatible `/chat/completions` Vision API** (OpenAI, OpenRouter, or local Ollama/vLLM). It runs natively in the Blood backend using `http.Client` and leaves the feature cleanly disabled when `AI_BASE_URL` is empty.

| Variable                | Default                             | Purpose                                                                                                                     |
| :---------------------- | :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| `AI_BASE_URL`           | `""` (disabled)                     | Base URL ending in `/v1` (e.g. `https://api.openai.com/v1`, `https://openrouter.ai/api/v1`, or `http://127.0.0.1:11434/v1`) |
| `AI_API_KEY`            | `""`                                | Bearer token (optional for local Ollama/vLLM; never logged)                                                                 |
| `AI_MODEL`              | `gpt-4.1-mini`                      | Vision-capable model name (e.g. `gpt-4.1-mini`, `qwen2.5vl`)                                                                |
| `AI_TIMEOUT_MS`         | `45000`                             | Request timeout in milliseconds (`5000..180000`)                                                                            |
| `AI_ALLOW_PRIVATE_URLS` | `false` (auto `true` for `http://`) | Allow private/loopback endpoints such as local Ollama or LAN vLLM                                                           |

Example for local **Ollama**:

```bash
AI_BASE_URL=http://127.0.0.1:11434/v1
AI_MODEL=qwen2.5vl
```

Example for **OpenAI**:

```bash
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=sk-...
AI_MODEL=gpt-4.1-mini
```

## 8. CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs on every push to `main` and every pull request with pinned toolchains (`Blood 0.0.25`, `Node 26.15.0`, `pnpm 10.34.10`, `Vite+ 1.12.0`, `PostgreSQL 18`):

- **frontend:** `vp check`, `vp run -r typecheck`, `vp test`, `vp run --filter @castline/web build`, zero-Lucide check.
- **backend:** `blood check`, `blood lint`, `blood test`, `blood build`, `apps/api/integration-test.sh` (20/20).
- **e2e:** Full Playwright desktop & mobile test suite against compiled `castline-api` + PostgreSQL 18.
- **docker:** Multi-stage Docker build verification for `api` and `web` targets.
