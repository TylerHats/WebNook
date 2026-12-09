import { Response } from 'express';
import { query } from '../db/connection';

const MAX_CONNECTIONS_PER_USER = 10;
const HEARTBEAT_INTERVAL_MS = 25000;

interface ClientEntry {
  res: Response;
  heartbeat: NodeJS.Timeout;
  jti: string;
  expiresAtMs: number;
}

const clientsByUserId = new Map<number, Set<ClientEntry>>();

function writeSseFrame(res: Response, event: string, data: any) {
  if (res.writableEnded || res.destroyed) return;
  try {
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    res.write(`event: ${event}\ndata: ${payload}\n\n`);
  } catch {
    // Ignore broken pipe; close listener cleans up entry
  }
}

export function registerSseClient(userId: number, jti: string, expiresAtMs: number, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  let userSet = clientsByUserId.get(userId);
  if (!userSet) {
    userSet = new Set();
    clientsByUserId.set(userId, userSet);
  }

  // Cap concurrent SSE connections per user by closing the oldest
  while (userSet.size >= MAX_CONNECTIONS_PER_USER) {
    const oldest = userSet.values().next().value as ClientEntry | undefined;
    if (!oldest) break;
    clearInterval(oldest.heartbeat);
    userSet.delete(oldest);
    try { oldest.res.end(); } catch {}
  }

  let entry!: ClientEntry;
  const cleanup = () => {
    if (entry) {
      clearInterval(entry.heartbeat);
    }
    const set = clientsByUserId.get(userId);
    if (set && entry) {
      set.delete(entry);
      if (set.size === 0) {
        clientsByUserId.delete(userId);
      }
    }
  };

  const heartbeat = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      cleanup();
      return;
    }
    if (expiresAtMs > 0 && Date.now() >= expiresAtMs) {
      writeSseFrame(res, 'session:revoked', { revoked: true, expired: true });
      try { res.end(); } catch {}
      cleanup();
      return;
    }
    try {
      res.write(': ping\n\n');
    } catch {
      cleanup();
    }
  }, HEARTBEAT_INTERVAL_MS);
  if (typeof heartbeat.unref === 'function') {
    heartbeat.unref();
  }

  entry = { res, heartbeat, jti, expiresAtMs };
  userSet.add(entry);

  res.on('close', cleanup);
  res.on('error', cleanup);

  writeSseFrame(res, 'connected', { ok: true, userId });
}

export function emitToUser(userId: number, event: string, data: any): void {
  const userSet = clientsByUserId.get(userId);
  if (!userSet || userSet.size === 0) return;

  for (const entry of userSet) {
    writeSseFrame(entry.res, event, data);
  }
}

export function emitToUsers(userIds: number[], event: string, data: any): void {
  const uniqueIds = new Set(userIds);
  for (const uid of uniqueIds) {
    emitToUser(uid, event, data);
  }
}

export function disconnectUserSessions(userId: number): void {
  const userSet = clientsByUserId.get(userId);
  if (!userSet) return;
  for (const entry of Array.from(userSet)) {
    clearInterval(entry.heartbeat);
    try {
      writeSseFrame(entry.res, 'session:revoked', { revoked: true });
      entry.res.end();
    } catch {}
  }
  clientsByUserId.delete(userId);
}

export function disconnectSessionByJti(userId: number, jti: string): void {
  if (!jti) return;
  const userSet = clientsByUserId.get(userId);
  if (!userSet) return;
  for (const entry of Array.from(userSet)) {
    if (entry.jti === jti) {
      clearInterval(entry.heartbeat);
      userSet.delete(entry);
      try {
        writeSseFrame(entry.res, 'session:revoked', { revoked: true });
        entry.res.end();
      } catch {}
    }
  }
  if (userSet.size === 0) {
    clientsByUserId.delete(userId);
  }
}

export function disconnectOtherUserSessions(userId: number, exceptJti?: string): void {
  if (!exceptJti) {
    disconnectUserSessions(userId);
    return;
  }
  const userSet = clientsByUserId.get(userId);
  if (!userSet) return;
  for (const entry of Array.from(userSet)) {
    if (entry.jti !== exceptJti) {
      clearInterval(entry.heartbeat);
      userSet.delete(entry);
      try {
        writeSseFrame(entry.res, 'session:revoked', { revoked: true });
        entry.res.end();
      } catch {}
    }
  }
  if (userSet.size === 0) {
    clientsByUserId.delete(userId);
  }
}

export function disconnectAllClients(): void {
  for (const userSet of clientsByUserId.values()) {
    for (const entry of Array.from(userSet)) {
      clearInterval(entry.heartbeat);
      try {
        writeSseFrame(entry.res, 'session:revoked', { revoked: true, reason: 'restore' });
        entry.res.end();
      } catch {}
    }
  }
  clientsByUserId.clear();
}

export async function emitToAcceptedFriends(
  userId: number,
  event: string,
  data: any,
  includeSelf = true
): Promise<void> {
  try {
    const rows = await query<{ friend_id: number }>(
      `SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END as friend_id
       FROM friends
       WHERE status = 'accepted' AND (user_id = ? OR friend_id = ?)`,
      [userId, userId, userId]
    );
    const recipients = rows.map(r => r.friend_id);
    if (includeSelf) {
      recipients.push(userId);
    }
    emitToUsers(recipients, event, data);
  } catch (err) {
    console.error('[RealtimeService] Failed to emit to accepted friends:', err);
  }
}
