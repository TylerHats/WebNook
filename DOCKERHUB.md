# 🏡 WebNook

> **A modern, cozy, customizable, self-hosted social networking platform for friend groups — inspired by classic personal web spaces.**

[![Docker Pulls](https://img.shields.io/docker/pulls/tylerhats/webnook.svg)](https://hub.docker.com/r/tylerhats/webnook)
[![Docker Image Size](https://img.shields.io/docker/image-size/tylerhats/webnook/latest)](https://hub.docker.com/r/tylerhats/webnook)
[![GitHub License](https://img.shields.io/github/license/TylerHats/WebNook)](https://github.com/TylerHats/WebNook)

WebNook brings back personal expression, cozy vibes, and complete privacy to social networking. Designed specifically for friend groups and self-hosters, WebNook lets every user create a customized personal space (**"Nook"**) at `http://your-server:4000/nook/username`.

---

## ✨ What's Included in v3.8.1

- ⚡ **Node.js 26 LTS, React 19, Vite 8 & TypeScript 7 (`v3.8.1`)**: Updated runtime (`node:26-alpine`) and modern frontend/backend toolchain with patched Alpine packages (`busybox 1.38.0-r13`), `nodemailer 11.2.0`, `semver 7.8.6`, `dompurify 3.5.2`, and fixes for empty media gallery card rendering & layout controls (#42, #43).

- 🎨 **Theme Engine v2 + Rich Scenic Backgrounds (34 Themes)**: Art-directed SVG silhouettes, horizon skylines, and moving `<canvas>` layers across all 33 non-Win9X themes (Christmas tree & snowbanks behind glowing perimeter fairy lights, Midnight Velvet stage drapes & astrolabe, Cozy Coffee café window & pendant lamps + espresso cup, Cyberpunk/New Year skylines, Alpine peaks, Haunted hilltop, Sakura/Maple/Palm foliage, Frutiger rolling hills, Fluent bloom, volumetric Greenhouse sunbeams, Outrun laser grid, and more — keeping **Win9X Classic** intact), 34 bespoke SVG cursors & trails (including stepped Win9X cursor ghosts), Web Audio synth cues, interactive bottom-right **Easter Egg charms on all 34 themes**, and full 34-theme backend registry parity (`GET /api/themes`).
- 📸 **Media Gallery Cards, Fixed Photo Filters & Video Posters**: Showcase 1–5 mixed photos (`PNG`, `JPG`, `WebP`, animated `GIF`) and videos (`MP4`, `WebM`, `MOV`) with count-based adaptive layouts, non-mandatory square crop (retaining full originals for re-cropping), **Pick from Media Library** zero-quota reuse, 7 theme-styled frames & 7 CSS photo/video filters (fixed to apply cleanly across Win9X and all themes with live Customizer thumbnail previews), keyboard lightbox, and automatic H.264/AAC MP4 + `.webp` first-frame poster generation via `ffmpeg`.
- 📦 **Personal Media Library, Atomic Quotas & Over-Provisioning**: Quality-82 WebP image optimization, MP4 video & WebP poster transcoding, 44.1 kHz MP3 audio streaming, per-user MB quotas (`/media`) with race-free serialized quota reservation and commit (`commitUploadsWithinQuota`), admin-configurable **Storage Over-Provisioning Allowance (%)** (`media_overprovision_pct`, default `10%`) with red over-quota alerts & hard-cap blocking, in-use tracking, and admin orphan cleanup.
- 🖼️ **Dual-Anchor Visual Sticker Studio & AST CSS Sandbox**: Lazy-loaded interactive drag/scale/rotate studio (`card` vs `container` pinning) and `css-tree` AST-scoped `.nook-user-scope` custom CSS with live **Validate CSS** checking.
- 💬 **Real-Time Messaging (SSE), Bulletins & Invites**: Server-Sent Events (`/api/events`) with cursor pagination (`before_id`/`after_id`), cropped icons, markdown, reactions, threaded replies, isolated private Bug Reports, Friend Bulletins, Home Activity Feed, and single-use or unlimited (`max_uses = 0`) invite codes.
- 🔐 **Hardened Auth, Reverse Proxy Setup & Minimal Non-Root Multi-Arch Images**: `HttpOnly` cookie sessions with active device management and instant SSE disconnect on revocation, Origin/Referer CSRF enforcement, global App CSP, Passkeys & dual-factor TOTP disable, DB-backed reverse-proxy trust (`trust_proxy`) in the Setup Wizard & Admin Settings with live `/proxy-check` diagnostics (`TRUST_PROXY` env override), magic-byte validated & transcoded branding logos, fail-closed `/uploads/*` ACLs, atomic live DB restore, and a stripped non-root (`uid 1000`) multi-arch image (`linux/amd64` + `linux/arm64`) with no `npm`/`git`/build toolchain in the runtime container.

---

## 🏷️ Image Tags

- `3.8.1`: exact release
- `3.8` and `3`: follow the latest patch / minor release
- `latest`: latest stable release (pre-releases only get their exact tag)

Images are multi-arch (`linux/amd64` + `linux/arm64`) and also published to GitHub Container Registry as `ghcr.io/tylerhats/webnook` with the same tags.

---

## 🚀 Quick Start with Docker Compose

Create a `docker-compose.yml` file:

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

Run the container:

```bash
docker compose up -d
```

Open `http://localhost:4000` in your browser to complete the initial setup wizard!

### Safe Upgrades

To update an existing container without losing users, Nooks, or uploads:

```bash
docker compose pull
docker compose up -d
```

Database migrations run automatically (`schema_migrations`). Existing users upgrading to v3.4.0+ will be prompted on next login/visit to review and accept the instance Terms & Conditions and Privacy Policy before accessing site features.

> **Upgrading from an older root-container release?** WebNook now runs inside Docker as the unprivileged `node` user (`uid 1000` / `gid 1000`). If your existing `webnook-data` or `webnook-uploads` volumes have files owned by `root`, run a one-time permission fix before starting the new image:
> ```bash
> docker compose run --rm --user root webnook chown -R 1000:1000 /app/backend/data /app/backend/uploads
> ```

---

## 🛠️ Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `4000` | Port the HTTP/HTTPS server listens on. |
| `NODE_ENV` | `production` | Node runtime mode. |
| `ORIGIN` | *(Recommended)* | Canonical public URL (e.g. `https://nook.example.com`). Used for CORS/CSRF, Passkeys, and password-reset / verification email links. If neither `ORIGIN` nor **Admin → Config → Public Site URL** is set, those emails are not sent. |
| `TRUST_PROXY` | *(unset = off)* | Set only behind a reverse proxy: number of proxy hops (`1`) or proxy IPs/CIDRs. Leave unset when port 4000 is exposed directly so clients cannot spoof `X-Forwarded-For` to bypass rate limits. |
| `RP_ID` | Host of `ORIGIN` | WebAuthn Relying Party domain (e.g., `nook.example.com`). |
| `JWT_SECRET` | *(Auto-generated)* | Secret key for signing auth tokens. If omitted, a random 64-byte hex key is persisted in `DATA_DIR/.jwt_secret`. |
| `DATA_DIR` | `/app/backend/data` | Persistent directory storing `webnook.db`, `.jwt_secret`, branding, and backups. |
| `UPLOADS_DIR` | `/app/backend/uploads` | Persistent directory storing user uploads (avatars, banners, stickers, audio/video). |
| `SSL_CERT` | `DATA_DIR/cert.pem` | Absolute path to SSL Certificate `.pem` for native HTTPS. |
| `SSL_KEY` | `DATA_DIR/key.pem` | Absolute path to SSL Private Key `.pem` for native HTTPS. |
| `FFMPEG_PATH` | `/usr/bin/ffmpeg` | Custom path to the `ffmpeg` binary. |
| `GIT_COMMIT_HASH` | *(Optional)* | Commit shown in **Admin → Updates** when `.git` metadata is unavailable. |

---

## 💾 Persistence & Backup Volumes

Mount persistent volumes for `/app/backend/data` and `/app/backend/uploads` so your database, `.jwt_secret`, custom branding, avatars, banners, audio tracks, stickers, and group chat icons are preserved across container upgrades.

WebNook includes an **Automated Scheduled Backup Suite** inside **Admin → Config** creating full `.tar.gz` recovery archives with retention limits and schema-aware restore migrations.

---

## 🔗 Links & Resources

- **GitHub Repository**: [github.com/TylerHats/WebNook](https://github.com/TylerHats/WebNook)
- **Full Documentation**: [github.com/TylerHats/WebNook/tree/main/docs](https://github.com/TylerHats/WebNook/tree/main/docs)
- **Report Issues & Feature Requests**: [GitHub Issues](https://github.com/TylerHats/WebNook/issues)
- **Docker Hub**: [hub.docker.com/r/tylerhats/webnook](https://hub.docker.com/r/tylerhats/webnook)
