# 🏡 WebNook

> **A modern, cozy, customizable, self-hosted social networking platform for friend groups — inspired by classic personal web spaces.**

[![Docker Pulls](https://img.shields.io/docker/pulls/tylerhats/webnook.svg)](https://hub.docker.com/r/tylerhats/webnook)
[![Docker Image Size](https://img.shields.io/docker/image-size/tylerhats/webnook/latest)](https://hub.docker.com/r/tylerhats/webnook)
[![GitHub License](https://img.shields.io/github/license/TylerHats/WebNook)](https://github.com/TylerHats/WebNook)

WebNook brings back personal expression, cozy vibes, and complete privacy to social networking. Designed specifically for friend groups and self-hosters, WebNook lets every user create a customized personal space (**"Nook"**) at `http://your-server:4000/nook/username`.

---

## ✨ What's Included in v3.6.0

- 🎨 **34 Handcrafted Themes, Interactive Easter Eggs & AST CSS Sandbox**: 11 brand-new themes plus 22 visually and sonically upgraded non-Win9X themes (with **Win9X Classic** preserved intact), dedicated click/guestbook/celebration Web Audio FX, ambient overlays, **33 discoverable hidden corner Easter Egg charms**, 5 custom color pickers, corner shapes, glass blur, glow, patterns, typography, plus `css-tree` AST-scoped `.nook-user-scope` custom CSS and live validation.
- 🖼️ **Dual-Anchor Visual Sticker Studio**: Lazy-loaded interactive drag/scale/rotate studio with card-pinned and free-canvas modes, Desktop/Tablet/Mobile preview switching, Undo/Redo, and responsive scaling across viewports.
- 🎵 **Optimized Media & Personal Media Library (`ffmpeg` Included)**: Quality-82 WebP image optimization, stereo MP3 audio transcoding with HTTP byte-range streaming, a dedicated `/media` library with per-user MB quotas, in-use tracking across Nooks/CSS/widgets, and admin orphan cleanup.
- 📢 **Friend Bulletins, Home Activity Feed & Invite-Only Mode**: Enable retro-style expiring Friend Bulletins, a unified Home Activity Feed, and single-use or unlimited (`max_uses = 0`) invite codes for private friend circles.
- 💬 **Real-Time Messaging (SSE) & Isolated Bug Reports**: Server-Sent Events (`/api/events`) with cursor pagination (`before_id`/`after_id`), cropped icons, markdown, emoji reactions, threaded replies, and isolated private bug reports.
- 🔐 **Hardened Auth, Sessions & Non-Root Multi-Arch Images**: `HttpOnly` cookie sessions with active device management and instant SSE disconnect on revocation, Origin/Referer CSRF enforcement, global App CSP, Passkeys & dual-factor TOTP disable, fail-closed `/uploads/*` ACLs, atomic live DB restore, and non-root (`uid 1000`) multi-arch images (`linux/amd64` + `linux/arm64`).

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
      # Optional: Auto-generates and persists a secure 64-byte secret in /app/backend/data/.jwt_secret if omitted
      # - JWT_SECRET=replace_with_strong_64_char_random_secret
      # Uncomment and set to your public domain/origin when deploying behind HTTPS/reverse proxy (required for Passkeys & strict CORS):
      # - RP_ID=localhost
      # - ORIGIN=http://localhost:4000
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
| `JWT_SECRET` | *(Auto-generated)* | Secret key for signing auth tokens. If omitted, a random 64-byte hex key is persisted in `DATA_DIR/.jwt_secret`. |
| `DATA_DIR` | `/app/backend/data` | Persistent directory storing `webnook.db`, `.jwt_secret`, branding, and backups. |
| `ORIGIN` | *(Optional)* | Explicit canonical frontend origin allowed by CORS & WebAuthn. |
| `RP_ID` | *(Optional)* | WebAuthn Relying Party domain (e.g., `nook.example.com`). |
| `SSL_CERT` | *(Optional)* | Absolute path to SSL Certificate `.pem` for native HTTPS. |
| `SSL_KEY` | *(Optional)* | Absolute path to SSL Private Key `.pem` for native HTTPS. |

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
