# Castline

A personal, self-hosted, photography-first diecast car collection manager built with **Blood**, **PostgreSQL**, **React**, **Vite+**, **Tailwind CSS**, **shadcn/ui**, **Phosphor Icons**, and the **TanStack** ecosystem.

Designed to comfortably catalogue, search, browse, and organise **10,000+ diecast model cars**.

## Status

- **Phase 0 (Blood Technical Feasibility & Foundation):** Complete (`blood check`, `blood lint`, `blood test` 10/10, native build, live PG `smoke-test.sh` 9/9 passed).
- **Phase 1 (Core Digital Garage):** Complete (Blood `0.0.25` API + OpenAPI 3.1 + typed client + React/Vite+/Tailwind v4/shadcn/Phosphor/TanStack frontend + Docker/Caddy configs + Vitest + live Playwright E2E desktop & mobile passed).
- **Phase 2 (Collection Organisation):** Complete (4 views: Gallery w/ virtualisation, List, TanStack Table v8 w/ server sorting & persistent column prefs, Grouped; bulk transactional operations; custom attributes & related variants; Smart Collections; Reference Data Management w/ merge duplicates; global `Cmd/Ctrl+K` Command Palette; Vitest + Blood integration + live Playwright E2E passed).
- **Phase 3 (Physical Storage Management & Deployment):** Complete (hierarchical locations CRUD, recursive subtree counts, cycle prevention, location photos, capacity tracking, individual & bulk relocation, printable QR labels, QR scanner w/ manual short-code lookup, backup/restore scripts verified live, 10,000-car benchmark verified `<35 ms`, GitHub Actions CI workflow, deployment & operations docs).
- **AI Photo Identification (Optional):** Complete — OpenAI-compatible Vision API (OpenAI, OpenRouter, or local Ollama/vLLM) integrated natively in Blood (`GET /api/ai/status`, `POST /api/cars/identify`), with prefill & review UX in Quick Add and Full Form plus one-click creation for unmatched reference data.

## Documentation

- [AGENTS.md](./AGENTS.md) — Pinned toolchain versions, coding conventions, restrictions, and out-of-scope rules.
- [docs/phase-0-feasibility.md](./docs/phase-0-feasibility.md) — Verified Blood `0.0.25` 20-capability feasibility report, limitations, and workarounds.
- [docs/architecture.md](./docs/architecture.md) — Architecture overview, technical risks, and phased implementation milestones.
- [docs/deployment-and-operations.md](./docs/deployment-and-operations.md) — Debian Docker Compose deployment, auth trust boundary, tested backup/restore, CI/CD, and 10k-car benchmark results.
- [deploy/homelab/README.md](./deploy/homelab/README.md) — Homelab deployment bundle (GHCR pre-built images or local builds, Traefik / NPM / Tailscale / standalone Caddy, external Postgres, host Ollama, daily backups).

## Local Development Prerequisites

- [mise](https://mise.jdx.dev/) (manages `node 26.15.0`, `pnpm 10.34.10`, `postgres 18.7`, `clang 22.1.8`)
- [Blood `0.0.25`](https://blood-lang.org/) (`~/.blood/bin/blood`)
- [Vite+ `1.12.0`](https://viteplus.dev/) (`~/.local/share/vite-plus/bin/vp`)

Activate tools in your shell:

```bash
export PATH="$HOME/.blood/bin:$HOME/.local/share/vite-plus/bin:$PATH"
eval "$(mise env -s bash)"
```

## Quick Start (Phase 0)

```bash
# Start local user-space PostgreSQL 18.7 on 127.0.0.1:54329
./scripts/db-start.sh

# Reset and seed development database
./scripts/db-reset.sh dev

# Verify Blood Phase 0 PoC
cd experiments/blood-poc
blood check
blood lint
blood test
blood build -o blood-poc-bin
./smoke-test.sh
```
