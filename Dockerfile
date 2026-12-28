# Castline — Multi-stage Dockerfile for Blood API and React SPA (served via Caddy)
# Build API: docker build --target api -t castline-api:latest .
# Build Web: docker build --target web -t castline-web:latest .

# ---------------------------------------------------------------------------
# Stage 1: Blood 0.0.25 Backend Builder
# ---------------------------------------------------------------------------
FROM debian:trixie-slim AS api-builder

ARG BLOOD_VERSION=0.0.25

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    clang \
    git \
    tar \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL "https://raw.githubusercontent.com/anomalyco/blood/v${BLOOD_VERSION}/tools/install/install.sh" -o /tmp/blood-install.sh \
    && sh /tmp/blood-install.sh --version "${BLOOD_VERSION}" \
    && rm -f /tmp/blood-install.sh

ENV PATH="/root/.blood/bin:${PATH}"

WORKDIR /src/apps/api
COPY apps/api/package.blood apps/api/package.lock ./
COPY apps/api/src ./src

RUN blood pkg fetch \
    && blood build -o /out/castline-api

# ---------------------------------------------------------------------------
# Stage 2: React + Vite+ Frontend Builder
# ---------------------------------------------------------------------------
FROM node:26-slim AS web-builder

RUN npm install -g pnpm@10.34.10

WORKDIR /src
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json vite.config.ts ./
COPY contracts ./contracts
COPY packages/api-client ./packages/api-client
COPY apps/guest/package.json ./apps/guest/package.json
COPY apps/web ./apps/web

RUN pnpm install --frozen-lockfile \
    && pnpm --filter @castline/web build \
    && mkdir -p /out/web \
    && cp -r apps/web/dist/* /out/web/

# ---------------------------------------------------------------------------
# Target: api (non-root minimal Debian runtime; libc only)
# ---------------------------------------------------------------------------
FROM debian:trixie-slim AS api

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system castline \
    && useradd --system --gid castline --create-home castline \
    && mkdir -p /data/cars/originals /data/cars/thumbnails /data/locations/originals /data/locations/thumbnails \
    && chown -R castline:castline /data

COPY --from=api-builder /out/castline-api /usr/local/bin/castline-api

USER castline
ENV API_HOST=0.0.0.0
ENV API_PORT=8090
ENV DATA_DIR=/data
ENV AUTH_REQUIRED=true
EXPOSE 8090

HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8090/api/health || exit 1

ENTRYPOINT ["/usr/local/bin/castline-api"]

# ---------------------------------------------------------------------------
# Target: web (Caddy serving compiled SPA + reverse proxying /api/*)
# ---------------------------------------------------------------------------
FROM caddy:2-alpine AS web

COPY Caddyfile.spa /etc/caddy/Caddyfile
COPY --from=web-builder /out/web /srv/web
