<p align="center">
  <img src="assets/logo.png" alt="WebNook Logo" width="220" />
</p>

<h1 align="center">WebNook</h1>

<p align="center">
  <strong>A modern, customizable, self-hosted social platform for friend groups — inspired by classic personal web spaces.</strong>
</p>

<p align="center">
  <a href="https://github.com/TylerHats/WebNook/releases/latest"><img src="https://img.shields.io/github/v/release/TylerHats/WebNook?style=flat-square&labelColor=11161F&label=Release&color=10B981&logo=github" alt="Latest release" /></a>
  <a href="https://github.com/TylerHats/WebNook/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/TylerHats/WebNook/ci.yml?branch=main&style=flat-square&labelColor=11161F&label=Build&logo=github" alt="Build status" /></a>
  <a href="https://hub.docker.com/r/tylerhats/webnook"><img src="https://img.shields.io/docker/pulls/tylerhats/webnook?style=flat-square&labelColor=11161F&label=Docker%20pulls&color=2563EB&logo=docker" alt="Docker Hub pulls" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/TylerHats/WebNook?style=flat-square&labelColor=11161F&label=License&color=F59E0B" alt="License" /></a>
</p>

---

## 📌 Overview

**WebNook** brings back personal expression, cozy vibes, and complete data ownership to social networking. Designed specifically for friend groups and self-hosters, WebNook lets every member craft their own personal space (**"Nook"**) at `your-domain.com/nook/username`.

Featuring **34 handcrafted themes** powered by declarative **Theme Engine v2** (bespoke procedural `<canvas>` & perimeter SVG scenes, 34 custom SVG cursors & pointer trails including Win9X cursor ghosts, vector click bursts, declarative Web Audio synth cues, and bottom-right interactive **Easter Egg charms** on every theme including **Win9X Classic**), full **5-channel palette + Style & Pop overrides**, a **Media Gallery Card** (1–5 mixed photos/videos with non-mandatory cropping retaining originals, **Pick from Media Library**, 7 theme frames & filters, H.264/AAC MP4 + WebP posters), an **AST-sandboxed Custom CSS engine**, a **Dual-Anchor Visual Sticker Studio**, **Friend Bulletins & Home Activity Feed**, a **Personal Media Library with configurable storage over-provisioning**, **real-time SSE messaging**, **Invite-Only Registration Codes**, hardware **Passkey / TOTP 2FA** & **HttpOnly session revocation**, and dynamic **Terms & Conditions and Privacy Policy** acceptance gates.

---

## 🔥 Key Features

| Category | Highlights |
| :--- | :--- |
| **🎨 34 Themes, Style Overrides & AST CSS Sandbox** | 34 themes across 5 shelves, 5-channel custom color pickers, Style & Pop overrides, plus `css-tree` AST-scoped `.nook-user-scope` custom CSS supporting safe CSS variables with a live **Validate CSS** checker. |
| **🖼️ Dual-Anchor Visual Sticker Studio** | Lazy-loaded interactive drag/scale/rotate studio with card-pinned and free-canvas modes, Desktop/Tablet/Mobile previews, Undo/Redo, custom uploads, and responsive pixel stability. |
| **🔊 Cursors, Scenes, Sound FX & Easter Eggs** | Procedural `<canvas>` + perimeter SVG scenes (glowing perimeter fairy lights, volumetric Greenhouse sunbeams with lit dust motes, Outrun laser grids, ocean waves), 34 bespoke SVG cursors & trails (including Win9X cursor ghosts), declarative Web Audio synth cues, and bottom-right **Easter Egg charms on all 34 themes** with `prefers-reduced-motion` support. |
| **📸 Media Gallery Cards (Photos & Videos)** | 1–5 mixed photo/video gallery cards with count-based adaptive layouts, non-mandatory square crop retaining originals for re-cropping, **Pick from Media Library** reuse, 7 theme-aware frame styles & filters, keyboard lightbox, and H.264/AAC MP4 + WebP poster generation. |
| **🎵 Audio & Media Library with Over-Provisioning** | Built-in `ffmpeg` quality-82 WebP image optimization, MP4 video + poster transcoding, and MP3 audio transcoding with HTTP byte-range streaming, per-user storage quotas (`/media`), admin-configurable **Storage Over-Provisioning Allowance (%)** with red over-quota warnings, in-use tracking, and admin orphan cleanup. |
| **💬 Real-Time Messaging (SSE) & Bug Reports** | Real-time SSE-pushed (`/api/events`) DMs and group chats with cursor pagination (`before_id`/`after_id`), cropped icons, markdown, reactions, threaded replies, and strictly isolated Bug Reports threads. |
| **📢 Friend Bulletins & Home Activity Feed** | Optional retro-style expiring Friend Bulletins (`/bulletins`) and a unified Home Activity Feed surfacing status updates, Nook edits, and circle announcements. |
| **🎬 Movies, Books & Steam Showcases** | Search films & series (TMDB), look up books (Open Library) or import StoryGraph `.csv` libraries, and display live Steam game showcases with exclusion filters. |
| **🤝 Social Mechanics & Invite-Only Mode** | Asymmetric per-user Top Friends grids (`⭐ Favorited You`), friend requests with outgoing cancellation, themed Guestbooks, and optional admin-managed Invite Codes (single-use or unlimited). |
| **📜 Dynamic Legal Policies & Gate** | Per-instance dynamically generated Terms & Conditions (`/terms`) and Privacy Policy (`/privacy`) enforced on registration and policy version bumps. |
| **🔒 Hardened Auth, Sessions & Security** | `HttpOnly` cookie sessions with server-side `jti`/`token_version` revocation, Origin/Referer CSRF checks, global App CSP, Passkeys & dual-factor TOTP disable, fail-closed indexed `/uploads/*` ACLs, magic-byte validation, SSRF guards, and non-root container execution. |
| **📦 Atomic Backups & Safe Upgrades** | Scheduled `.tar.gz` archives with strict `tar` pre-scan slip/symlink checks, atomic live DB restore with SSE disconnect recovery, and zero-downtime SQLite schema migrations (`schema_migrations` up to v17). |

---

## 🚀 Quick Start

### Option 1: Docker Compose (Recommended)

WebNook is published on Docker Hub as [`tylerhats/webnook`](https://hub.docker.com/r/tylerhats/webnook).

> **Release automation:** publishing a GitHub Release builds the multi-arch (`linux/amd64` + `linux/arm64`) image with GitHub Actions and pushes it to Docker Hub (`tylerhats/webnook`) and GitHub Container Registry (`ghcr.io/tylerhats/webnook`) with the same tags: `:X.Y.Z`, `:X.Y`, `:X` and `:latest` (stable releases only; pre-releases only get their exact tag).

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
> Upgrading automatically runs SQLite migrations (`schema_migrations` up to v17), preserving all existing users, Nooks, stickers, and settings.
> If upgrading from an older **v3.4.0 or earlier** root container, WebNook v3.5.0+ runs as the unprivileged `node` user (`uid 1000` / `gid 1000`). Run a one-time ownership fix if your persistent volumes contain `root`-owned files:
> ```bash
> docker compose run --rm --user root webnook chown -R 1000:1000 /app/backend/data /app/backend/uploads
> ```

### Option 2: Local Installation Script

For Linux servers running directly without Docker (requires Node.js 26 or newer and optionally `ffmpeg` in `PATH` for audio/WebP transcoding):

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
- [Themes & Customization](docs/Themes-and-Customization.md) — 34 themes, cursors/trails, 5-channel palettes, Style & Pop overrides, Easter Eggs, and custom CSS
- [Creating Custom Themes](docs/Creating-Themes.md) — Declarative Theme Engine v2 authoring guide (scenes, SVG cursors, Web Audio recipes & CSS)
- [Visual Sticker Studio](docs/Visual-Sticker-Studio.md) — Dual-anchor pinning (`card` vs `container`), viewport testing, and shortcuts
- [Legal Policies & Compliance](docs/Legal-Policies-and-Compliance.md) — Dynamic Terms & Privacy configuration, addenda, and policy versioning
- [Security & Authentication](docs/Security-and-Authentication.md) — Passkeys, TOTP 2FA, Password Resets, SMTP setup, and sanitization protections
- [Admin Dashboard & Backups](docs/Admin-Dashboard-and-Backups.md) — Whitelabeling, backups/restores, integrations, and in-app updater

---

## 🔒 SSL & Reverse Proxy Setup

### Reverse Proxy SSL Termination (Nginx, Caddy, Cloudflare)
When WebNook runs behind a reverse proxy, configure trusted proxy IPs/CIDRs or presets in the OOBE Setup Wizard or **Admin → Config → Reverse Proxy** (with a live proxy check), or set **`TRUST_PROXY`** (for example `TRUST_PROXY=1` for a single proxy hop, or the proxy's IP/CIDR; overrides the UI setting when set) so rate limits and logs see real client IPs. It is **off by default**: with the port exposed directly, a trusted `X-Forwarded-For` header would let anyone spoof their IP and bypass the login/reset rate limits. `X-Forwarded-Proto` is still read for secure-cookie and HTTPS detection.

> [!IMPORTANT]
> Set **`ORIGIN`** (or **Admin → Config → Public Site URL**) to your canonical external URL, e.g. `ORIGIN=https://nook.example.com`. Password-reset and email-verification links are built **only** from these trusted settings — never from the request `Host` header (which an attacker can forge to steal reset tokens). If neither is configured, WebNook logs a warning at startup and refuses to send those emails until you set one. The setup wizard pre-fills Public Site URL from your browser's address on new installs.

> [!TIP]
> **50 MB Audio/Video Upload Support:** When deploying behind Nginx or another reverse proxy, set `client_max_body_size 64m;` and `proxy_read_timeout 120s;` so large video/audio uploads and FFmpeg transcoding never hit proxy `413` or timeout errors. See [Installation & Upgrading](docs/Installation-and-Upgrading.md#reverse-proxy-upload-limits-nginx--cloudflare) for a complete config snippet.

### Bare Host Let's Encrypt SSL
For bare installations needing automated Let's Encrypt SSL certificates:

```bash
sudo ./setup-ssl.sh
```

---

## 🛠️ Tech Stack & Architecture

- **Backend**: Node.js, TypeScript, Express.js, Server-Sent Events (`/api/events`), `ffmpeg`, `css-tree`, `sanitize-html`, `tar`.
- **Database**: SQLite (WAL mode) with automated schema tracking (`schema_migrations` up to v17) and indexed `uploads` ownership registry.
- **Frontend**: React 19, React Router 8, TypeScript, Vite 8 (code-split lazy chunks + deferred DOMPurify), CSS Custom Property Theme Engine.
- **Authentication**: `HttpOnly` cookie sessions (`user_sessions` + `token_version` revocation), `bcryptjs`, JSON Web Tokens, `otplib` (TOTP 2FA), `@simplewebauthn` 14 (Passkeys / FIDO2).
- **Containerization**: Multi-arch (`linux/amd64`, `linux/arm64`) non-root `node:26-alpine` Docker image (`uid 1000`) with built-in healthchecks and persistent data/upload volumes.

---

## 📝 Changelog & License

- See [CHANGELOG.md](CHANGELOG.md) for detailed release history.
- Licensed under the [GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)](LICENSE) (`Copyright (C) 2026 Tyler Hatfield`). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party library and container notices.

---

### How this project is built:
_I'm not a classically trained developer. I'm more of a project architect and manager. I work with several AI agents to build out code bases, fix bugs and maintain my projects. I take great care in their design, testing and hardening, though my lack of a traditional software background may show from time to time, so I appreciate all feedback! Everything I post in issues, PRs, emails or chat messages is written directly by me, never an agent._
