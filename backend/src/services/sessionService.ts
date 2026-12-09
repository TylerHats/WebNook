import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request, Response } from 'express';
import { execute, query, queryOne } from '../db/connection';
import { getJwtSecret, isHttpsRequest, parseCookies } from '../utils/security';
import { disconnectOtherUserSessions, disconnectSessionByJti, disconnectUserSessions } from './realtimeService';

export const JWT_SECRET = getJwtSecret();
const SESSION_DURATION_MS = 7 * 86400 * 1000;
const LAST_SEEN_DEBOUNCE_MS = 5 * 60 * 1000;

const lastSeenTouchCache = new Map<string, number>();

const lastSeenSweeper = setInterval(() => {
  const cutoff = Date.now() - LAST_SEEN_DEBOUNCE_MS;
  for (const [key, ts] of lastSeenTouchCache.entries()) {
    if (ts < cutoff) {
      lastSeenTouchCache.delete(key);
    }
  }
}, 10 * 60 * 1000);
if (typeof lastSeenSweeper.unref === 'function') {
  lastSeenSweeper.unref();
}

export function clearLastSeenCache(): void {
  lastSeenTouchCache.clear();
}

export interface SessionJwtPayload {
  id: number;
  username: string;
  email: string;
  role: string;
  jti: string;
  tv: number;
}

export interface ValidatedSessionUser {
  id: number;
  username: string;
  email: string;
  role: string;
  is_disabled: number;
  disabled_reason: string;
  terms_accepted_version: string;
  token_version: number;
  jti: string;
  expires_at: string;
}

function getClientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 64);
}

function getUserAgent(req: Request): string {
  return String(req.headers['user-agent'] || '').slice(0, 255);
}

function touchSessionLastSeen(jti: string): void {
  const now = Date.now();
  const prev = lastSeenTouchCache.get(jti);
  if (prev && now - prev < LAST_SEEN_DEBOUNCE_MS) {
    return;
  }
  if (lastSeenTouchCache.size > 2000) {
    for (const [key, ts] of lastSeenTouchCache.entries()) {
      if (now - ts > LAST_SEEN_DEBOUNCE_MS) {
        lastSeenTouchCache.delete(key);
      }
    }
  }
  lastSeenTouchCache.set(jti, now);
  execute('UPDATE user_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE jti = ?', [jti]).catch(() => {});
}

export function extractRequestToken(req: Request): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.token) {
    return cookies.token;
  }
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const val = authHeader.slice(7).trim();
    if (val) return val;
  }
  return undefined;
}

export async function issueSessionCookie(
  req: Request,
  res: Response,
  user: { id: number; username: string; email: string; role: string; token_version?: number }
): Promise<string> {
  const jti = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();
  const tokenVersion = user.token_version && user.token_version > 0 ? user.token_version : 1;

  await execute(
    `DELETE FROM user_sessions
     WHERE user_id = ? AND (expires_at <= ? OR (revoked_at IS NOT NULL AND revoked_at < datetime('now', '-7 days')))`,
    [user.id, nowIso]
  ).catch(() => {});

  await execute(
    `INSERT INTO user_sessions (jti, user_id, user_agent, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [jti, user.id, getUserAgent(req), getClientIp(req), expiresAt]
  );

  const payload: SessionJwtPayload = {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    jti,
    tv: tokenVersion
  };

  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_MS,
    secure: isHttpsRequest(req)
  });

  return jti;
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isHttpsRequest(req)
  });
}

export async function revokeSessionByJti(jti: string, userId?: number): Promise<boolean> {
  if (!jti) return false;
  let targetUserId = userId;
  if (targetUserId === undefined) {
    const existing = await queryOne<{ user_id: number }>('SELECT user_id FROM user_sessions WHERE jti = ?', [jti]);
    targetUserId = existing?.user_id;
  }

  const result = userId !== undefined
    ? await execute(
        'UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE jti = ? AND user_id = ? AND revoked_at IS NULL',
        [jti, userId]
      )
    : await execute(
        'UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE jti = ? AND revoked_at IS NULL',
        [jti]
      );
  lastSeenTouchCache.delete(jti);
  if (result.changes > 0 && targetUserId !== undefined) {
    disconnectSessionByJti(targetUserId, jti);
  }
  return result.changes > 0;
}

export async function revokeAllUserSessions(userId: number, exceptJti?: string): Promise<void> {
  if (exceptJti) {
    await execute(
      'UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND jti != ? AND revoked_at IS NULL',
      [userId, exceptJti]
    );
    disconnectOtherUserSessions(userId, exceptJti);
    return;
  }

  await execute(
    'UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL',
    [userId]
  );
  await execute(
    'UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
    [userId]
  );
  disconnectUserSessions(userId);
}

export async function listActiveUserSessions(userId: number, currentJti?: string): Promise<any[]> {
  const nowIso = new Date().toISOString();
  const rows = await query<any>(
    `SELECT jti, user_agent, ip_address, created_at, last_seen_at, expires_at
     FROM user_sessions
     WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
     ORDER BY last_seen_at DESC, created_at DESC`,
    [userId, nowIso]
  );
  return rows.map(r => ({
    ...r,
    is_current: currentJti ? r.jti === currentJti : false
  }));
}

export async function validateTokenAndSession(token: string): Promise<ValidatedSessionUser | null> {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as Partial<SessionJwtPayload>;
    if (!decoded || typeof decoded.id !== 'number' || !decoded.jti || typeof decoded.tv !== 'number') {
      return null;
    }

    const nowIso = new Date().toISOString();
    const row = await queryOne<ValidatedSessionUser>(
      `SELECT u.id, u.username, u.email, u.role, u.is_disabled, u.disabled_reason,
              u.terms_accepted_version, COALESCE(u.token_version, 1) as token_version,
              s.jti, s.expires_at
       FROM users u
       JOIN user_sessions s ON s.user_id = u.id
       WHERE u.id = ?
         AND s.jti = ?
         AND s.revoked_at IS NULL
         AND s.expires_at > ?
         AND COALESCE(u.token_version, 1) = ?`,
      [decoded.id, decoded.jti, nowIso, decoded.tv]
    );

    if (!row) return null;
    touchSessionLastSeen(row.jti);
    return row;
  } catch {
    return null;
  }
}
