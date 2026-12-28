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
      # ---------------------------------------------------------------------------------
      # IMPORTANT: Public URL of this instance (the address people type in their browser).
      # Used for password-reset & email-verification links, CORS, and Passkeys.
      # WebNook never builds email links from the request Host header, so if neither ORIGIN
      # nor Admin -> Config -> "Public Site URL" is set, reset/verification emails are NOT sent.
      # (The setup wizard fills "Public Site URL" automatically on new installs.)
      # - ORIGIN=https://nook.example.com
      # ---------------------------------------------------------------------------------
      # Set ONLY when WebNook runs behind a reverse proxy (Nginx, Caddy, Traefik, Cloudflare
      # Tunnel...): the number of proxy hops, or the proxy's IP/CIDR (e.g. 172.16.0.0/12).
      # Leave unset when port 4000 is exposed directly, otherwise clients can spoof their IP
      # via X-Forwarded-For and bypass rate limits.
      # - TRUST_PROXY=1
      # Passkey Relying Party ID (domain without port); defaults to the ORIGIN / Public Site URL host
      # - RP_ID=nook.example.com
      # Optional: WebNook auto-generates and persists a secure 64-byte secret in /app/backend/data/.jwt_secret if omitted
      # - JWT_SECRET=replace_with_strong_64_char_random_secret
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
- **Node.js 26 or newer** and **npm** (Node.js 18 and 20 are end-of-life; current dependencies such as React Router 8 and `tar` 8 require modern Node.js)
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
| `NODE_ENV` | `production` | Express runtime mode. Outside `production`, email links fall back to `http://localhost:PORT` when no public URL is configured |
| `ORIGIN` | *(Recommended)* | Canonical public URL, e.g. `https://nook.example.com`. Allowed CORS/CSRF origin, default Passkey origin, and fallback base for **email links** when **Admin → Config → Public Site URL** is empty. With neither set, password-reset and verification emails are **not sent** (production) |
| `TRUST_PROXY` | *(unset = DB setting / off)* | Reverse-proxy trust for `X-Forwarded-For` / client IP. `1`/`2`… = number of proxy hops; or a comma list of proxy IPs/CIDRs or `loopback`, `uniquelocal`; `true` trusts every hop (not recommended). Overrides and locks the Setup Wizard / **Admin → Config → Reverse Proxy** setting when set; leave unset when the port is exposed directly |
| `RP_ID` | Host of `ORIGIN` / Public Site URL | WebAuthn Passkey Relying Party ID (domain name without port) |
| `DATA_DIR` | `backend/data` (`/app/backend/data` in container) | Path storing `webnook.db`, `.jwt_secret`, `branding/`, and `backups/` |
| `UPLOADS_DIR` | `backend/uploads` (`/app/backend/uploads` in container) | Path storing user uploads (avatars, banners, stickers, audio/video, media library) |
| `JWT_SECRET` | Auto-generated in `DATA_DIR/.jwt_secret` | HMAC signing secret for auth JWTs |
| `FFMPEG_PATH` | `/usr/bin/ffmpeg` or `ffmpeg` | Custom path to `ffmpeg` binary |
| `SSL_CERT` / `SSL_KEY` | `DATA_DIR/cert.pem` / `DATA_DIR/key.pem` | TLS certificate & private key paths for direct HTTPS mode (HTTPS is enabled when both files exist) |
| `GIT_COMMIT_HASH` | *(Optional)* | Commit shown by **Admin → Updates** when the runtime has no usable `.git` metadata (e.g. custom image builds); otherwise read via `git rev-parse` |

### Reverse proxy checklist

1. Set `ORIGIN=https://your.domain` (or **Admin → Config → Public Site URL**).
2. Configure trusted proxies in the Setup Wizard / **Admin → Config → Reverse Proxy**, or set `TRUST_PROXY` (which overrides and locks the UI setting) to your hop count (usually `1`) or your proxy's address range.
3. Forward `Host`, `X-Forwarded-For`, and `X-Forwarded-Proto` from the proxy (see the Nginx example above).
4. Avoid also publishing port 4000 to the internet; bind it to `127.0.0.1:4000:4000` or an internal Docker network.

> [!NOTE]
> Upgrading from v3.7.2 or earlier: `trust proxy` used to be hard-coded to `1`. If you run behind a reverse proxy, add `TRUST_PROXY=1`; otherwise all visitors share the proxy's IP for rate limiting (WebNook logs a one-time hint when it sees an ignored `X-Forwarded-For` header). If you relied on the `Host` header for email links, set `ORIGIN` or the Public Site URL.
