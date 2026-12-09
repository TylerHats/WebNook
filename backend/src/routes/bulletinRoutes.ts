import { Router, Response } from 'express';
import { execute, query, queryOne } from '../db/connection';
import { authenticateToken, AuthenticatedRequest } from '../middleware/authMiddleware';
import { getCachedSettingsSync } from '../services/settingsCache';
import { emitToAcceptedFriends } from '../services/realtimeService';
import { recordActivityEvent } from '../services/activityService';
import { createNotification } from './notificationRoutes';
import { createRateLimiter } from '../utils/security';

const router = Router();
const ALLOWED_DURATIONS = new Set([24, 72, 168, 240]);
const bulletinLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many bulletin posts or replies. Please slow down.'
});

router.use(authenticateToken as any, (req, res, next) => {
  if (!getCachedSettingsSync().module_bulletins_enabled) {
    return res.status(403).json({ error: 'Friend Bulletins module is disabled by the site administrator.' });
  }
  return next();
});

async function canViewBulletin(visitorId: number, visitorRole: string, authorId: number, visibility: string): Promise<boolean> {
  if (visitorId === authorId || visitorRole === 'admin') return true;
  if (visibility === 'public') return true;
  const friend = await queryOne<{ id: number }>(
    `SELECT id FROM friends WHERE status = 'accepted' AND ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))`,
    [visitorId, authorId, authorId, visitorId]
  );
  return !!friend;
}

// List active bulletins from self and accepted friends (cursor-paginated)
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const nowIso = new Date().toISOString();
    const limitParam = parseInt(String(req.query.limit || '25'), 10);
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, limitParam)) : 25;
    const rawBefore = req.query.before_id !== undefined ? String(req.query.before_id).trim() : '';
    const beforeId = rawBefore !== '' && /^\d+$/.test(rawBefore) && Number(rawBefore) > 0 ? Number(rawBefore) : null;

    const beforeClause = beforeId !== null ? ' AND b.id < ?' : '';
    const params: any[] = [nowIso, userId, userId, userId, userId];
    if (beforeId !== null) params.push(beforeId);
    params.push(limit + 1);

    const rows = await query<any>(
      `SELECT b.*, u.username, u.display_name, u.avatar_url,
              (SELECT COUNT(*) FROM bulletin_replies br WHERE br.bulletin_id = b.id) as reply_count
       FROM bulletins b
       JOIN users u ON u.id = b.user_id
       WHERE b.expires_at > ?
         AND u.is_disabled = 0
         AND u.role != 'system'
         AND (
           b.user_id = ?
           OR b.user_id IN (
             SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END
             FROM friends
             WHERE status = 'accepted' AND (user_id = ? OR friend_id = ?)
           )
         )${beforeClause}
       ORDER BY b.id DESC
       LIMIT ?`,
      params
    );

    const hasMore = rows.length > limit;
    const bulletins = hasMore ? rows.slice(0, limit) : rows;

    return res.json({
      bulletins,
      has_more: hasMore,
      next_before_id: bulletins.length > 0 ? bulletins[bulletins.length - 1].id : null
    });
  } catch (err) {
    console.error('Fetch bulletins error:', err);
    return res.status(500).json({ error: 'Failed to load bulletins' });
  }
});

// Get single bulletin and its replies
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bulletinId = Number(req.params.id);
    const nowIso = new Date().toISOString();
    const bulletin = await queryOne<any>(
      `SELECT b.*, u.username, u.display_name, u.avatar_url
       FROM bulletins b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ?
         AND u.is_disabled = 0
         AND (b.expires_at IS NULL OR b.expires_at = '' OR b.expires_at > ?)`,
      [bulletinId, nowIso]
    );
    if (!bulletin) {
      return res.status(404).json({ error: 'Bulletin not found or expired' });
    }

    const allowed = await canViewBulletin(req.user!.id, req.user!.role, bulletin.user_id, bulletin.visibility);
    if (!allowed) {
      return res.status(403).json({ error: 'You do not have access to this bulletin' });
    }

    const replies = await query<any>(
      `SELECT br.*, u.username, u.display_name, u.avatar_url
       FROM bulletin_replies br
       JOIN users u ON u.id = br.user_id
       WHERE br.bulletin_id = ? AND u.is_disabled = 0
       ORDER BY br.created_at ASC, br.id ASC
       LIMIT 200`,
      [bulletinId]
    );

    return res.json({ bulletin, replies });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch bulletin' });
  }
});

// Post a new Friend Bulletin
router.post('/', bulletinLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const subject = String(req.body?.subject || '').trim();
    const body = String(req.body?.body || '').trim();
    const mood = String(req.body?.mood || '').trim().slice(0, 40);
    const rawHours = Number(req.body?.duration_hours || 72);
    const durationHours = ALLOWED_DURATIONS.has(rawHours) ? rawHours : 72;
    const visibility = req.body?.visibility === 'public' ? 'public' : 'friends';

    if (!subject || subject.length > 120) {
      return res.status(400).json({ error: 'Subject is required and must be 120 characters or fewer' });
    }
    if (!body || body.length > 4000) {
      return res.status(400).json({ error: 'Bulletin message is required and must be 4000 characters or fewer' });
    }

    const expiresAt = new Date(Date.now() + durationHours * 3600 * 1000).toISOString();
    const resInsert = await execute(
      'INSERT INTO bulletins (user_id, subject, body, mood, visibility, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, subject, body, mood, visibility, expiresAt]
    );

    const created = await queryOne<any>(
      `SELECT b.*, u.username, u.display_name, u.avatar_url, 0 as reply_count
       FROM bulletins b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ?`,
      [resInsert.lastID]
    );

    emitToAcceptedFriends(userId, 'bulletin:new', { bulletin: created }).catch(() => {});
    recordActivityEvent(userId, 'bulletin_post', `posted a bulletin: "${subject}"`, {
      bulletin_id: resInsert.lastID,
      subject,
      mood
    }).catch(() => {});

    return res.json({ message: 'Bulletin posted!', bulletin: created });
  } catch (err) {
    console.error('Create bulletin error:', err);
    return res.status(500).json({ error: 'Failed to post bulletin' });
  }
});

// Reply to a bulletin
router.post('/:id/replies', bulletinLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bulletinId = Number(req.params.id);
    const content = String(req.body?.content || '').trim();
    if (!content || content.length > 1500) {
      return res.status(400).json({ error: 'Reply content is required (max 1500 characters)' });
    }

    const bulletin = await queryOne<any>(
      `SELECT b.*
       FROM bulletins b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ? AND u.is_disabled = 0`,
      [bulletinId]
    );
    if (!bulletin) {
      return res.status(404).json({ error: 'Bulletin not found' });
    }
    if (bulletin.expires_at && bulletin.expires_at <= new Date().toISOString()) {
      return res.status(400).json({ error: 'This bulletin has expired' });
    }

    const allowed = await canViewBulletin(req.user!.id, req.user!.role, bulletin.user_id, bulletin.visibility);
    if (!allowed) {
      return res.status(403).json({ error: 'You cannot reply to this bulletin' });
    }

    const resInsert = await execute(
      'INSERT INTO bulletin_replies (bulletin_id, user_id, content) VALUES (?, ?, ?)',
      [bulletinId, req.user!.id, content]
    );

    const reply = await queryOne<any>(
      `SELECT br.*, u.username, u.display_name, u.avatar_url
       FROM bulletin_replies br
       JOIN users u ON u.id = br.user_id
       WHERE br.id = ?`,
      [resInsert.lastID]
    );

    if (bulletin.user_id !== req.user!.id) {
      await createNotification(
        bulletin.user_id,
        'system',
        req.user!.id,
        `New Reply on "${bulletin.subject}"`,
        `@${req.user!.username} replied to your bulletin: ${content.slice(0, 80)}`,
        `/bulletins?id=${bulletinId}`,
        'View Bulletin'
      );
    }

    return res.json({ message: 'Reply posted!', reply });
  } catch {
    return res.status(500).json({ error: 'Failed to post reply' });
  }
});

// Delete a bulletin (author or admin)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bulletinId = Number(req.params.id);
    const bulletin = await queryOne<any>('SELECT user_id FROM bulletins WHERE id = ?', [bulletinId]);
    if (!bulletin) {
      return res.status(404).json({ error: 'Bulletin not found' });
    }
    if (bulletin.user_id !== req.user!.id && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this bulletin' });
    }

    await execute('DELETE FROM bulletins WHERE id = ?', [bulletinId]);
    return res.json({ message: 'Bulletin deleted' });
  } catch {
    return res.status(500).json({ error: 'Failed to delete bulletin' });
  }
});

export default router;
