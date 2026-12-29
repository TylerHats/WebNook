# syntax=docker/dockerfile:1
#
# WebNook multi-stage image (linux/amd64 + linux/arm64).
#
#   builder    compiles the frontend (Vite) and backend (tsc) on the native build platform.
#   prod-deps  installs ONLY the backend's production dependencies for the target platform
#              (sqlite3 native bindings, etc.).
#   runner     the final image: Node.js 26 LTS + ffmpeg, compiled output, production
#              node_modules, and minimal package metadata (no npm/tar/build toolchain).
#
# Build-time tooling (TypeScript, Vite/esbuild, npm CLI, devDependencies, and .git)
# is intentionally stripped from the runtime image to minimize the attack surface and CVEs.
# Docker deployments update by pulling the newly released image tag.
#
# The base image is pinned by digest (multi-arch index for node:26-alpine); Dependabot's
# docker ecosystem keeps the digest current.

# Stage 1: Build frontend & backend (native build platform; output is platform-independent)
FROM --platform=$BUILDPLATFORM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder

WORKDIR /app

COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

RUN npm ci --prefix backend --no-audit --no-fund && npm ci --prefix frontend --no-audit --no-fund

COPY backend/ ./backend/
COPY frontend/ ./frontend/

RUN npm run build

# Stage 2: Backend production dependencies for the target platform
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS prod-deps

WORKDIR /app
LABEL org.opencontainers.image.licenses="AGPL-3.0-or-later"
ENV NODE_ENV=production

COPY backend/package*.json ./backend/
RUN npm ci --prefix backend --omit=dev --no-audit --no-fund \
 && npm cache clean --force

# Stage 3: Runtime image
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runner

WORKDIR /app
LABEL org.opencontainers.image.licenses="AGPL-3.0-or-later"
ENV NODE_ENV=production
ENV PORT=4000
ENV WEBNOOK_IN_DOCKER=1

# Apply Alpine security updates and install ffmpeg for media transcoding.
# Remove npm/npx/corepack (and their bundled tar/glob/etc. packages) because the runtime
# container does not execute npm and Docker deployments update via image pulls.
RUN apk upgrade --no-cache \
 && apk add --no-cache ffmpeg \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
           /usr/local/lib/node_modules/corepack /usr/local/bin/corepack \
           /root/.npm /tmp/*

# Minimal package metadata + production-only backend modules + compiled artifacts
COPY --chown=node:node package*.json ./
COPY --chown=node:node backend/package*.json ./backend/
COPY --from=prod-deps --chown=node:node /app/backend/node_modules ./backend/node_modules
COPY --from=builder --chown=node:node /app/backend/dist ./backend/dist
COPY --from=builder --chown=node:node /app/frontend/dist ./frontend/dist

# Persistent storage directories; the app tree is owned by the non-root node user
RUN mkdir -p /app/backend/data /app/backend/uploads \
 && chown node:node /app /app/backend /app/frontend /app/backend/data /app/backend/uploads

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

EXPOSE 4000

CMD ["node", "backend/dist/server.js"]
