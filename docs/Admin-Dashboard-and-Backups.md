# Admin Dashboard, Branding & Backups

Administrators (`role === 'admin'`) can manage users, whitelabel branding, SMTP delivery, legal compliance, integrations, backups, and updates from `/admin`.

## Key Admin Tabs

- **Metrics & Announcements:** View user, Nook, message, and storage statistics, scan or clean up unreferenced/unindexed disk uploads (`Orphan Scanner`), broadcast system announcements, or reply directly in private Bug Reports threads (`type = 'bug_reports'`).
- **Users & Invites:**
  - Inspect user status and accepted legal policy version (`v1.0`, `Outdated`, `Pending`), toggle admin roles (with sole-admin self-demote/delete protection), disable accounts, trigger password resets, revoke all active user sessions immediately, or delete accounts cleanly while preserving shared group chat avatars.
  - Toggle **Invite-Only Registration** and generate expiring invite codes with custom labels, single-use/capped limits, or unlimited uses (`max_uses = 0`), plus copy invite links, revoke codes, or permanently delete them (`?hard=true`).
- **Config & Feature Modules:**
  - **Whitelabel Branding, Proxy Trust & Feature Toggles:** Customize **Application Name**, **Public Site URL**, validated/transcoded custom branding logo, **Reverse Proxy Trust** (`trust_proxy` with a live `/proxy-check` diagnostic probe), per-user **Media Storage Quota (MB)**, and **Storage Over-Provisioning Allowance (%)** (`media_overprovision_pct`, default `10%`, configurable `0–100%` — uploads entering the over-provisioning buffer succeed with red storage indicators and an over-quota warning, while uploads exceeding `quota × (1 + pct/100)` are blocked cleanly), plus toggles for optional **Friend Bulletins**, **Home Activity Feed**, and **Personal Media Library** modules.
  - **SMTP Mail Engine:** Configure host, port, credentials, sender address, customizable **Email Footer Text** (`smtp_footer_text`, defaults to `Powered by WebNook` or leave blank to hide), TLS mode, optional self-signed certificate allowance, and test email delivery.
  - **Password Complexity & Legal Policy Generators:** Configure password rules, operator/policy metadata, custom addenda, and policy version bumps.
  - **Atomic Backup & Restore Suite:** Create on-demand or scheduled `.tar.gz` backups with configurable retention limits containing `webnook.db`, custom branding, and uploads. Cookie-authenticated downloads stream directly without query tokens; restores validate archives with strict `tar` pre-scan checks, drain active DB handles, atomically swap `webnook.db`, disconnect active SSE clients, and run pending schema migrations cleanly.
  - **Factory Reset / Wipe:** Full reset confirmation returning a test instance back to the OOBE setup wizard.
- **Integrations:** Configure & test Spotify Client Credentials (Client ID & Client Secret — no OAuth callback URI needed), Steam Web API key, TMDB v3 API key, and Apple Music status.
- **Channel-Aware Async Self-Updater:** For bare-metal Git installs, select `stable`, `beta`, or `alpha` release channels, check semver/commit updates, and apply updates asynchronously (`202 Accepted`) with live status/log polling and automatic `git reset --hard` + asset rebuild rollback on failure. Docker deployments are gated against in-app self-updates and update cleanly by pulling the latest container image (`docker compose pull && docker compose up -d`).

