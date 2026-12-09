<p align="center">
  <img src="assets/logo.png" alt="WebNook Logo" width="220" />
</p>

<h1 align="center">WebNook</h1>

<p align="center">
  <strong>A modern, customizable, self-hosted social platform for friend groups — inspired by classic personal web spaces.</strong>
</p>

---

## 📌 Overview

**WebNook** brings back personal expression, cozy vibes, and complete data ownership to social networking. Designed specifically for friend groups and self-hosters, WebNook lets every member craft their own personal space (**"Nook"**) at `your-domain.com/nook/username`.

Featuring **34 handcrafted themes** (11 brand-new themes + 22 visually/sonically upgraded themes alongside the preserved **Win9X Classic**), **33 discoverable hidden interactive Easter Eggs**, full **5-channel palette + Style & Pop overrides**, toggleable **Web Audio API theme sound effects** & **ambient micro-animations**, an **AST-sandboxed Custom CSS engine**, a **Dual-Anchor Visual Sticker Studio**, **Friend Bulletins & Home Activity Feed**, a **Personal Media Library with storage quotas**, **lossy quality-82 WebP & MP3 FFmpeg transcoding**, **real-time SSE messaging**, **Invite-Only Registration Codes**, hardware **Passkey / TOTP 2FA** & **HttpOnly session revocation**, and dynamic **Terms & Conditions and Privacy Policy** acceptance gates.

---

## 🔥 Key Features

| Category | Highlights |
| :--- | :--- |
| **🎨 34 Themes, Style Overrides & AST CSS Sandbox** | 34 themes across 5 shelves, 5-channel custom color pickers, Style & Pop overrides, plus `css-tree` AST-scoped `.nook-user-scope` custom CSS supporting safe CSS variables with a live **Validate CSS** checker. |
| **🖼️ Dual-Anchor Visual Sticker Studio** | Lazy-loaded interactive drag/scale/rotate studio with card-pinned and free-canvas modes, Desktop/Tablet/Mobile previews, Undo/Redo, custom uploads, and responsive pixel stability. |
| **🔊 Theme Sound FX, Overlays & Easter Eggs** | Custom synthesized Web Audio API sound effects (click, Guestbook sign, and celebration cues across paper clicks, CRT beeps, kalimba plucks, underwater bloops, guzheng plucks, cat purrs, chimes) plus non-blocking ambient overlays and **33 discoverable corner Easter Egg charms** across all non-Win9X themes (preserving **Win9X Classic** intact) with `prefers-reduced-motion` support. |
| **🎵 Audio & Media Library with Quotas** | Built-in `ffmpeg` quality-82 WebP image optimization and MP3 audio transcoding with HTTP byte-range streaming, per-user storage quotas (`/media`), in-use reference tracking, and admin orphan cleanup. |
| **💬 Real-Time Messaging (SSE) & Bug Reports** | Real-time SSE-pushed (`/api/events`) DMs and group chats with cursor pagination (`before_id`/`after_id`), cropped icons, markdown, reactions, threaded replies, and strictly isolated Bug Reports threads. |
| **📢 Friend Bulletins & Home Activity Feed** | Optional retro-style expiring Friend Bulletins (`/bulletins`) and a unified Home Activity Feed surfacing status updates, Nook edits, and circle announcements. |
| **🎬 Movies, Books & Steam Showcases** | Search films & series (TMDB), look up books (Open Library) or import StoryGraph `.csv` libraries, and display live Steam game showcases with exclusion filters. |
| **🤝 Social Mechanics & Invite-Only Mode** | Asymmetric per-user Top Friends grids (`⭐ Favorited You`), friend requests with outgoing cancellation, themed Guestbooks, and optional admin-managed Invite Codes (single-use or unlimited). |
| **📜 Dynamic Legal Policies & Gate** | Per-instance dynamically generated Terms & Conditions (`/terms`) and Privacy Policy (`/privacy`) enforced on registration and policy version bumps. |
| **🔒 Hardened Auth, Sessions & Security** | `HttpOnly` cookie sessions with server-side `jti`/`token_version` revocation, Origin/Referer CSRF checks, global App CSP, Passkeys & dual-factor TOTP disable, fail-closed indexed `/uploads/*` ACLs, magic-byte validation, SSRF guards, and non-root container execution. |
| **📦 Atomic Backups & Safe Upgrades** | Scheduled `.tar.gz` archives with strict `tar.Parser` slip/symlink checks, atomic live DB restore with SSE disconnect recovery, and zero-downtime SQLite schema migrations (`schema_migrations` up to v16). |

---

## 🚀 Quick Start

### Option 1: Docker Compose (Recommended)

WebNook is published on Docker Hub as [`tylerhats/webnook`](https://hub.docker.com/r/tylerhats/webnook).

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
      # Optional: WebNook auto-generates and persists a secure 64-byte secret in /app/backend/data/.jwt_secret if omitted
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

Start the container:

```bash
docker compose up -d
```

### Upgrading an Existing Docker Installation

Your database (`webnook.db`), `.jwt_secret`, branding, and uploads live in the mounted volumes and migrate automatically on startup:

```bash
docker compose pull
docker compose up -d
```

> [!NOTE]
> Upgrading automatically runs SQLite migrations (`schema_migrations` up to v16), preserving all existing users, Nooks, stickers, and settings.
> If upgrading from an older **v3.4.0 or earlier** root container, WebNook v3.5.0+ runs as the unprivileged `node` user (`uid 1000` / `gid 1000`). Run a one-time ownership fix if your persistent volumes contain `root`-owned files:
> ```bash
> docker compose run --rm --user root webnook chown -R 1000:1000 /app/backend/data /app/backend/uploads
> ```

### Option 2: Local Installation Script

For Linux servers running directly without Docker (requires Node.js 18+ and optionally `ffmpeg` in `PATH` for audio/WebP transcoding):

```bash
git clone https://github.com/TylerHats/WebNook.git
cd WebNook

# Execute installer
./install.sh

# Start WebNook server
npm start
```

Access WebNook at `http://localhost:4000` to complete the initial OOBE Setup Wizard.

---

## 📚 Documentation & Guides

Detailed guides are available in the [`docs/`](docs/) directory (and mirrored to the GitHub Wiki):

- [Installation & Upgrading](docs/Installation-and-Upgrading.md) — Docker Compose, bare-metal setup, SSL, and safe version upgrades
- [Themes & Customization](docs/Themes-and-Customization.md) — 34 themes, 5-channel palettes, Style & Pop overrides, interactive Easter Eggs, and custom CSS
- [Visual Sticker Studio](docs/Visual-Sticker-Studio.md) — Dual-anchor pinning (`card` vs `container`), viewport testing, and shortcuts
- [Legal Policies & Compliance](docs/Legal-Policies-and-Compliance.md) — Dynamic Terms & Privacy configuration, addenda, and policy versioning
- [Security & Authentication](docs/Security-and-Authentication.md) — Passkeys, TOTP 2FA, Password Resets, SMTP setup, and sanitization protections
- [Admin Dashboard & Backups](docs/Admin-Dashboard-and-Backups.md) — Whitelabeling, backups/restores, integrations, and in-app updater

---

## 🔒 SSL & Reverse Proxy Setup

### Reverse Proxy SSL Termination (Nginx, Caddy, Cloudflare)
WebNook sets `trust proxy = 1` and reads `X-Forwarded-Proto` and `X-Forwarded-Host` automatically for WebAuthn Passkey origins and email links. You can also explicitly configure **Public Site URL** under **Admin → Config** so password reset emails and legal policy links always point to your canonical external domain.

### Bare Host Let's Encrypt SSL
For bare installations needing automated Let's Encrypt SSL certificates:

```bash
sudo ./setup-ssl.sh
```

---

## 🛠️ Tech Stack & Architecture

- **Backend**: Node.js, TypeScript, Express.js, Server-Sent Events (`/api/events`), `ffmpeg`, `css-tree`, `sanitize-html`, `tar`.
- **Database**: SQLite (WAL mode) with automated schema tracking (`schema_migrations` up to v16) and indexed `uploads` ownership registry.
- **Frontend**: React 18, TypeScript, Vite (code-split lazy chunks + deferred DOMPurify), CSS Custom Property Theme Engine.
- **Authentication**: `HttpOnly` cookie sessions (`user_sessions` + `token_version` revocation), `bcryptjs`, JSON Web Tokens, `otplib` (TOTP 2FA), `@simplewebauthn` (Passkeys / FIDO2).
- **Containerization**: Multi-arch (`linux/amd64`, `linux/arm64`) non-root `node:20-alpine` Docker image (`uid 1000`) with built-in healthchecks and persistent data/upload volumes.

---

## 📝 Changelog & License

- See [CHANGELOG.md](CHANGELOG.md) for detailed release history.
- Licensed under the [GNU General Public License v3.0 (GPL-3.0)](LICENSE).
