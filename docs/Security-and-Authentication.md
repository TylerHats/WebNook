# Security & Authentication

WebNook is designed for private friend-group and community self-hosting with layered defense-in-depth protections.

## Authentication, Sessions & Recovery

- **HttpOnly Cookie Sessions & Server-Side Revocation:** Logins and registrations mint `HttpOnly`, `SameSite=Lax` JWT session cookies (`HS256`, backed by a persistent 64-byte secret in `DATA_DIR/.jwt_secret`) without exposing raw tokens to client JavaScript. Every login records a unique `jti` in `user_sessions` and checks per-user `token_version`. Users can view and revoke individual devices under **Account → Active Sessions & Devices**, immediately invalidating revoked cookies and disconnecting targeted SSE streams (`/api/events`).
- **CSRF & Content Security Policy (CSP):** Mutating API requests authenticated via cookies enforce strict `Origin` / `Referer` matching against allowed origins, and global `Content-Security-Policy` headers restrict `script-src 'self'` (zero inline script execution) and whitelist trusted embed origins only.
- **Passkeys (WebAuthn / FIDO2):** Hardware keys and platform biometrics (`FaceID`, `TouchID`, `Windows Hello`) authenticate against configured `RP_ID` / `ORIGIN` or validated forwarded host headers, with bounded challenge TTL expiry (5 minutes). Registering or removing a passkey requires current password (and active TOTP if enabled) re-authentication.
- **TOTP 2FA:** Configure authenticator codes under **Account Settings**. Rotating an existing secret or disabling TOTP 2FA (`POST /api/mfa/totp/disable`) requires **both** the account password and a valid current 6-digit authenticator code.
- **Invite-Only Registration & Passwords:** Admins can require single-use, capped, or unlimited (`max_uses = 0`) invite codes during registration and configure SMTP-backed self-service password resets (`/forgot-password`, `/reset-password?token=...`).

## Hardening Controls

- **AST CSS Sandbox & HTML/URL Sanitization:** User-supplied custom CSS is parsed and rewritten using a `css-tree` AST sandbox scoped under `.nook-user-scope`, preserving safe custom properties (`--*` / `var()`) while blocking `@import`, `position: fixed`/`var()`, root/sibling selector escapes, and untrusted `url()` targets. Custom HTML cards, Markdown links/images, music embed URLs, notifications, and HTML emails are strictly sanitized (`sanitize-html`, DOMPurify, `isSafeUrl`, `escapeHtml`).
- **Upload Magic-Byte Validation & Fail-Closed Media ACLs:** Media pipelines stage files with MIME-derived extensions, inspect file magic bytes (rejecting disguised HTML/scripts), limit concurrent `ffmpeg` jobs with timeouts, track uploads in an indexed `uploads` registry, and enforce owner/accepted-friend ACLs on `/uploads/:filename` (failing closed for unindexed disk files).
- **SSRF, Tar-Slip, Role Guards & Non-Root Runtime:** External integration requests enforce IPv4/IPv6 private-network DNS checks, timeout limits, and redirect bounds. `.tar.gz` restores inspect entries with strict `tar.Parser` to block traversal, symlinks, and missing `webnook.db`, and perform atomic DB replacement outside open transactions. Sole administrators cannot self-demote or delete their accounts, and Docker containers run unprivileged as `node` (`uid 1000`).

