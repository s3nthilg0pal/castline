# Castline — Agent & Developer Conventions

**Castline** is a personal, self-hosted diecast car collection manager built as a photography-first digital garage designed to comfortably handle **10,000+ collection entries**.

## Pinned Toolchain Versions

| Tool           | Version                              | Management                                                           |
| -------------- | ------------------------------------ | -------------------------------------------------------------------- |
| Blood compiler | `0.0.25` (store vintage `#e480e909`) | `~/.blood/bin/blood`, pinned via `toolchain: "0.0.25"`               |
| Node.js        | `26.15.0`                            | `mise.toml`                                                          |
| pnpm           | `10.34.10`                           | `mise.toml` (and `packageManager` once root `package.json` is added) |
| Vite+ (`vp`)   | `1.12.0`                             | Global CLI (`~/.local/share/vite-plus/bin/vp`)                       |
| PostgreSQL     | `18.7`                               | `mise.toml` (local user-space cluster via `scripts/db-start.sh`)     |
| Clang          | `22.1.8` (`conda:clang`)             | `mise.toml` (required by Blood 0.0.25 native builds)                 |

Before running commands, activate tools:

```bash
export PATH="$HOME/.blood/bin:$HOME/.local/share/vite-plus/bin:$PATH"
eval "$(mise env -s bash)"
```

## Architecture & Repository Layout

- `apps/api/` — Blood REST backend (feature-based modules: `collection`, `manufacturers`, `series`, `editions`, `media`, `tags`, `locations`, `search`, `infrastructure`).
- `apps/web/` — React + TypeScript (strict) + Vite+ + Tailwind CSS v4 + shadcn/ui + `@phosphor-icons/react` + TanStack ecosystem (Router, Query, Form, Table, Virtual, Devtools).
- `packages/api-client/` — Typed API client & types derived from `contracts/openapi.yaml`.
- `database/migrations/` — Version-controlled PostgreSQL SQL migrations.
- `database/seeds/` — Development seed data SQL.
- `contracts/openapi.yaml` — OpenAPI contract shared between backend and frontend.
- `experiments/blood-poc/` — Phase 0 executable Blood feasibility proof of concept.
- `tests/e2e/` — Playwright end-to-end tests.
- `scripts/` — Local database, backup, and utility scripts.
- `docs/` — Feasibility report, architecture plan, deployment and backup docs.

## Blood Conventions (`0.0.25`)

- Always verify actual signatures with `blood map --sig`, `blood show --docs`, or the installed skill at `~/.blood/toolchains/v0.0.25/share/skill/SKILL.md`. Never invent syntax or APIs.
- Syntax basics: `pub` / `priv`; `let x: u64 = 0` (no `let mut`); `s.len()` / `v.len()` methods; `.Some(x)` / `.None` / `.Ok(x)` / `.Err(e)`; `f(mut x)` / `f(move x)`; `fn f(x: T) -> U needs { S } fails { E }`; `//` and `///` comments only (no `/* */`); one statement per line; no trailing `;`.
- **No runtime traps in HTTP handlers:** runtime traps exit the server process with code `101` (skipping `defer` and graceful drain). Always use `v.get_view(i)` / `v.get(i)?`, checked arithmetic, and explicit error handling instead of unchecked indexing or wrapping surprises.
- **Database:** Use `sql` + `sql.pg` directly with parameterised SQL (`sql"..."` or `$1`, `$2` bound values). Never interpolate untrusted input into SQL text. Never use `sql.frag` / `sql.unsafe_raw` with user input. Use `@derive(sql.Row)` for row decoding.
- **JSON:** Use `std.json` (`@derive(std.Json)`).
- **Security:** Blood's crypto and TLS (`std.crypto`, `pkg/tls`, `pkg/jwt`, etc.) are **early pre-alpha and unaudited**. Do NOT implement custom auth, password hashing, TLS, or JWT verification in Blood. Place the Blood API behind Caddy (TLS termination + external authentication proxy such as Authelia). Use `sslmode=disable` for PostgreSQL only on loopback or private container networks.
- **Untrusted keys:** Do not store untrusted user keys in unseeded `Map`/`Set`/`OrderedMap`; use `std.SecureMap` where applicable.
- **Testing:** Run `blood test` in the inner loop; finish gate is `blood check` + `blood lint` + `blood build`.

## Frontend & Toolchain Conventions

- **Vite+ (`vp`)** is the unified frontend toolchain: `vp dev`, `vp build`, `vp check` (oxfmt + oxlint + ts), `vp test` (Vitest), `vp run`.
- **Icons:** `@phosphor-icons/react` exclusively (`Regular` controls, `Duotone` empty states/summaries, `Fill` favourites/active). Replace any default Lucide icons from generated shadcn/ui components.
- **UI:** shadcn/ui + Tailwind CSS v4. Photography-first neutral zinc/stone palette, light/dark modes, generous spacing, minimal borders.
- **State:** Server state in TanStack Query; URL state in TanStack Router; forms in TanStack Form (+ Zod); inventory table in TanStack Table; large lists/galleries in TanStack Virtual; local UI state in React hooks / localStorage; persisted app preferences in backend `settings`.
- **Validation:** Backend validation is authoritative. Default currency is `NZD`.

## Explicitly Forbidden

Do NOT introduce:

- TypeScript/JavaScript backend business logic, Hono, Fastify, Express, NestJS, .NET
- MongoDB, Prisma, Drizzle ORM, Redis, message brokers, microservices, Kubernetes
- Redux, Axios, React Hook Form, Material UI, Bootstrap
- Lucide Icons, Heroicons, Font Awesome
- ESLint, Prettier, Turborepo, Nx

## Explicitly Out of Scope

Do NOT implement: wishlist, preorders, order tracking, valuation, market prices, financial/spending analytics dashboards, valuation history, AI car identification, OCR, AI metadata, external catalogue/marketplace integrations, price alerts, release notifications, social features, public sharing, multi-user admin/roles/RBAC, native mobile apps, Cloudflare Workers deployment, or complex import/export interfaces.

## Common Commands

```bash
# Local PostgreSQL (user-space, port 54329)
./scripts/db-start.sh
./scripts/db-reset.sh dev    # or: test
./scripts/db-stop.sh

# Blood PoC (Phase 0)
cd experiments/blood-poc
blood check
blood lint
blood test
blood build -o blood-poc-bin
./smoke-test.sh
```
