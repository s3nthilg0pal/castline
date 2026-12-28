# Castline — Homelab Deployment Guide

This directory provides a ready-to-run Docker Compose deployment pattern supporting:

1. **Pre-built GHCR images** (published automatically by GitHub Actions) **or** local Docker builds on your homelab host.
2. **Existing homelab reverse proxies** (Traefik, Nginx Proxy Manager, Caddy, Cloudflare Tunnel, Tailscale Serve) **or** standalone Caddy with auto-HTTPS + Authelia `forward_auth`.
3. **Bundled PostgreSQL 18** **or** an existing homelab PostgreSQL instance.
4. **Private host-local Ollama** (or OpenRouter / OpenAI) for AI photo identification.

---

## Quick Start (Pre-built GHCR Images)

```bash
git clone https://github.com/s3nthilg0pal/castline.git
cd castline
cp deploy/homelab/.env.homelab.example deploy/homelab/.env
# Edit deploy/homelab/.env and set POSTGRES_PASSWORD + AUTH_PROXY_SECRET (openssl rand -hex 32)
./scripts/deploy-homelab.sh
```

> **Note for Dockge / Portainer users:** Point your stack at `deploy/homelab/docker-compose.yml`, supply the variables from `.env.homelab.example`, run the `migrate` profile once (`docker compose --profile migrate run --rm migrate`), then start `db`, `api`, and `web`.

---

## Build Locally on Your Homelab Host

If you prefer building straight from source instead of pulling from `ghcr.io`:

```bash
./scripts/deploy-homelab.sh --build
# Equivalent to:
# docker compose --env-file deploy/homelab/.env -f deploy/homelab/docker-compose.yml -f deploy/homelab/docker-compose.build.yml up -d --build
```

---

## Using an Existing PostgreSQL Instance

1. Set `DATABASE_URL` in `deploy/homelab/.env` (ensure PostgreSQL 18+ and permission to create the `pg_trgm` extension).
2. Run:
   ```bash
   ./scripts/deploy-homelab.sh --external-db
   ```

---

## Reverse Proxy & Auth Integration Recipes

> **Trust boundary:** `Caddyfile.behind-proxy` listens on internal HTTP (`:80`) and injects `X-Proxy-Secret` when forwarding `/api/*` to the Blood API. Your outer reverse proxy **must strip** client-supplied identity headers (`Remote-User`, `X-Auth-User`, `X-Authentik-Username`, `Tailscale-User-Login`, `X-Proxy-Secret`) before forwarding authenticated requests to Castline.

### Option A: Traefik + Authelia (or Authentik)

```yaml
# Example Traefik dynamic config (file provider)
http:
  routers:
    castline:
      rule: 'Host(`castline.home.arpa`)'
      entryPoints: [websecure]
      tls: {}
      middlewares: [authelia@docker] # or authentik@docker
      service: castline
  services:
    castline:
      loadBalancer:
        servers:
          - url: 'http://127.0.0.1:8080'
```

Set `AUTH_USER_HEADER=Remote-User` (Authelia) or `AUTH_USER_HEADER=X-Authentik-Username` (Authentik) in `.env`.

### Option B: Nginx Proxy Manager (NPM)

- Forward scheme: `http`, host: `<debian-host-ip>` (or Docker bridge IP), port: `8080`.
- Enable SSL + Force SSL + Block Common Exploits.
- Add your auth proxy snippet under **Advanced** and strip untrusted `Remote-User` / `X-Proxy-Secret` headers from clients.

### Option C: Tailscale Serve (Zero Public Ports)

```bash
tailscale serve --bg http://127.0.0.1:8080
```

Set `AUTH_USER_HEADER=Tailscale-User-Login` in `deploy/homelab/.env`.

### Option D: Standalone Caddy with Auto-HTTPS + Authelia `forward_auth`

1. In `deploy/homelab/.env`:
   ```env
   CADDYFILE_PATH=../../Caddyfile
   CASTLINE_DOMAIN=castline.example.com
   AUTH_PROXY_URL=authelia:9091
   BIND_ADDRESS=0.0.0.0
   HTTP_PORT=80
   HTTPS_PORT=443
   ```
2. Uncomment the `443:443` port mapping in `deploy/homelab/docker-compose.yml` and attach your Authelia network if needed.

---

## Optional AI Photo Identification (Host Ollama)

`api` already includes `extra_hosts: ["host.docker.internal:host-gateway"]`. To use Ollama running on the Debian host:

```bash
ollama pull qwen2.5vl:7b
```

In `deploy/homelab/.env`:

```env
AI_BASE_URL=http://host.docker.internal:11434/v1
AI_API_KEY=
AI_MODEL=qwen2.5vl:7b
AI_ALLOW_PRIVATE_URLS=true
```

For cloud vision, use OpenRouter (`google/gemini-2.5-flash`) or OpenAI (`gpt-4.1-mini`).

---

## Upgrading

```bash
git pull --ff-only
./scripts/deploy-homelab.sh          # pulls latest GHCR images & runs migrations
# or ./scripts/deploy-homelab.sh --build
```

---

## Automated Daily Backups (Cron)

Back up PostgreSQL and the `media_data` Docker volume daily (adjust volume name if your compose project prefix differs):

```cron
15 3 * * * cd /srv/castline && docker compose --env-file deploy/homelab/.env -f deploy/homelab/docker-compose.yml exec -T db pg_dump -U castline -Fc castline > /srv/backups/castline-db-$(date +\%F).dump && tar -czf /srv/backups/castline-media-$(date +\%F).tar.gz -C /var/lib/docker/volumes/homelab_media_data/_data .
```

See [docs/deployment-and-operations.md](../../docs/deployment-and-operations.md) for full restore verification and 10,000-car benchmark details.
