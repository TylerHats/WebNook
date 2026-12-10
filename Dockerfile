# syntax=docker/dockerfile:1
#
# WebNook multi-stage image (linux/amd64 + linux/arm64).
#
#   builder    compiles the frontend (Vite) and backend (tsc) on the native build platform.
#   prod-deps  installs ONLY the backend's production dependencies for the target platform
#              (sqlite3 native bindings, etc.).
#   runner     the final image: Node.js 22 LTS + git + ffmpeg, compiled output, production
#              node_modules, source trees and .git (for the in-app self-updater).
#
# Build-time tooling (TypeScript, Vite/esbuild, frontend node_modules, backend devDependencies)
# is intentionally NOT shipped in the runtime image. The in-app self-updater still works: it
# runs `npm run setup` (which installs dev dependencies) before `npm run build`, exactly like a
# bare-metal install.
#
# The base image is pinned by digest (multi-arch index for node:22-alpine); Dependabot's
# docker ecosystem keeps the digest current.

# Stage 1: Build frontend & backend (native build platform; output is platform-independent)
FROM --platform=$BUILDPLATFORM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS builder

WORKDIR /app

COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

RUN npm ci --prefix backend --no-audit --no-fund && npm ci --prefix frontend --no-audit --no-fund

COPY backend/ ./backend/
COPY frontend/ ./frontend/

RUN npm run build

# Stage 2: Backend production dependencies for the target platform
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS prod-deps

WORKDIR /app
ENV NODE_ENV=production

COPY backend/package*.json ./backend/
RUN npm ci --prefix backend --omit=dev --no-audit --no-fund \
 && npm cache clean --force

# Stage 3: Runtime image
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Apply Alpine security updates; git + ffmpeg are needed for the self-updater and media
# transcoding. The npm CLI bundled with the base image is upgraded (pinned) because the
# self-updater runs npm inside the container and the bundled release ships vulnerable
# dependencies.
RUN apk upgrade --no-cache \
 && apk add --no-cache git ffmpeg \
 && npm install -g npm@11.21.3 --no-audit --no-fund \
 && npm cache clean --force \
 && rm -rf /root/.npm /tmp/*

# Source trees + git metadata so in-container `git reset` / `npm run build` self-updates work.
# (.dockerignore keeps node_modules/, dist/, local data and secrets out of the build context.)
COPY --chown=node:node package*.json ./
COPY --chown=node:node backend/ ./backend/
COPY --chown=node:node frontend/ ./frontend/
COPY --chown=node:node .git ./.git

# Production-only backend dependencies and compiled output
COPY --from=prod-deps --chown=node:node /app/backend/node_modules ./backend/node_modules
COPY --from=builder --chown=node:node /app/backend/dist ./backend/dist
COPY --from=builder --chown=node:node /app/frontend/dist ./frontend/dist

# Persistent storage directories; the app tree is owned by the non-root node user
RUN mkdir -p /app/backend/data /app/backend/uploads \
 && chown node:node /app /app/backend /app/frontend /app/backend/data /app/backend/uploads

USER node

# Trust mounted repository directory for non-root in-container git self-updates
RUN git config --global --add safe.directory /app

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

EXPOSE 4000

CMD ["node", "backend/dist/server.js"]
