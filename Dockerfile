# Stage 1: Build Frontend & Backend
FROM --platform=$BUILDPLATFORM node:20-alpine AS builder

WORKDIR /app

# Copy root and package descriptors
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

# Install dependencies from lockfiles
RUN cd backend && npm ci --no-audit --no-fund && cd ../frontend && npm ci --no-audit --no-fund

# Copy source files
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Build frontend and backend
RUN npm run build

# Stage 2: Runtime image
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Install git, ffmpeg, typescript, and vite for media transcoding and in-container self-updating
RUN apk add --no-cache git ffmpeg && npm install -g typescript vite

COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

# Copy full source trees into container so in-container git pull & tsc / vite build work 100%
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Copy git repository metadata for self-updater
COPY .git ./.git

# Install setup dependencies including devDependencies so npm run build can compile TypeScript & Vite assets
RUN cd backend && NODE_ENV=development npm ci --include=dev --no-audit --no-fund && cd ../frontend && NODE_ENV=development npm ci --include=dev --no-audit --no-fund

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
