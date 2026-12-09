# Installation & Upgrading Guide

## Docker Compose (Recommended)

WebNook is published on Docker Hub as [`tylerhats/webnook`](https://hub.docker.com/r/tylerhats/webnook).

```yaml
services:
  webnook:
    image: tylerhats/webnook:latest
    container_name: webnook-app
    restart: unless-stopped
    ports:
      - "4000:4000"
    environment:
      - PORT=4000
      - NODE_ENV=production
      # Optional: Auto-generates & persists in /app/backend/data/.jwt_secret if omitted
      # - JWT_SECRET=replace_with_strong_64_char_random_secret
      # Uncomment and set to your public domain/origin when deploying behind HTTPS/reverse proxy (required for Passkeys & strict CORS):
      # - ORIGIN=http://localhost:4000
      # - RP_ID=localhost
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s
    volumes:
      - webnook-data:/app/backend/data
      - webnook-uploads:/app/backend/uploads

volumes:
  webnook-data:
  webnook-uploads:
```

Start the stack:

```bash
docker compose up -d
```

Visit `http://localhost:4000` to run the Out-Of-The-Box Experience (OOBE) Setup Wizard and configure your instance name, first administrator account, and public site URL.

---

## Safe Upgrading (v3.4.x → v3.5.0+)

All persistent user data (`webnook.db`, `.jwt_secret`, custom branding logos, backups, avatars, banners, stickers, audio tracks, and group icons) resides in `/app/backend/data` and `/app/backend/uploads`.

1. *(Recommended)* Create a downloadable backup first via **Admin → Config → Create Immediate Backup**.
2. *(Upgrading from v3.4.0 or earlier root containers)* WebNook v3.5.0+ runs inside Docker as the unprivileged `node` user (`uid 1000` / `gid 1000`). Ensure existing volume files are writable before booting:
   ```bash
   docker compose run --rm --user root webnook chown -R 1000:1000 /app/backend/data /app/backend/uploads
   ```
3. Pull the latest multi-arch container image (`linux/amd64` or `linux/arm64`) and recreate the container:
   ```bash
   docker compose pull
   docker compose up -d
   ```
4. **Automatic Migrations:** WebNook runs SQLite migrations (`schema_migrations` up to v17) automatically on boot, indexing uploads into the `uploads` registry and preserving all users, Nooks, messages, friends, guestbook entries, and stickers. Existing accounts upgrading from pre-v3.4.0 remain gated once on the **Terms & Conditions & Privacy Policy** prompt before using site features.

---

## Reverse Proxy Upload Limits (Nginx / Cloudflare)

Because Nook **Media Gallery Cards** and the **Personal Media Library** support uploading video and audio files up to **50 MB**, ensure any reverse proxy in front of WebNook allows at least `64M` request bodies and a `120s` read timeout for server-side FFmpeg transcoding:

```nginx
server {
    listen 443 ssl http2;
    server_name nook.example.com;

    # Allow 50 MB audio/video uploads + multipart overhead
    client_max_body_size 64m;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Prevent buffering/timeouts on SSE (/api/events) and video transcoding
        proxy_buffering off;
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }
}
```

> [!NOTE]
> If proxying through **Cloudflare** (Free/Pro plans enforce a **100 MB** maximum HTTP request size), WebNook's 50 MB upload cap fits comfortably within the limit, though long-running uploads/transcoding over slow connections may still benefit from direct DNS or adjusting upstream timeouts.

---

## Bare-Metal / Linux Local Install

Requirements:
- **Node.js 18+** and **npm**
- **ffmpeg** recommended on `PATH` for quality-82 WebP image optimization, H.264/AAC MP4 video transcoding + WebP poster generation, and 44.1 kHz MP3 audio transcoding (if omitted, validated uploads fall back cleanly when `ffmpeg` is absent).

```bash
git clone https://github.com/TylerHats/WebNook.git
cd WebNook
./install.sh
npm start
```

---

## Environment Variables Reference

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `4000` | HTTP/HTTPS listener port |
| `NODE_ENV` | `production` | Express runtime mode |
| `DATA_DIR` | `/app/backend/data` (in container) | Path storing `webnook.db`, `.jwt_secret`, `branding/`, and `backups/` |
| `JWT_SECRET` | Auto-generated in `DATA_DIR/.jwt_secret` | HMAC signing secret for auth JWTs |
| `ORIGIN` | *(Optional)* | Explicit allowed external origin for CORS |
| `RP_ID` | *(Optional)* | WebAuthn Passkey Relying Party ID (domain name without port) |
| `FFMPEG_PATH` | `/usr/bin/ffmpeg` or `ffmpeg` | Custom path to `ffmpeg` binary |
| `SSL_CERT` / `SSL_KEY` | *(Optional)* | TLS certificate & private key paths for direct HTTPS mode |

