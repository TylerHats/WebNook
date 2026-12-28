# Changelog

All notable changes to WebNook are documented in this file.

## [3.8.1] - 2026-12-28

### Runtime, Stack & Security Upgrades
- **Node.js 26 LTS Runtime & Base Image (`Dockerfile`, CI, docs):** Upgraded the multi-stage Docker image to `node:26-alpine` (with `apk upgrade` patching `busybox` to `1.38.0-r13` for `CVE-2026-124747`) and updated CI and documentation to Node.js 26.
- **Frontend & Toolchain Upgrades:** Upgraded to React `19.2`, React Router `8.5`, Vite `8.4` (`rolldownOptions.output.codeSplitting`), `@vitejs/plugin-react` `6.3`, TypeScript `7.1.2` (`Node16` backend module resolution + `vite-env.d.ts`), and `lucide-react` `1.94`.
- **Dependency Security Fixes:** Upgraded `nodemailer` to `11.2.0` (`GHSA-6jq5-7362-344c` CRAM-MD5 DoS fix), `semver` to `7.8.6`, and `dompurify` to `3.5.2`, plus minor/patch npm dependency updates.

### Bug Fixes
- **Empty Media Gallery Card Rendering (#42) (`NookViewPage.tsx`, `VisualStickerStudioModal.tsx`):** Empty `media_gallery` widgets now return `null` and are excluded before desktop column distribution, preventing blank card placeholders on Nook profiles and in the Visual Sticker Studio.
- **Customizer Gallery Layout Selector (#43) (`NookCustomizerPage.tsx`):** Hid the Layout picker when a gallery has `0` items and removed the `|| 1` fallback so single-item layouts aren't shown for empty galleries.

### CI & Documentation
- **Workflow & Dependabot Updates (`dependabot-auto-merge.yml`, `dependabot.yml`):** Migrated Dependabot auto-merge from `pull_request_target` to a zero-checkout `workflow_run` trigger, grouped Vite/React tooling updates, and bumped `codeql-action/upload-sarif` to `v4.39.7`.
- **Docs:** Added AI-assisted development note to `README.md` and updated Node.js 26 installation docs and wiki.

---

## [3.8.0] - 2026-12-13

### Security & Hardening
- **Minimal Runtime Docker Image & Update Gating (`Dockerfile`, `adminRoutes.ts`, `AdminDashboardPage.tsx`):** Stripped `npm`, `npx`, `corepack`, `.git`, and build-time packages from the final `runner` stage (`WEBNOOK_IN_DOCKER=1`), reducing container attack surface and CVEs. In-app Git self-updates are now gated in Docker (`selfUpdateSupported: false`, clear `docker compose pull && docker compose up -d` instructions in **Admin → Updates**).
- **Admin Branding Logo Validation & Transcoding (`adminRoutes.ts`, `server.ts`):** Admin branding logo uploads now stage into `os.tmpdir()` and run through `processImageUpload()` (magic-byte inspection + `ffmpeg` WebP transcoding, rejecting spoofed files with HTTP `400`, cleaning up stale `logo*` files, and deriving PWA `/manifest.json` icon MIME types dynamically).
- **URL Parameter Encoding (`integrationRoutes.ts`, `adminRoutes.ts`):** URL-encoded `tmdbKey`, Steam `sessionid`, and beta release `latestTag.name` in outbound API queries.

### Reverse Proxy Setup & Diagnostics
- **DB-Backed `trust_proxy` + Live Diagnostic Probe (`proxyConfig.ts`, `proxyCheckService.ts`, `setupRoutes.ts`, `adminRoutes.ts`, `ReverseProxySetup.tsx`):** Added guided Reverse Proxy configuration to both the OOBE Setup Wizard and **Admin → Config**, complete with CIDR/IP/preset validation (`loopback`, `uniquelocal`, `linklocal`), live `/api/setup/proxy-check` & `/api/admin/proxy-check` inspection with `X-Forwarded-For` spoof-canary probing, `TRUST_PROXY` env var precedence/lock indicators, and immediate `applyTrustProxy` sync on startup, setup, settings save, restore, and factory wipe.

### Reliability, Theme Parity & Tooling
- **Atomic Upload Quota Enforcement (`uploadRegistry.ts`, `nookRoutes.ts`, `mediaRoutes.ts`):** Replaced split `reserve`/`release`/`assertFinalSize`/`register` steps with atomic `commitUploadsWithinQuota()` inside `runSerializedForUser` + `runTransaction`, holding reservations until DB commit so concurrent uploads can never race past the configured storage cap.
- **34-Theme Backend Registry Parity (`themeRegistry.ts`):** Synchronized `BACKEND_THEMES` with all 34 frontend themes (`Theme Engine v2`).
- **Bare-Metal Installer Fix (`install.sh`):** Installed root `devDependencies` (`concurrently`) alongside `setup` (`NODE_ENV=development` + `--no-package-lock`) so `npm run dev` works out of the box on fresh bare-metal installs.
- **UI & Documentation Sync (`NookCustomizerPage.tsx`, `README.md`, `docs/*`):** Removed unsupported `.opus` from the customizer audio accept filter and `docs/Themes-and-Customization.md`, replaced stale `tar.Parser` mentions with strict `tar` pre-scan checks, and updated `Creating-Themes.md`, `Admin-Dashboard-and-Backups.md`, `Installation-and-Upgrading.md`, and `Security-and-Authentication.md`.

### CI & Workflows
- **Workflow Hardening (`docker-build-check.yml`, `docker-release.yml`, `dependabot-auto-merge.yml`):** Updated `docker-build-check.yml` smoke checks to verify the hardened no-`git`/no-`npm` runtime image, gated `:major.minor`/`:major` tags behind stable releases in `docker-release.yml`, and updated `dependabot-auto-merge.yml` for `pull_request_target` with explicit ecosystem handling.
- **Regression Tests:** Added `backend/test/uploadQuota.unit.test.js`, `backend/test/proxyAndThemes.unit.test.js`, and branding logo upload validation/spoof-rejection coverage in `backend/test/integration.test.js`.

---

## [3.7.3] - 2026-12-10

### Security
- **Passkeys on SimpleWebAuthn 14 (`mfaRoutes.ts`, `passkeyCredentials.ts`, `AuthPages.tsx`, `AccountSettingsPage.tsx`, `UserOnboardingPage.tsx`):** Upgraded `@simplewebauthn/server` and `@simplewebauthn/browser` from 9 to 14.2.0 (GHSA-6hxq-p678-4hr2). The stored passkey format and WebAuthn user handle are unchanged, so **existing passkeys keep working with no migration**.
- **React Router 7 (`App.tsx` + 18 pages/components):** Moved from `react-router-dom` 6.30 to `react-router` 7.18.7 in declarative (library) mode, fixing GHSA-x8j4-g9rr-8j87, GHSA-7m2v-44vx-v55w, GHSA-wrjc-x8rr-h8h6 and GHSA-337j-9hxr-rhxg. No routing behavior changes.
- **Custom CSS sandbox hang fixed (`cssSandbox.ts`):** CSS containing `<script` or `<style` without a closing `>` sent the sanitizer into an infinite loop that froze the server. Tag stripping now always terminates and runs in linear time. The client-side `sanitizeCss` also strips nested `<sty<style>le>` breakouts and escapes any stray `<`.
- **Integration SSRF hardening (`integrationRoutes.ts`):** Steam, Spotify, TMDB and Open Library lookups may only reach an explicit host allowlist (redirects included), each connection is pinned to the IP that passed the private-address check (no DNS rebinding), and all IDs and keys are URL-encoded.
- **Path containment (`fsGuard.ts`):** Upload temp files, staged media, StoryGraph CSV imports, backup restores and candidate restore databases must resolve inside the OS temp dir or the WebNook data/upload directories.
- **Rate limiting (`security.ts`, `server.ts`, `adminRoutes.ts`):** `createRateLimiter` is now backed by `express-rate-limit` 8, using the same limits and `429` responses. New generous per-IP flood ceilings cover every API, upload, branding and page request (plus the admin API), and passkey registration verification is now limited like the other MFA routes.
- **Linear-time input handling (`security.ts`, `authRoutes.ts`, `setupRoutes.ts`, `backupArchive.ts`, `emailService.ts`):** Replaced backtracking regexes (trailing-slash trimming, e-mail validation, query stripping) with linear helpers. URL safety checks decode nested HTML entities deliberately, and an untrusted value is no longer used as a console format string.
- **Password-reset poisoning fix (`security.ts`, `authRoutes.ts`, `adminRoutes.ts`, `emailService.ts`):** Password-reset, email-verification, and notification email links are now built only from **Admin → Config → Public Site URL** or the `ORIGIN` environment variable, never from the request `Host` header. In production with neither configured, WebNook logs a startup warning and refuses to send token-bearing emails (forgot-password / resend-verification return `503` with guidance). The setup wizard now seeds Public Site URL from the admin's browser origin (unless `ORIGIN` is set).
- **Configurable reverse-proxy trust (`server.ts`, `proxyConfig.ts`):** `trust proxy` is no longer hard-coded to `1`. New `TRUST_PROXY` env var (unset = off; hop count, IP/CIDR list, or `true`). Prevents clients that reach the published port directly from spoofing `X-Forwarded-For` to bypass per-IP rate limits. **Behind a reverse proxy, add `TRUST_PROXY=1`.**
- **Dependency updates:** `sanitize-html` 2.18.2, `express` 4.22.3 (`proxy-addr` 2.0.8, `body-parser` 1.20.9, `qs` 6.16.3), `multer` 2.5.0, `nodemailer` 10.6.6, `tar` 8.1.7 (also forced for `sqlite3`/`node-gyp` via `overrides`), `sqlite3` 6.0.1, `vite` 7.3.8, plus non-breaking transitive fixes (`nanoid`, `source-map-js`, `brace-expansion`).

### Docker Image
- **Slim multi-stage runtime image (`Dockerfile`):** The image now ships only the backend's production dependencies and compiled output. TypeScript, Vite/esbuild, frontend `node_modules` and backend devDependencies stay in the build stage, which removes their bundled Go binaries and old `tar` copies from the image.
- The base image is pinned by digest (`node:22-alpine`, Node.js 22 LTS) and kept current by Dependabot. `apk upgrade` is still applied, and npm is pinned to 11.21.3.
- **The in-app self-updater still works:** it installs the build toolchain on demand (`npm run setup`) before rebuilding. Its npm timeouts were raised to 15 minutes, and a failed update's rollback now reinstalls dependencies before rebuilding.

### Changed
- Node.js 22 LTS is now the supported baseline for bare-metal installs (`install.sh` warns on Node 20 and refuses older versions).
- Backup archive validation moved to `utils/backupArchive.ts` and ported to the `tar` v8 API.

### CI & Release Automation
- **Multi-arch images on every GitHub Release:** `linux/amd64` + `linux/arm64` images are published to Docker Hub (`tylerhats/webnook`) **and** GitHub Container Registry (`ghcr.io/tylerhats/webnook`). Tags: `X.Y.Z`, `X.Y`, `X` and `latest` (stable releases only). Each push carries SLSA build provenance, an SBOM, and signed GitHub attestations.
- **Weekly Trivy image scans** of the published image (both architectures), with CRITICAL/HIGH findings in the repository Security tab.
- **CodeQL, OpenSSF Scorecard, CI (backend build & tests, frontend build), Docker build check and Dependabot auto-merge** for patch/minor and security updates. The Docker build check now boots the image and exercises the self-updater rebuild.

### Added
- Passkey test suite (`backend/test/passkey.test.js`): end-to-end registration and login against the real API using a software authenticator, including a credential stored in the pre-3.7.3 format.
- Hardening regression tests (`backend/test/hardening.unit.test.js`).
- Backend test suite (`npm test` in `backend/`): unit tests plus an end-to-end suite that boots the server with a fake SMTP server to cover the security fixes, multer uploads, nodemailer delivery, and tar backup/restore.
- `.github/dependabot.yml` for npm (root, backend, frontend), Docker, and GitHub Actions with grouped minor/patch updates.
- Documentation for `ORIGIN`, `TRUST_PROXY`, `UPLOADS_DIR`, `GIT_COMMIT_HASH`, `FFMPEG_PATH`, and SSL defaults.

---

## [3.7.2] - 2026-12-09

### Transactional Email Branding
- **Configurable Email Footer (`emailService.ts`, `adminRoutes.ts`, `AdminDashboardPage.tsx`):** Replaced the hardcoded `"© <Year> <AppName>. All rights reserved."` transactional email footer with a clean GPLv3-friendly **Email Footer Text** setting (`smtp_footer_text`), defaulting to `"Powered by WebNook"`, editable under **Admin → Config → SMTP Mail Engine** (max 240 characters, or leave blank to omit the footer).

---

## [3.7.1] - 2026-12-09

### Media Gallery Filter Fix
- **Consistent Cross-Theme Image & Video Filters (`MediaGalleryWidget.tsx`, `themeEngine.css`):** Moved photo CSS filters onto a dedicated `.media-tile-filter-layer` wrapper (`resolveItemFilter`, `getFilterCss`) so CSS animation keyframe precedence in **Win9X Classic** (`win9xScanlineReveal`) no longer overrides card-wide (`filter_preset`) or per-item (`item.filter`) filters while keeping Win9X's dial-up image reveal intact.
- **Tuned Presets, Washes & Customizer Previews (`NookCustomizerPage.tsx`):** Tuned all 6 non-default presets (`warm`, `vintage`, `bw`, `cool`, `dreamy`, `vivid`), added subtle non-interactive color-grade washes for `warm`/`cool`/`dreamy`/`vintage`, and wired live filter previews directly onto per-item editor thumbnails and the fullscreen Lightbox.

### 33-Theme Scenic Backgrounds & Canvas Atmosphere
- **Art-Directed SVG Silhouettes & Horizon Scenes (`ThemeAmbientScenes.tsx`):** Upgraded all 33 non-Win9X themes (preserving **Win9X Classic** intact) with crisp, low-opacity perimeter and horizon SVG scenes behind Nook cards — including a layered Christmas tree silhouette with glowing topper star, twinkling ornaments & snowbanks (`christmas-fairy-lights`), breathing theatrical stage curtains & crescent astrolabe (`velvet-celestial`), arched café windowpane, Edison pendant lamps & espresso cup seated beneath rising steam (`coffee-roastery`), Victorian conservatory mullions & corner foliage (`greenhouse-sunbeams`), jagged wireframe mountain peaks (`synthwave-horizon`), autumn woodland hills, cherry blossom boughs, swaying palms & island cove, snow-capped alpine peaks, haunted manor hilltop, stained-glass Star of David rosette, pagoda eaves, midnight & cyberpunk city skylines, ringed gas planet nebula, seabed kelp & coral polyps, Frutiger emerald hills, Fluent Bloom centerpiece, editorial botanical framing, Gatsby Art Deco sunburst rays, and Y2K butterflies/ribbons.
- **Enriched Moving Canvas Layers (`ThemeAmbientCanvas.tsx`):** Added slow stage-light ribbons (`velvet-celestial`), café sunbeam & steam wisps (`coffee-roastery`), hearth glow (`christmas-fairy-lights`), sweeping neon skyscraper searchlights (`cyberpunk-rain`, `fireworks-sky`), seabed caustic shafts (`abyss-bioluminescence`), undulating frosted waves (`glassmorphism-prisms`, `liquid-glass-caustics`, `material-shapes`), live oscilloscope trace (`crt-matrix-terminal`), and warm horizon glows (`valentines-bokeh`, `autumn-breeze`, `spring-blossom`).

---

## [3.7.0] - 2026-12-09

### Theme Engine v2 & Visual Uniqueness
- **Procedural Scenes, Perimeter Lights & Sunbeam Dust:** Reworked ambient effects into modular `<canvas>` (`ThemeAmbientCanvas.tsx`) and architectural SVG scenes (`ThemeAmbientScenes.tsx`), fixing `christmas` fairy lights into a multi-edge static glowing garland below the navbar (`christmas-fairy-lights`) and adding top-left volumetric sunbeams with beam-illuminated dust motes on `botanical-greenhouse` alongside aurora ribbons, Outrun grids, ocean waves, and celestial/bokeh scenes across all 34 themes.
- **34 Bespoke SVG Cursors, Pointer Trails & Vector Click Bursts:** Added 34 CSP-safe SVG cursor presets (`cursors.ts`) and a fine-pointer `ThemeCursorTrail` overlay featuring 9 distinct trail modes — including stepped **Win9X** cursor ghosts (`win9x-ghosts`) — plus custom vector click bursts (`ThemeAnimationOverlay.tsx`).
- **Declarative Web Audio Synth Engine & 34-Theme Easter Eggs:** Upgraded `themeSoundEngine.ts` to execute declarative per-theme synth recipes (`SoundSynthSpec`) and added an interactive bottom-right Easter Egg charm to **Win9X Classic** (`win9x-charm` + `win9x_cascade` + iconic Win9X triad jingle) while keeping Win9X card/window chrome untouched, bringing total interactive Easter Eggs to 34/34. Added `docs/Creating-Themes.md`.

### Media Gallery Card, Video Support & Media Library Picker
- **1–5 Mixed Photo & Video Galleries (`media_gallery`):** Added a customizable Media Gallery card supporting 1–5 mixed images (`PNG`, `JPG`, `WebP`, animated `GIF`) and videos (`MP4`, `WebM`, `MOV`) with count-based adaptive layouts (`single-*`, `duo-*`, `trio-*`, `quad-*`, `penta-*`), 7 theme-aware frame styles (including `polaroid`, `filmstrip`, `glass-glow`, `scrapbook-tape`, and theme-matched chrome), 7 CSS filters (`card` + per-item overrides), captions, reordering, and keyboard Lightbox navigation.
- **Non-Mandatory Cropping & Original Retention:** Upgraded `ImageCropModal.tsx` with `allowAspectChoice` (`1:1 Square Recommended`, `4:3`, `16:9`, `4:5`, Original) and `Use Full Original (No Crop)`. Original images are stored as `media_orig` and preserved across Nook saves (`original_url`) so users can re-crop photos non-destructively at any time.
- **Pick from Media Library & Video Poster Thumbnails:** Added **Pick from Library** inside the Media Gallery editor so members can reuse existing photos and videos cleanly with zero additional quota usage, and extended `processVideoUpload` (`mediaService.ts`) to transcode H.264/AAC `+faststart` MP4 clips and generate lightweight `.webp` first-frame poster thumbnails (`poster_url`) + `#t=0.001` playback previews across gallery cards and `/media`.

### Storage Over-Provisioning & Documentation
- **Configurable Over-Provisioning Buffer (`media_overprovision_pct`):** Added SQLite migration `v17`, `settingsCache` backing, and an Admin Dashboard setting (`0–100%`, default `10%`). Uploads entering the over-provisioning window succeed with warning toasts and red storage status indicators in `/media` and Nook Customizer, while uploads exceeding the hard cap (`quota × (1 + pct/100)`) are rejected with `413 QUOTA_EXCEEDED`.
- **Reverse-Proxy & Guide Updates:** Documented Nginx `client_max_body_size 64m;` / `proxy_read_timeout 120s;` and Cloudflare upload limits in `docs/Installation-and-Upgrading.md`, Admin quota settings in `docs/Admin-Dashboard-and-Backups.md`, Media Gallery features in `docs/Themes-and-Customization.md`, and custom theme authoring in `docs/Creating-Themes.md`.

---

## [3.6.0] - 2026-12-09

### New Themes (34 Total Across 5 Shelves)
- **11 Brand-New Handcrafted Themes:** Added **Nordic Editorial** (`nordic-paper`), **Art Deco Noir** (`obsidian-gold`), **Phosphor Terminal** (`crt-terminal`), **90s VHS Mallwave** (`vapor-mall`), **Mossy Greenhouse** (`botanical-greenhouse`), **Strawberry Bakery** (`cottage-bakery`), **Orbital Nebula** (`deep-space`), **Bioluminescent Reef** (`bioluminescent-abyss`), **Velvet Valentine** (`valentines`), **Lunar Lantern Festival** (`lunar-new-year`), and **Midnight Fireworks** (`new-year-fireworks`) with dedicated CSS stylesheets, curated palettes, typography, Web Audio FX, and ambient particle/SVG overlays.

### Existing Theme Overhaul & 33 Interactive Easter Eggs
- **Visual & Ambient Overhaul (22 Non-Win9X Themes):** Audited and upgraded card shapes, border treatments, headers, and accent styling across all 22 existing non-Win9X themes while preserving **Win9X Classic** (`win98`/`win9x`) completely intact. Added richer non-blocking ambient layers including Northern Lights aurora ribbons (`seasonal-winter`), twinkling fairy lights (`christmas`), a flickering 9-branch Menorah (`hanukkah`), espresso steam curls (`coffee`), refractive optical lens orbs (`liquid-glass`), ocean wave crest (`summer`), Mica bloom (`win11`), and striped Outrun sun (`synthwave`).
- **Per-Theme Click, Guestbook & Celebration Audio FX:** Expanded `themeSoundEngine.ts` with unique Web Audio synthesis tailored to clicks, Guestbook signs, and Easter Egg discoveries across all non-Win9X themes.
- **33 Discoverable Interactive Easter Eggs:** Added hidden corner interactive charms across all 33 non-Win9X themes (`ThemeAnimationOverlay.tsx`) triggering cycling messages, celebratory burst fountains, custom Web Audio cues, and theme-specific animations (respecting `prefers-reduced-motion` and sound/animation toggles).

### Brand & Copy Cleanup
- **Third-Party Trademark Removal:** Removed all third-party social network trademark references across UI pages (`BulletinsPage.tsx`), HTML metadata (`index.html`), package manifests (`package.json`), backend comments (`migrations.ts`, `cssSandbox.ts`), and documentation (`README.md`, `DOCKERHUB.md`, `CHANGELOG.md`).

---

## [3.5.0] - 2026-12-09

### Security Hardening
- **Music Embed XSS, App CSP & Cookie Sessions:** Strictly validated and normalized `spotify_track_url`, `apple_music_url`, `bg_music_url`, and `music_tracks_json` server-side and client-side (`urlValidation.ts`), enforced global `Content-Security-Policy` headers without inline `script-src`, migrated authentication from `localStorage` tokens to `HttpOnly` / `SameSite=Lax` cookies, and enforced strict `Origin` / `Referer` CSRF validation on cookie-authenticated mutations.
- **Private Media Access Control & Upload Validation:** Replaced permissive `WHERE status IN ('accepted', 'pending')` media queries and open fallbacks with an indexed `uploads` ownership table, fail-closed access for unindexed files, magic-byte MIME verification (rejecting disguised HTML/script files), and serialized per-user quota enforcement.
- **OOBE Race Protection & System Bot Exclusion:** Serialized OOBE initialization inside `BEGIN IMMEDIATE` database transactions (`setup_lock` stale recovery), excluded pre-seeded `system` accounts from setup `user_count` checks, and kept open registration closed until setup completes.
- **AST-Scoped Custom CSS Sandbox & HTML Sanitization:** Replaced fragile regex CSS filtering with AST-based `css-tree` sandboxing under `.nook-user-scope` (preserving custom `--*` variables and safe `var()` fallbacks while stripping `@import`, `position: fixed`/`var()`, sibling/root combinator escapes, and unsafe `url()`), paired with `sanitize-html` (backend) and DOMPurify (frontend) + DOM clobbering `id` hardening.
- **Server-Side Session Revocation & MFA Re-Auth:** Added `user_sessions` (`jti`) tracking, `token_version` bulk invalidation, targeted SSE client disconnection on session revocation, required **both** current password and active 6-digit TOTP code on `POST /api/mfa/totp/disable`, required password (+ TOTP if enabled) re-authentication for Passkey management and account deletion, protected the sole active administrator from self-demotion or deletion, and required authentication on `/api/integrations/*` search endpoints.
- **Hardened Archive Restores & Non-Root Container:** Replaced shell-based `tar` handling with strict `tar.Parser` archive validation rejecting `..` path traversal, symlinks, non-regular entries, and archives missing `webnook.db`, and ran the Docker runtime container as the unprivileged `node` user (`uid 1000`).

### Notable Bug Fixes
- **Atomic Live DB Restore:** Replaced live open `webnook.db` extraction and Alpine BusyBox-incompatible `--no-same-owner` flags with `inFlightQueries` draining, staged WAL cleanup, atomic file swap with rollback recovery, and automatic active SSE stream disconnection on restore.
- **Strict Bug Reports Channel Isolation:** Replaced name-based `includes('Bug Reports')` matching with strict `type = 'bug_reports'` semantics, `thread_owner_id` isolation across multi-depth admin/user replies, non-admin member roster hiding, welcome notice protection against non-admin reactions, and accurate `last_read_message_id` unread tracking.
- **Channel-Aware Async Self-Updater:** Fixed the self-updater to respect the configured release channel, execute asynchronously (`202 Accepted`) with live status/log polling (`/api/admin/update/status`), and run `git reset --hard` + rebuild rollback on failure.
- **Top Friends, Account Deletion & UI Fixes:** Isolated Top Friends slots per user (`friendRoutes.ts`), added outgoing friend request cancellation, fixed `DELETE /api/nook/account` `guestbook_entries` column references (`nook_user_id` / `author_user_id`), fixed React StrictMode email verification consumption, preserved custom palettes when committing themes, fixed Crop Modal pan/aspect mapping, and added clipboard fallback helpers.

### Performance Optimizations
- **Caching, Batching & Real-Time SSE:** Added in-memory `settingsCache` for CORS/runtime lookups, eliminated N+1 queries in `GET /api/messages/conversations`, implemented cursor pagination (`before_id`/`after_id`) across messages/bulletins/activity alongside real-time Server-Sent Events (`/api/events`), and deduplicated settings/branding fetches with `BrandingContext`.
- **Media Optimization & Bundle Splitting:** Switched image transcoding from `-lossless 1` to lossy quality-82 WebP with an `ffmpeg` concurrency cap and 45s timeout, lazy-loaded `VisualStickerStudioModal` and deferred `DOMPurify` out of eager page preloads, and added SQLite migrations v15–v16 with 12+ performance indexes.

### New Features
- **Optional Invite-Only Registration & Invite Codes:** Admin toggle to gate signups behind single-use, usage-capped, or unlimited (`max_uses: 0`) expiring invite codes.
- **AST CSS Sandbox & Live Validator:** Live **Validate CSS** button in Nook Customizer showing security notes alongside automatic `.nook-user-scope` isolation.
- **Friend Bulletins & Home Activity Feed:** Enablable retro-style Friend Bulletins (`/bulletins`) with expiration windows and a real-time Home Activity Feed.
- **Personal Media Library, Quotas & Orphan Cleanup:** Dedicated `/media` dashboard showing usage status (`in_use` across stickers, layouts, widgets, groups, and `custom_css`), per-user MB quotas, and admin orphan cleanup.

### Upgrade Notes
- SQLite migrations v15 and v16 apply automatically on boot.
- **Upgrading Docker containers from v3.4.0 or earlier:** Because v3.5.0 drops root privileges and runs as `node` (`uid 1000`), run a one-time `chown` on existing volumes if files were previously owned by `root`:
  ```bash
  docker compose run --rm --user root webnook chown -R 1000:1000 /app/backend/data /app/backend/uploads
  ```

---

## [3.4.0] - 2026-11-23

### Fixed GitHub Issues
- **Password Reset Email URLs & UI (#1):** Added canonical **Public Site URL** (`site_url`) setting in Admin → Config, resolved relative reset/safety email URLs into full links, fixed `/api/auth/forgot-password` to dispatch SMTP emails via `emailService` without leaking `reset_token` in JSON responses, added `GET /api/auth/reset-password/validate`, and implemented `/forgot-password` and `/reset-password` pages plus Login link.
- **Audio File Uploads & Streaming Playback (#2):** Fixed response field mismatch between `POST /api/nook/upload/music` (`bg_music_url`) and Customizer card playlist upload (`data.music_url` -> both keys returned + frontend handles both with size/type validation & loading state), installed `ffmpeg` in Docker image (`Dockerfile`), and bypassed `{ cache: 'no-store' }` Service Worker interception (`sw.js`) & Express `Cache-Control: no-store` headers for `/uploads/*` and `Range` media requests.
- **Spotify & Apple Music Attribution Hyperlinks (#3):** Updated `MusicWidget` login hint so **Spotify** (`https://open.spotify.com`) and **Apple Music** (`https://music.apple.com`) render as clickable hyperlinks (`rel="noopener noreferrer"`), and added `<audio onError>` status feedback.

### Dynamic Legal Policies & Mandatory Acceptance Gate
- Added [legalService.ts](backend/src/services/legalService.ts) and `GET /api/legal/documents` generating Terms & Conditions and Privacy Policy documents dynamically from instance branding, Public Site URL, operator name, contact email, jurisdiction, minimum age, backup settings, active third-party integrations, and optional custom addenda.
- Added `/terms` and `/privacy` routes, footer navigation links, registration acceptance checkbox + inline preview modal, and non-dismissible `TermsAcceptanceGate` overlay on next login/visit for existing users (with **Decline & Log Out** returning the user cleanly to `/` as a guest).
- Added backend middleware enforcement (`403 TERMS_ACCEPTANCE_REQUIRED` across protected routes except `/api/auth/me`, `/api/auth/accept-terms`, `/api/auth/logout`) and Admin controls + **Publish New Policy Version & Re-Prompt Users** (`POST /api/admin/legal/bump-version`).

### Security Hardening & Optimizations
- Removed hardcoded fallback `JWT_SECRET` (auto-generates persistent 64-byte hex secret in `DATA_DIR/.jwt_secret`), unified signing verification across routes, removed `?token=` query string auth everywhere (including backup downloads), and enforced `is_disabled` checks in JWT middleware, passkey logins, and `/uploads/*`.
- Added strict HTML/CSS/URL XSS sanitization (`sanitizeHtml`, `sanitizeCss`, `isSafeUrl`) across HTML cards, custom CSS, Markdown rendering, notifications, and email HTML templates.
- Required password or current TOTP code when disabling TOTP 2FA (`POST /api/mfa/totp/disable` + Account Settings modal), added TTL cleanup for WebAuthn challenges and rate limiters on auth endpoints, hardened backup archive restores against tar-slip/symlink attacks, added SSRF validation on external integration requests, and restricted uploads to strict image/audio MIME + extensions.
- Added SQLite migration v14 (`terms_accepted_version`, `terms_accepted_at`, `anchor_type`, `anchor_id`, plus 10 performance indexes), fixed legacy `ALTER TABLE` ordering for fresh databases, eliminated `2N`/`N+1` message & guestbook reaction queries, deduplicated `<NotificationDropdown />`, paused polling in background tabs, fixed group chat poll form overwrites/scroll hijacks, and switched cropped group avatars to `/api/nook/upload/group-avatar`.

### Theme Engine Overhaul & Dual-Anchor Sticker Studio
- Fixed variable naming bugs and hardcoded `!important` rules across 10 themes in `themeEngine.css` plus added `.theme-seasonal-winter`; enhanced all 23 themes (preserving Win9X intact) with atmospheric gradient backdrops, distinct typography (`Fredoka`, `Space Grotesk`, `Playfair Display`, `JetBrains Mono`, `VT323`, `Press Start 2P`, `Outfit`), styled headers/buttons, custom overlays (`synthwave`, `glassmorphism`, `frutiger-aero`, `coffee`), collapsible category shelves, dynamic Sound FX & Animation toggles, all 5 palette channel pickers, **Reset to Theme Defaults**, and **Style & Pop Overrides** (`borderRadius`, `glassBlur`, `glowIntensity`, `bgPattern`, `fontOverride`).
- Rewrote `StickerCanvas` & `VisualStickerStudioModal` with dual anchoring (`card` pinning via `[data-sticker-anchor]` + `ResizeObserver`/`MutationObserver`, plus `container` free-canvas mode), pointer capture, grab-offset tracking, narrow-screen proportional scaling, Desktop/Tablet/Mobile viewport preview switching, on-canvas resize/rotate/delete handles, Undo/Redo, Z-order, direct sticker upload, and keyboard shortcuts.

---

## [3.3.2] and Earlier
- See [GitHub Releases](https://github.com/TylerHats/WebNook/releases) for v3.0.0 – v3.3.2 release notes.

