import { queryOne, execute } from '../db/connection';
import { createBackupArchiveInternal } from '../routes/adminRoutes';

let schedulerInterval: NodeJS.Timeout | null = null;
let housekeepingInterval: NodeJS.Timeout | null = null;
let backupInProgress = false;

export async function runHousekeepingCleanup() {
  try {
    const nowIso = new Date().toISOString();
    await execute(
      "DELETE FROM bulletins WHERE expires_at IS NOT NULL AND expires_at != '' AND expires_at < ?",
      [nowIso]
    );
    await execute(
      "DELETE FROM activity_events WHERE created_at < datetime('now', '-90 days')"
    );
    await execute(
      "DELETE FROM user_sessions WHERE expires_at < datetime('now', '-14 days') OR (revoked_at IS NOT NULL AND revoked_at < datetime('now', '-14 days'))"
    );
  } catch (err) {
    console.error('[Housekeeping Error] Failed periodic cleanup:', err);
  }
}

export function initBackupScheduler() {
  console.log('[Backup Scheduler] Initializing automated backup daemon...');

  // Run check every 10 minutes
  schedulerInterval = setInterval(checkAndExecuteScheduledBackup, 10 * 60 * 1000);
  if (typeof schedulerInterval.unref === 'function') {
    schedulerInterval.unref();
  }

  // Also run an initial check 15s after server startup
  const startupTimer = setTimeout(checkAndExecuteScheduledBackup, 15000);
  if (typeof startupTimer.unref === 'function') {
    startupTimer.unref();
  }

  // Run periodic database housekeeping every 6 hours (and once 30s after startup)
  housekeepingInterval = setInterval(runHousekeepingCleanup, 6 * 60 * 60 * 1000);
  if (typeof housekeepingInterval.unref === 'function') {
    housekeepingInterval.unref();
  }
  const startupHousekeeping = setTimeout(runHousekeepingCleanup, 30000);
  if (typeof startupHousekeeping.unref === 'function') {
    startupHousekeeping.unref();
  }
}

export async function checkAndExecuteScheduledBackup() {
  if (backupInProgress) return;
  backupInProgress = true;
  try {
    const enabledRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "auto_backup_enabled"');
    if (enabledRow?.value !== 'true') return;

    const intervalRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "auto_backup_interval"');
    const intervalType = intervalRow?.value || 'daily'; // 'hourly', 'daily', 'weekly'

    const lastBackupRow = await queryOne<any>('SELECT value FROM system_settings WHERE key = "last_auto_backup_at"');
    const parsedLast = lastBackupRow?.value ? new Date(lastBackupRow.value).getTime() : 0;
    const lastBackupTime = Number.isFinite(parsedLast) ? parsedLast : 0;
    const now = Date.now();

    let intervalMs = 24 * 60 * 60 * 1000; // Daily default
    if (intervalType === 'hourly') {
      intervalMs = 60 * 60 * 1000;
    } else if (intervalType === 'weekly') {
      intervalMs = 7 * 24 * 60 * 60 * 1000;
    }

    if (now - lastBackupTime >= intervalMs) {
      console.log(`[Backup Scheduler] Auto backup is due (${intervalType} schedule). Executing backup...`);
      const backup = await createBackupArchiveInternal();
      await execute('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)', ['last_auto_backup_at', new Date().toISOString()]);
      console.log(`[Backup Scheduler] Automated backup completed successfully: ${backup.filename}`);
    }
  } catch (err) {
    console.error('[Backup Scheduler Error] Failed to execute scheduled backup:', err);
  } finally {
    backupInProgress = false;
  }
}
