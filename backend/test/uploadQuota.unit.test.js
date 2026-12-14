'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeTempDataDirs } = require('./helpers');

const dirs = makeTempDataDirs('webnook-quota-');
process.env.DATA_DIR = dirs.dataDir;
process.env.UPLOADS_DIR = dirs.uploadsDir;

const { closeDatabase, execute } = require('../dist/db/connection');
const { runMigrations } = require('../dist/db/migrations');
const { refreshSettingsCache } = require('../dist/services/settingsCache');
const {
  commitUploadsWithinQuota,
  getUserQuotaStatus,
  QuotaExceededError,
  reserveQuotaBytes
} = require('../dist/services/uploadRegistry');

test('concurrent uploads cannot exceed hard storage cap across reserve + commit', async (t) => {
  await runMigrations();
  t.after(async () => {
    await closeDatabase();
  });

  const userRes = await execute(
    'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
    ['quotauser', 'quota@test.local', 'hash', 'user']
  );
  const userId = userRes.lastID;

  // 1 MiB quota with 0% over-provisioning => 1,048,576 bytes hard cap
  await execute("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('media_quota_mb', '1')");
  await execute("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('media_overprovision_pct', '0')");
  await refreshSettingsCache();

  const hardCap = 1024 * 1024;
  const estBytes = 250 * 1024;
  const expandedBytes = 400 * 1024;

  // Launch 6 parallel uploads: 4 fit in initial reservation (1000 KiB <= 1024 KiB),
  // then each expands to 400 KiB so at most 2 (800 KiB) may commit.
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, (_, idx) =>
      (async () => {
        let release = null;
        try {
          release = await reserveQuotaBytes(userId, estBytes);
          await new Promise((r) => setTimeout(r, 15));
          await commitUploadsWithinQuota(
            userId,
            [
              {
                filename: `parallel_${idx}.webp`,
                userId,
                kind: 'media',
                mimeType: 'image/webp',
                sizeBytes: expandedBytes,
                originalName: `parallel_${idx}.png`
              }
            ],
            release
          );
          release = null;
          return idx;
        } finally {
          if (release) release();
        }
      })()
    )
  );

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 2, `expected 2 uploads to fit, got ${fulfilled.length}`);
  assert.equal(rejected.length, 4);
  for (const r of rejected) {
    assert.ok(r.reason instanceof QuotaExceededError, `unexpected error: ${r.reason}`);
    assert.equal(r.reason.status, 413);
  }

  let status = await getUserQuotaStatus(userId);
  assert.equal(status.usedBytes, 2 * expandedBytes);
  assert.ok(status.usedBytes <= hardCap);

  // Verify rejected reservations were released cleanly so a 200 KiB upload now fits (800 + 200 = 1000 KiB).
  let releaseFollowup = await reserveQuotaBytes(userId, 200 * 1024);
  await commitUploadsWithinQuota(
    userId,
    [
      {
        filename: 'followup.webp',
        userId,
        kind: 'media',
        mimeType: 'image/webp',
        sizeBytes: 200 * 1024,
        originalName: 'followup.png'
      }
    ],
    releaseFollowup
  );

  status = await getUserQuotaStatus(userId);
  assert.equal(status.usedBytes, 1000 * 1024);
  assert.equal(status.fileCount, 3);

  // Multi-file atomic commit (main + poster totaling 50 KiB -> 1050 KiB > 1024 KiB) must reject both rows cleanly.
  let releaseMulti = await reserveQuotaBytes(userId, 24 * 1024);
  await assert.rejects(
    () =>
      commitUploadsWithinQuota(
        userId,
        [
          {
            filename: 'video.mp4',
            userId,
            kind: 'media',
            mimeType: 'video/mp4',
            sizeBytes: 24 * 1024
          },
          {
            filename: 'video_poster.webp',
            userId,
            kind: 'media_poster',
            mimeType: 'image/webp',
            sizeBytes: 26 * 1024
          }
        ],
        releaseMulti
      ),
    (err) => err instanceof QuotaExceededError
  );

  status = await getUserQuotaStatus(userId);
  assert.equal(status.usedBytes, 1000 * 1024);
  assert.equal(status.fileCount, 3);
});
