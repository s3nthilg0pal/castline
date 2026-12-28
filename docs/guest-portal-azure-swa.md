# Castline Guest Portal (Azure Static Web Apps)

A public, **read-only** showcase deployed on **Azure Static Web Apps** (Free tier works well) that reads from Castline's strictly sanitized, per-IP rate-limited `/api/public/*` endpoints on your homelab.

## Privacy & Security Boundary

- Only **active, owned** cars (`archived_at IS NULL AND ownership_status = 'owned'`) are exposed.
- Purchase prices, purchase dates, sellers, personal notes, conditions, custom attributes, and archived/sold/lent cars are **never** queried or returned.
- In `homelab-v2/Caddyfile`, `castline-public.home.senthil.nz` proxies **only `/api/public/*`** to `castline-api:8090` and returns `404` for every other route (all admin endpoints remain strictly Tailscale + Authelia SSO only).
- Built-in per-IP fixed-window rate limits run in `castline-api` (`120 req/min` for JSON, `300 req/min` for photos by default, using `CF-Connecting-IP`).

## Setup Steps

### 1. Expose ONLY `castline-public.home.senthil.nz` via your `pi-home` Cloudflare Tunnel

In **Cloudflare Zero Trust → Networks → Tunnels → `pi-home` → Public Hostnames**, add:

- **Subdomain:** e.g. `garage-api` (yielding `https://garage-api.senthil.nz`)
- **Service Type:** `HTTPS`
- **URL:** `castline-public.home.senthil.nz`
- **Additional application settings → TLS → Origin Server Name:** `castline-public.home.senthil.nz`
- **Additional application settings → HTTP Settings → HTTP Host Header:** `castline-public.home.senthil.nz`

_(Optional: add a Cloudflare WAF Rate Limiting Rule on `garage-api.senthil.nz` for edge protection in addition to Castline's built-in limiter.)_

### 2. Create the Azure Static Web App

1. In the Azure Portal, create a **Static Web App** (Free plan, deployment source: **Other** / GitHub).
2. Copy the **Deployment Token** and save it as a GitHub Actions secret on `s3nthilg0pal/castline`:
   - `AZURE_STATIC_WEB_APPS_API_TOKEN` = `<deployment token>`
3. Add a GitHub Actions **Variable** on `s3nthilg0pal/castline`:
   - `GUEST_PUBLIC_API_URL` = `https://garage-api.senthil.nz` _(no trailing slash)_
4. Run the **Deploy Guest Portal (Azure Static Web Apps)** GitHub Action (or push to `apps/guest/`).
5. Note your SWA URL (e.g. `https://<app>.azurestaticapps.net` or a custom domain like `https://garage.senthil.nz`).

### 3. Tighten CORS (Recommended) & Configure QR Codes

1. In `/srv/homelab/.env` on `homelab`, restrict CORS to your Azure SWA origin:
   ```env
   CASTLINE_PUBLIC_CORS_ORIGIN=https://<app>.azurestaticapps.net
   ```
   Then run `docker compose up -d castline-api`.
2. In your private Castline app (**Settings → Guest Portal & QR Sharing**), paste your Azure SWA URL (`https://<app>.azurestaticapps.net`) and click **Save URL**.
3. Every printable QR label in Castline will now link directly to your public Guest Portal (`/cars/:id` and `/storage/:id`)!
