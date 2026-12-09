import { Router, Response } from 'express';
import { query } from '../db/connection';
import { authenticateToken, AuthenticatedRequest } from '../middleware/authMiddleware';
import { getCachedSettingsSync } from '../services/settingsCache';

const router = Router();

router.use(authenticateToken as any, (req, res, next) => {
  if (!getCachedSettingsSync().module_activity_feed_enabled) {
    return res.status(403).json({ error: 'Home Activity Feed module is disabled by the site administrator.' });
  }
  return next();
});

// Fetch friend-circle activity feed (cursor-paginated)
router.get('/feed', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const limitParam = parseInt(String(req.query.limit || '30'), 10);
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, limitParam)) : 30;
    const rawBefore = req.query.before_id !== undefined ? String(req.query.before_id).trim() : '';
    const beforeId = rawBefore !== '' && /^\d+$/.test(rawBefore) && Number(rawBefore) > 0 ? Number(rawBefore) : null;

    const beforeClause = beforeId !== null ? ' AND ae.id < ?' : '';
    const params: any[] = [userId, userId, userId, userId];
    if (beforeId !== null) params.push(beforeId);
    params.push(limit + 1);

    const rows = await query<any>(
      `SELECT ae.id, ae.user_id, ae.event_type, ae.summary, ae.metadata_json, ae.visibility, ae.created_at,
              u.username, u.display_name, u.avatar_url
       FROM activity_events ae
       JOIN users u ON u.id = ae.user_id
       WHERE u.is_disabled = 0
         AND u.role != 'system'
         AND (
           ae.user_id = ?
           OR ae.user_id IN (
             SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END
             FROM friends
             WHERE status = 'accepted' AND (user_id = ? OR friend_id = ?)
           )
         )${beforeClause}
       ORDER BY ae.id DESC
       LIMIT ?`,
      params
    );

    const hasMore = rows.length > limit;
    const slice = hasMore ? rows.slice(0, limit) : rows;
    const events = slice.map(r => {
      let metadata = {};
      try {
        metadata = JSON.parse(r.metadata_json || '{}');
      } catch {}
      return {
        id: r.id,
        user_id: r.user_id,
        event_type: r.event_type,
        summary: r.summary,
        metadata,
        visibility: r.visibility,
        created_at: r.created_at,
        username: r.username,
        display_name: r.display_name,
        avatar_url: r.avatar_url
      };
    });

    return res.json({
      events,
      has_more: hasMore,
      next_before_id: events.length > 0 ? events[events.length - 1].id : null
    });
  } catch (err) {
    console.error('Fetch activity feed error:', err);
    return res.status(500).json({ error: 'Failed to load activity feed' });
  }
});

export default router;
