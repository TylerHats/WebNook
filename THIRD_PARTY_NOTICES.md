# Third-Party Notices

**WebNook** Docker images and builds include the following third-party open-source software:

## Container System Binaries
- **FFmpeg** (Alpine Linux `ffmpeg` package): Licensed under GPL-2.0+/GPL-3.0+ (no nonfree components). Corresponding source packages are distributed by Alpine Linux (`https://pkgs.alpinelinux.org/packages?name=ffmpeg`).
- **Node.js 26 LTS** (`node:26-alpine`): MIT License (and bundled component licenses in `/usr/local/share/doc/node`).

## Key Application Dependencies
- Backend and frontend npm dependencies are predominantly licensed under **MIT**, **Apache-2.0**, **ISC**, **BSD-2-Clause**, and **BSD-3-Clause** (with `dompurify` used under its `Apache-2.0` option and build-time `lightningcss` under `MPL-2.0`).
- Full dependency license metadata is tracked in `backend/package-lock.json` and `frontend/package-lock.json`.
