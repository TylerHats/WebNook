import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { resolveWithinRoots } from '../utils/fsGuard';

export const dataDir = process.env.DATA_DIR || path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const uploadsDir = process.env.UPLOADS_DIR || path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'webnook.db');
if (process.env.NODE_ENV !== 'production') {
  sqlite3.verbose();
}

let restoreInProgress = false;
let inFlightQueries = 0;
let txQueue: Promise<any> = Promise.resolve();

export function isRestoreInProgress(): boolean {
  return restoreInProgress;
}

function openDatabase(): sqlite3.Database {
  const instance = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Failed to connect to SQLite database:', err);
    } else {
      console.log(`Connected to SQLite database at: ${dbPath}`);
    }
  });

  // Enable WAL mode, foreign keys, and busy timeout for performance and data integrity
  instance.serialize(() => {
    instance.run('PRAGMA journal_mode = WAL;');
    instance.run('PRAGMA foreign_keys = ON;');
    instance.run('PRAGMA busy_timeout = 5000;');
  });

  return instance;
}

let db: sqlite3.Database = openDatabase();

// Helper for Async Queries
export const query = <T = any>(sql: string, params: any[] = []): Promise<T[]> => {
  inFlightQueries++;
  return new Promise<T[]>((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows as T[]);
    });
  }).finally(() => {
    inFlightQueries = Math.max(0, inFlightQueries - 1);
  });
};

export const queryOne = <T = any>(sql: string, params: any[] = []): Promise<T | null> => {
  inFlightQueries++;
  return new Promise<T | null>((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve((row as T) || null);
    });
  }).finally(() => {
    inFlightQueries = Math.max(0, inFlightQueries - 1);
  });
};

export const execute = (sql: string, params: any[] = []): Promise<{ lastID: number; changes: number }> => {
  inFlightQueries++;
  return new Promise<{ lastID: number; changes: number }>((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  }).finally(() => {
    inFlightQueries = Math.max(0, inFlightQueries - 1);
  });
};

export function runTransaction<T>(fn: () => Promise<T>): Promise<T> {
  const next = txQueue.then(async () => {
    await execute('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      await execute('COMMIT');
      return result;
    } catch (err) {
      try {
        await execute('ROLLBACK');
      } catch {}
      throw err;
    }
  });
  txQueue = next.catch(() => {});
  return next;
}

async function waitForInFlightQueries(timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (inFlightQueries > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

export async function closeDatabase(): Promise<void> {
  await waitForInFlightQueries(5000);
  try {
    await execute('PRAGMA wal_checkpoint(TRUNCATE)');
  } catch {}
  await waitForInFlightQueries(1000);

  await new Promise<void>((resolve, reject) => {
    db.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export async function reopenDatabase(): Promise<void> {
  db = openDatabase();
  await queryOne('SELECT 1');
}

/** Restores only ever stage candidate databases in the OS temp dir or the app data dir. */
function containedDbPath(candidate: string): string {
  const safePath = resolveWithinRoots(candidate, [os.tmpdir(), dataDir]);
  if (!safePath) {
    throw new Error('Database file is outside backup scope');
  }
  return safePath;
}

export async function validateSqliteFile(rawCandidatePath: string): Promise<void> {
  const candidatePath = containedDbPath(rawCandidatePath);
  if (!fs.existsSync(candidatePath)) {
    throw new Error('Database file does not exist');
  }
  const stat = fs.statSync(candidatePath);
  if (!stat.isFile() || stat.size < 100) {
    throw new Error('Database file is empty or too small to be a valid SQLite database');
  }

  const headerBuf = Buffer.alloc(16);
  const fd = fs.openSync(candidatePath, 'r');
  try {
    fs.readSync(fd, headerBuf, 0, 16, 0);
  } finally {
    fs.closeSync(fd);
  }

  if (headerBuf.toString('utf8') !== 'SQLite format 3\0') {
    throw new Error('File does not have a valid SQLite format 3 header');
  }

  await new Promise<void>((resolve, reject) => {
    const tempDb = new sqlite3.Database(candidatePath, sqlite3.OPEN_READONLY, (openErr) => {
      if (openErr) {
        return reject(new Error(`Cannot open candidate SQLite database: ${openErr.message}`));
      }
      tempDb.get('PRAGMA integrity_check;', (checkErr, row: any) => {
        const result = row?.integrity_check;
        tempDb.close((closeErr) => {
          if (checkErr) {
            return reject(new Error(`SQLite integrity check failed: ${checkErr.message}`));
          }
          if (result !== 'ok') {
            return reject(new Error(`SQLite integrity check failed: ${result || 'unknown error'}`));
          }
          if (closeErr) {
            return reject(closeErr);
          }
          resolve();
        });
      });
    });
  });
}

export async function replaceDatabaseFile(rawStagedDbPath: string): Promise<void> {
  const stagedDbPath = containedDbPath(rawStagedDbPath);
  if (restoreInProgress) {
    throw new Error('Another database restore is currently in progress');
  }
  restoreInProgress = true;

  const preRestorePath = `${dbPath}.pre-restore`;
  const tempTargetPath = `${dbPath}.restore.tmp`;

  try {
    // 1. Validate candidate SQLite file BEFORE touching the live database
    await validateSqliteFile(stagedDbPath);

    // 2. Cleanly close live SQLite handle after draining & checkpointing WAL
    await closeDatabase();

    // 3. Preserve previous DB inside rollback-protected block so any failure reopens DB
    try {
      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, preRestorePath);
      }
      for (const suffix of ['-wal', '-shm']) {
        const sidecar = `${dbPath}${suffix}`;
        if (fs.existsSync(sidecar)) {
          fs.unlinkSync(sidecar);
        }
      }

      fs.copyFileSync(stagedDbPath, tempTargetPath);
      fs.renameSync(tempTargetPath, dbPath);

      await reopenDatabase();

      if (fs.existsSync(preRestorePath)) {
        try { fs.unlinkSync(preRestorePath); } catch {}
      }
    } catch (swapErr) {
      // Attempt rollback to previous DB
      try {
        if (fs.existsSync(tempTargetPath)) {
          fs.unlinkSync(tempTargetPath);
        }
        for (const suffix of ['-wal', '-shm']) {
          const sidecar = `${dbPath}${suffix}`;
          if (fs.existsSync(sidecar)) {
            fs.unlinkSync(sidecar);
          }
        }
        if (fs.existsSync(preRestorePath)) {
          fs.copyFileSync(preRestorePath, dbPath);
          fs.unlinkSync(preRestorePath);
        }
        await reopenDatabase();
      } catch (rollbackErr) {
        console.error('CRITICAL: Failed to roll back database after restore failure:', rollbackErr);
      }
      throw swapErr;
    }
  } finally {
    restoreInProgress = false;
  }
}
