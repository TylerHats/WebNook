import { Router, Request, Response } from 'express';
import { execute, query, queryOne, runTransaction } from '../db/connection';
import { authenticateToken, AuthenticatedRequest, resolveOptionalAuthUser } from '../middleware/authMiddleware';
import { createNotification } from './notificationRoutes';
import { recordActivityEvent } from '../services/activityService';
import { createRateLimiter } from '../utils/security';

const router = Router();

const guestbookLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many guestbook comments posted. Please wait a few minutes.'
});

// Helper to verify whether a visitor can access a target Nook's guestbook
async function canAccessNookGuestbook(
  visitorId: number | null,
  visitorRole: string | null,
  owner: any,
  forPost = false
): Promise<{ allowed: boolean; status?: number; error?: string }> {
  if (!owner || owner.role === 'system') return { allowed: false, status: 404, error: 'Nook owner not found' };
  if (owner.is_disabled) return { allowed: false, status: 403, error: 'This account is disabled' };

  const nook = await queryOne<any>('SELECT visibility_nook, visibility_guestbook FROM nooks WHERE user_id = ?', [owner.id]);
  const nookVisibility = nook?.visibility_nook || 'private';
  const guestbookVisibility = nook?.visibility_guestbook || '';

  if (forPost && (guestbookVisibility === 'disabled' || guestbookVisibility === 'none') && visitorId !== owner.id) {
    return { allowed: false, status: 403, error: 'Guestbook signing is disabled for this Nook' };
  }

  if (visitorId && (visitorId === owner.id || visitorRole === 'admin')) {
    return { allowed: true };
  }

  if (guestbookVisibility === 'disabled' || guestbookVisibility === 'none') {
    return { allowed: false, status: 403, error: 'This Nook owner has disabled guestbook access' };
  }

  const isPublicNook = nookVisibility === 'public';
  const isGuestbookRestricted = guestbookVisibility === 'private' || guestbookVisibility === 'friends';

  if (isPublicNook && !isGuestbookRestricted) {
    return { allowed: true };
  }

  if (!visitorId) {
    return { allowed: false, status: 403, error: 'This guestbook belongs to a private Nook' };
  }

  const friendRow = await queryOne<any>(
    `SELECT id FROM friends WHERE status = 'accepted' AND ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))`,
    [visitorId, owner.id, owner.id, visitorId]
  );

  if (!friendRow) {
    return { allowed: false, status: 403, error: 'Only accepted friends can view or sign this private Nook guestbook' };
  }

  return { allowed: true };
}

// ======================== FRIEND REQUESTS & TOP FRIENDS ========================

// Get Friend List & Pending Requests
router.get('/friends', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    const friends = await query<any>(
      `SELECT f.id as friendship_id,
              (CASE WHEN f.user_id = ? THEN COALESCE(f.user_top_position, 0) ELSE COALESCE(f.friend_top_position, 0) END) as top_position,
              u.id, u.username, u.display_name, u.avatar_url, u.status_message, u.status_emoji
       FROM friends f
       JOIN users u ON (f.friend_id = u.id OR f.user_id = u.id) AND u.id != ?
       WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted' AND u.is_disabled = 0 AND u.role != 'system'
       ORDER BY top_position ASC, u.display_name ASC`,
      [userId, userId, userId, userId]
    );

    const incomingRequests = await query<any>(
      `SELECT f.id as request_id, u.id as user_id, u.username, u.display_name, u.avatar_url
       FROM friends f
       JOIN users u ON f.user_id = u.id
       WHERE f.friend_id = ? AND f.status = 'pending' AND u.is_disabled = 0 AND u.role != 'system'`,
      [userId]
    );

    const outgoingRequests = await query<any>(
      `SELECT f.id as request_id, u.id as user_id, u.username, u.display_name, u.avatar_url
       FROM friends f
       JOIN users u ON f.friend_id = u.id
       WHERE f.user_id = ? AND f.status = 'pending' AND u.is_disabled = 0 AND u.role != 'system'`,
      [userId]
    );

    return res.json({ friends, incomingRequests, outgoingRequests });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch friends' });
  }
});

// Send Friend Request
router.post('/friends/request', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { target_username } = req.body;

    if (!target_username) return res.status(400).json({ error: 'Target username is required' });

    const targetUser = await queryOne<any>("SELECT id FROM users WHERE username = ? AND role != 'system' AND is_disabled = 0", [String(target_username).trim().toLowerCase()]);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });
    if (targetUser.id === userId) return res.status(400).json({ error: 'You cannot send a friend request to yourself' });

    const txResult = await runTransaction(async () => {
      const existing = await queryOne<any>(
        'SELECT id, status FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
        [userId, targetUser.id, targetUser.id, userId]
      );

      if (existing) {
        if (existing.status === 'accepted') return { conflict: 'You are already friends' };
        return { conflict: 'A friend request is already pending between you two' };
      }

      await execute('INSERT INTO friends (user_id, friend_id, status) VALUES (?, ?, ?)', [userId, targetUser.id, 'pending']);
      return { conflict: null };
    });

    if (txResult.conflict) return res.status(400).json({ error: txResult.conflict });

    return res.json({ message: 'Friend request sent successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to send friend request' });
  }
});

// Accept or Decline Friend Request
router.post('/friends/respond', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { request_id, action } = req.body;

    if (!request_id || !action) return res.status(400).json({ error: 'Request ID and Action required' });

    const reqRow = await queryOne<any>(
      "SELECT * FROM friends WHERE id = ? AND friend_id = ? AND status = 'pending'",
      [request_id, userId]
    );
    if (!reqRow) return res.status(404).json({ error: 'Pending friend request not found' });

    if (action === 'accept') {
      await execute('UPDATE friends SET status = "accepted" WHERE id = ?', [request_id]);
      const requester = await queryOne<{ username: string }>('SELECT username FROM users WHERE id = ?', [reqRow.user_id]);
      if (requester) {
        recordActivityEvent(userId, 'friendship', `became friends with @${requester.username}`, {
          friend_user_id: reqRow.user_id,
          friend_username: requester.username
        }).catch(() => {});
      }
      return res.json({ message: 'Friend request accepted' });
    } else {
      await execute('DELETE FROM friends WHERE id = ?', [request_id]);
      return res.json({ message: 'Friend request declined' });
    }
  } catch {
    return res.status(500).json({ error: 'Failed to respond to friend request' });
  }
});

// Set Top 8 / Top 12 Friends Grid (Strictly per-user unidirectional)
router.put('/friends/top-grid', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { top_friends } = req.body;

    if (!Array.isArray(top_friends)) return res.status(400).json({ error: 'Array of top_friends expected' });

    await execute(
      `UPDATE friends
       SET user_top_position = (CASE WHEN user_id = ? THEN 0 ELSE user_top_position END),
           friend_top_position = (CASE WHEN friend_id = ? THEN 0 ELSE friend_top_position END),
           user_is_favorite = (CASE WHEN user_id = ? THEN 0 ELSE user_is_favorite END),
           friend_is_favorite = (CASE WHEN friend_id = ? THEN 0 ELSE friend_is_favorite END)
       WHERE user_id = ? OR friend_id = ?`,
      [userId, userId, userId, userId, userId, userId]
    );

    for (let i = 0; i < top_friends.length && i < 12; i++) {
      const friendId = top_friends[i];
      const position = i + 1;

      await execute(
        `UPDATE friends
         SET user_top_position = (CASE WHEN user_id = ? THEN ? ELSE user_top_position END),
             friend_top_position = (CASE WHEN friend_id = ? THEN ? ELSE friend_top_position END),
             user_is_favorite = (CASE WHEN user_id = ? THEN 1 ELSE user_is_favorite END),
             friend_is_favorite = (CASE WHEN friend_id = ? THEN 1 ELSE friend_is_favorite END)
         WHERE status = 'accepted' AND ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))`,
        [userId, position, userId, position, userId, userId, userId, friendId, friendId, userId]
      );
    }

    return res.json({ message: 'Top Friends grid updated successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to update Top Friends grid' });
  }
});

// ======================== GUESTBOOK ========================

// Get Guestbook entries for a user Nook (with batched reactions & privacy enforcement)
router.get('/guestbook/:username', async (req: Request, res: Response) => {
  try {
    const { username } = req.params;
    const owner = await queryOne<any>('SELECT id, role, is_disabled FROM users WHERE username = ?', [username.trim().toLowerCase()]);
    if (!owner || owner.role === 'system') return res.status(404).json({ error: 'Nook owner not found' });

    const visitor = await resolveOptionalAuthUser(req);
    const currentUserId = visitor ? visitor.id : null;
    const currentUserRole = visitor ? visitor.role : null;

    const access = await canAccessNookGuestbook(currentUserId, currentUserRole, owner);
    if (!access.allowed) {
      return res.status(access.status || 403).json({ error: access.error || 'Access denied' });
    }

    const limitParam = parseInt(String(req.query.limit || '50'), 10);
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(100, limitParam)) : 50;
    const offsetParam = parseInt(String(req.query.offset || '0'), 10);
    const offset = Number.isFinite(offsetParam) ? Math.max(0, offsetParam) : 0;

    const rawEntries = await query<any>(
      `SELECT g.id, g.content, g.status, g.created_at, u.username, u.display_name, u.avatar_url
       FROM guestbook_entries g
       JOIN users u ON g.author_user_id = u.id
       WHERE g.nook_user_id = ? AND g.status = 'approved' AND u.is_disabled = 0
       ORDER BY g.created_at DESC
       LIMIT ? OFFSET ?`,
      [owner.id, limit, offset]
    );

    const reactionsByEntry = new Map<number, Map<string, { emoji: string; count: number; user_reacted: boolean; users: string[] }>>();
    if (rawEntries.length > 0) {
      const entryIds = rawEntries.map(e => e.id);
      const placeholders = entryIds.map(() => '?').join(',');
      const reactionRows = await query<any>(
        `SELECT gr.entry_id, gr.emoji, gr.user_id, u.username
         FROM guestbook_reactions gr
         JOIN users u ON gr.user_id = u.id
         WHERE gr.entry_id IN (${placeholders}) AND u.is_disabled = 0
         ORDER BY gr.created_at ASC`,
        entryIds
      );

      for (const r of reactionRows) {
        let map = reactionsByEntry.get(r.entry_id);
        if (!map) {
          map = new Map();
          reactionsByEntry.set(r.entry_id, map);
        }
        if (!map.has(r.emoji)) {
          map.set(r.emoji, { emoji: r.emoji, count: 0, user_reacted: false, users: [] });
        }
        const item = map.get(r.emoji)!;
        item.count += 1;
        item.users.push(r.username);
        if (currentUserId && r.user_id === currentUserId) {
          item.user_reacted = true;
        }
      }
    }

    const entries = rawEntries.map(entry => ({
      ...entry,
      reactions: Array.from(reactionsByEntry.get(entry.id)?.values() || [])
    }));

    return res.json({ entries });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch guestbook' });
  }
});

// Post Guestbook Entry
router.post('/guestbook/:username', authenticateToken, guestbookLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const authorId = req.user!.id;
    const { username } = req.params;
    const { content } = req.body;

    const cleanContent = content ? String(content).trim() : '';
    if (!cleanContent) return res.status(400).json({ error: 'Comment content is required' });
    if (cleanContent.length > 2000) return res.status(400).json({ error: 'Comment content must be 2000 characters or fewer' });

    const owner = await queryOne<any>('SELECT id, username, role, is_disabled FROM users WHERE username = ?', [username.trim().toLowerCase()]);
    if (!owner || owner.role === 'system') return res.status(404).json({ error: 'Nook owner not found' });

    const access = await canAccessNookGuestbook(authorId, req.user!.role, owner, true);
    if (!access.allowed) {
      return res.status(access.status || 403).json({ error: access.error || 'Not allowed to sign this guestbook' });
    }

    const result = await execute(
      'INSERT INTO guestbook_entries (nook_user_id, author_user_id, content, status) VALUES (?, ?, ?, ?)',
      [owner.id, authorId, cleanContent, 'approved']
    );

    if (owner.id !== authorId) {
      await createNotification(
        owner.id,
        'guestbook',
        authorId,
        'New Guestbook Note 📝',
        `@${req.user!.username} left a note on your Nook guestbook!`,
        `/nook/${owner.username}`
      );
      recordActivityEvent(authorId, 'guestbook_sign', `signed @${owner.username}'s guestbook`, {
        target_username: owner.username
      }).catch(() => {});
    }

    return res.json({
      message: 'Guestbook entry posted successfully',
      entry_id: result.lastID
    });
  } catch {
    return res.status(500).json({ error: 'Failed to post guestbook entry' });
  }
});

// Toggle Reaction on Guestbook Entry (Only Nook Owner)
router.post('/guestbook/entry/:id/reactions', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { emoji } = req.body;

    if (!emoji) return res.status(400).json({ error: 'Emoji reaction is required' });

    const entry = await queryOne<any>('SELECT * FROM guestbook_entries WHERE id = ?', [id]);
    if (!entry) return res.status(404).json({ error: 'Guestbook entry not found' });

    if (entry.nook_user_id !== userId) {
      return res.status(403).json({ error: 'Only the Nook owner can add reactions to guestbook comments on their profile.' });
    }

    const existing = await queryOne<any>('SELECT id FROM guestbook_reactions WHERE entry_id = ? AND user_id = ? AND emoji = ?', [id, userId, emoji]);

    if (existing) {
      await execute('DELETE FROM guestbook_reactions WHERE id = ?', [existing.id]);
    } else {
      await execute('INSERT INTO guestbook_reactions (entry_id, user_id, emoji) VALUES (?, ?, ?)', [id, userId, emoji]);
    }

    const reactionRows = await query<any>(`
      SELECT gr.emoji, gr.user_id, u.username
      FROM guestbook_reactions gr
      JOIN users u ON gr.user_id = u.id
      WHERE gr.entry_id = ?
      ORDER BY gr.created_at ASC
    `, [id]);

    const reactionMap = new Map<string, { emoji: string; count: number; user_reacted: boolean; users: string[] }>();
    for (const r of reactionRows) {
      if (!reactionMap.has(r.emoji)) {
        reactionMap.set(r.emoji, { emoji: r.emoji, count: 0, user_reacted: false, users: [] });
      }
      const item = reactionMap.get(r.emoji)!;
      item.count += 1;
      item.users.push(r.username);
      if (r.user_id === userId) {
        item.user_reacted = true;
      }
    }

    return res.json({ reactions: Array.from(reactionMap.values()) });
  } catch {
    return res.status(500).json({ error: 'Failed to update reaction' });
  }
});

// Delete Guestbook Entry (Owner or Author)
router.delete('/guestbook/entry/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const entry = await queryOne<any>('SELECT * FROM guestbook_entries WHERE id = ?', [id]);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });

    if (entry.nook_user_id !== userId && entry.author_user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized to delete this guestbook entry' });
    }

    await execute('DELETE FROM guestbook_entries WHERE id = ?', [id]);
    return res.json({ message: 'Guestbook entry deleted' });
  } catch {
    return res.status(500).json({ error: 'Failed to delete guestbook entry' });
  }
});

export default router;
