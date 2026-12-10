# Stage 1: Build Frontend & Backend
# Node.js 20 reached end-of-life in April 2026; Node.js 22 LTS is the supported baseline.
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder

WORKDIR /app

# Copy root and package descriptors
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

# Install dependencies from lockfiles
RUN npm ci --prefix backend --no-audit --no-fund && npm ci --prefix frontend --no-audit --no-fund

# Copy source files
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Build frontend and backend
RUN npm run build

# Stage 2: Runtime image
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Apply Alpine security updates, then install git, ffmpeg, typescript, and vite for media
# transcoding and in-container self-updating. Global tools are pinned to the same majors as the
# project's devDependencies (unpinned `typescript` now resolves to the Go-based TS 7 binary), and
# the bundled npm CLI is upgraded so its own vulnerable dependencies are not shipped.
# NOTE: most remaining image size/CVE surface (.git, devDependencies, build toolchain) exists to
# support the in-app self-updater; see the PR description for the follow-up discussion.
RUN apk upgrade --no-cache \
 && apk add --no-cache git ffmpeg \
 && npm install -g npm@11 typescript@5 vite@7 \
 && npm cache clean --force

COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

# Copy full source trees into container so in-container git pull & tsc / vite build work 100%
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Copy git repository metadata for self-updater
COPY .git ./.git

# Install setup dependencies including devDependencies so npm run build can compile TypeScript & Vite assets
RUN NODE_ENV=development npm ci --prefix backend --include=dev --no-audit --no-fund \
 && NODE_ENV=development npm ci --prefix frontend --include=dev --no-audit --no-fund

# Copy compiled dist files
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/frontend/dist ./frontend/dist

# Create persistent storage directories and drop privileges to non-root node user
RUN mkdir -p /app/backend/data /app/backend/uploads && chown -R node:node /app

USER node

# Trust mounted repository directory for non-root in-container git self-updates
RUN git config --global --add safe.directory /app

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

EXPOSE 4000

CMD ["node", "backend/dist/server.js"]
