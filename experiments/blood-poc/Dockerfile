# Castline Phase 0 — Multi-stage Dockerfile for Blood 0.0.25 backend
# Note: Docker is not installed on the local development host; build/verify on a Docker host or CI.

FROM debian:trixie-slim AS builder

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

WORKDIR /src
COPY package.blood package.lock ./
COPY *.blood ./

RUN blood pkg fetch --frozen \
    && blood build -o /out/blood-poc-bin

FROM debian:trixie-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system castline \
    && useradd --system --gid castline --create-home castline \
    && mkdir -p /data/originals /data/thumbnails \
    && chown -R castline:castline /data

COPY --from=builder /out/blood-poc-bin /usr/local/bin/blood-poc-bin

USER castline
ENV HOST=0.0.0.0
ENV PORT=8090
ENV POC_DATA_DIR=/data
EXPOSE 8090

HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8090/api/health || exit 1

ENTRYPOINT ["/usr/local/bin/blood-poc-bin"]
