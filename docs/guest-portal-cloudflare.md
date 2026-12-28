# Castline Guest Portal (Cloudflare Workers Static Assets)

A public, **read-only** showcase deployed on **Cloudflare Workers Static Assets** (Free tier includes unlimited static asset requests with zero Worker script execution) that reads from Castline's strictly sanitized, per-IP rate-limited `/api/public/*` endpoints on your homelab.

## Privacy & Security Boundary

- Only **active, owned** cars (`archived_at IS NULL AND ownership_status = 'owned'`) are exposed.
- Purchase prices, purchase dates, sellers, personal notes, conditions, custom attributes, and archived/sold/lent cars are **never** queried or returned.
- In `homelab-v2/Caddyfile`, `castline-public.home.senthil.nz` proxies **only `/api/public/*`** to `castline-api:8090` and returns `404` for every other route (all admin endpoints remain strictly Tailscale + Authelia SSO only).
- Built-in per-IP fixed-window rate limits run in `castline-api` (`120 req/min` for JSON, `300 req/min` for photos by default, using `CF-Connecting-IP`).

## Setup Steps

### 1. Expose ONLY `castline-public.home.senthil.nz` via your `pi-home` Cloudflare Tunnel

In **Cloudflare Zero Trust → Networks → Tunnels → `pi-home` → Public Hostnames**, add:

- **Subdomain:** `garage-api` (yielding `https://garage-api.senthil.nz`)
- **Service Type:** `HTTPS`
- **URL:** `castline-public.home.senthil.nz`
- **Additional application settings → TLS → Origin Server Name:** `castline-public.home.senthil.nz`
- **Additional application settings → HTTP Settings → HTTP Host Header:** `castline-public.home.senthil.nz`

_(Optional: add a Cloudflare WAF Rate Limiting Rule on `garage-api.senthil.nz` for edge protection in addition to Castline's built-in limiter.)_

### 2. Create a Cloudflare API Token & Grab Your Account ID

1. In the **Cloudflare Dashboard**, copy your **Account ID** (right sidebar of your domain overview or **Workers & Pages → Overview**).
2. Go to **My Profile → API Tokens → Create Token**.
3. Use the **Edit Cloudflare Workers** template (ensure it includes **Account → Workers Scripts → Edit** permission for your account).
4. Copy the generated API token.

### 3. Add Credentials & API URL to GitHub Actions

In `s3nthilg0pal/castline` → **Settings → Secrets and variables → Actions**:

- **Secrets:**
  - `CLOUDFLARE_API_TOKEN` = `<your Cloudflare API token>`
  - `CLOUDFLARE_ACCOUNT_ID` = `<your Cloudflare Account ID>`
- **Variables:**
  - `GUEST_PUBLIC_API_URL` = `https://garage-api.senthil.nz` _(no trailing slash)_

Or via `gh` CLI:

```bash
gh secret set CLOUDFLARE_API_TOKEN -R s3nthilg0pal/castline
gh secret set CLOUDFLARE_ACCOUNT_ID -R s3nthilg0pal/castline
gh variable set GUEST_PUBLIC_API_URL -R s3nthilg0pal/castline --body "https://garage-api.senthil.nz"
```

### 4. Deploy!

Trigger the **Deploy Guest Portal (Cloudflare)** workflow once manually (subsequent pushes touching `apps/guest/**` auto-deploy):

```bash
gh workflow run deploy-guest-cloudflare.yml -R s3nthilg0pal/castline
```

_(Alternatively, you can deploy directly from your machine after building `@castline/guest`: `VITE_PUBLIC_API_URL=https://garage-api.senthil.nz vp run --filter @castline/guest build && npx wrangler deploy --cwd apps/guest`.)_

### 5. Bind Custom Domain (`garage.senthil.nz`)

1. In the Cloudflare Dashboard, open **Workers & Pages → `castline-guest`**.
2. Go to **Settings → Domains & Routes → Add → Custom Domain**.
3. Enter `garage.senthil.nz` and click **Add Domain** (Cloudflare automatically configures DNS + TLS).

### 6. Tighten CORS & Configure Castline QR Codes

1. In `/srv/homelab/.env` on `homelab`, restrict CORS to your Guest Portal origin:
   ```env
   CASTLINE_PUBLIC_CORS_ORIGIN=https://garage.senthil.nz
   ```
   Then run `docker compose up -d castline-api`.
2. In your private Castline app (**Settings → Guest Portal & QR Sharing**), paste `https://garage.senthil.nz` and click **Save URL**.
3. Every printable QR label in Castline will now link directly to your public Guest Portal (`/cars/:id` and `/storage/:id`)!
