import { Router, Response } from 'express';
import { execute, query, queryOne, runTransaction } from '../db/connection';
import { authenticateToken, AuthenticatedRequest } from '../middleware/authMiddleware';
import { createNotification } from './notificationRoutes';

const router = Router();

// Get Friends List, Incoming Pending Requests, and Top Friends Favorites
router.get('/list', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    // Confirmed friends with per-user unidirectional favorite & top_position
    const friends = await query<any>(
      `SELECT f.id as friendship_id, f.created_at,
              (CASE WHEN f.user_id = ? THEN COALESCE(f.user_top_position, 0) ELSE COALESCE(f.friend_top_position, 0) END) as top_position,
              (CASE WHEN f.user_id = ? THEN COALESCE(f.user_is_favorite, f.is_favorite, 0) ELSE COALESCE(f.friend_is_favorite, 0) END) as is_favorite,
              (CASE WHEN f.user_id = ? THEN COALESCE(f.friend_is_favorite, 0) ELSE COALESCE(f.user_is_favorite, f.is_favorite, 0) END) as favorited_you,
              u.id as friend_user_id, u.username, u.display_name, u.avatar_url, u.status_message
       FROM friends f
       JOIN users u ON (f.friend_id = u.id OR f.user_id = u.id) AND u.id != ?
       WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted' AND u.is_disabled = 0 AND u.role != 'system'
       ORDER BY is_favorite DESC, top_position ASC, u.display_name ASC`,
      [userId, userId, userId, userId, userId, userId]
    );

    // Pending incoming friend requests
    const pendingIncoming = await query<any>(
      `SELECT f.id as request_id, f.created_at, u.id as sender_id, u.username, u.display_name, u.avatar_url, u.status_message
       FROM friends f
       JOIN users u ON f.user_id = u.id
       WHERE f.friend_id = ? AND f.status = 'pending' AND u.is_disabled = 0 AND u.role != 'system'`,
      [userId]
    );

    // Pending outgoing friend requests
    const pendingOutgoing = await query<any>(
      `SELECT f.id as request_id, f.created_at, u.id as recipient_id, u.username, u.display_name, u.avatar_url, u.status_message
       FROM friends f
       JOIN users u ON f.friend_id = u.id
       WHERE f.user_id = ? AND f.status = 'pending' AND u.is_disabled = 0 AND u.role != 'system'`,
      [userId]
    );

    return res.json({
      friends,
      pendingIncoming,
      pendingOutgoing
    });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch friends list' });
  }
});

// Send Friend Request
router.post('/request', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sender = req.user!;
    const { username } = req.body;

    if (!username) {
      return res.status(400).json({ error: 'Target username is required' });
    }

    const cleanUsername = String(username).trim().toLowerCase();
    const targetUser = await queryOne<any>("SELECT id, username FROM users WHERE username = ? AND role != 'system' AND is_disabled = 0", [cleanUsername]);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (targetUser.id === sender.id) {
      return res.status(400).json({ error: 'You cannot send a friend request to yourself' });
    }

    const txResult = await runTransaction(async () => {
      const existing = await queryOne<any>(
        'SELECT * FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
        [sender.id, targetUser.id, targetUser.id, sender.id]
      );

      if (existing) {
        if (existing.status === 'accepted') {
          return { conflict: `You are already friends with @${targetUser.username}` };
        }
        return { conflict: `A pending friend request already exists with @${targetUser.username}` };
      }

      await execute('INSERT INTO friends (user_id, friend_id, status) VALUES (?, ?, "pending")', [
        sender.id,
        targetUser.id
      ]);
      return { conflict: null };
    });

    if (txResult.conflict) {
      return res.status(400).json({ error: txResult.conflict });
    }

    await createNotification(
      targetUser.id,
      'friend_request',
      sender.id,
      'New Friend Request 🤝',
      `@${sender.username} sent you a friend request! Click to view and respond.`,
      `/nook/${sender.username}`,
      'View Request',
      true
    );

    return res.json({ message: `Friend request sent to @${targetUser.username}!` });
  } catch {
    return res.status(500).json({ error: 'Failed to send friend request' });
  }
});

// Update Top Friends Favorites & Positions (Strictly per-user unidirectional)
router.post('/favorites', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { favorites } = req.body; // Array of { friendship_id: number, is_favorite: boolean, top_position: number }

    if (!Array.isArray(favorites)) {
      return res.status(400).json({ error: 'Favorites array expected' });
    }
    if (favorites.length > 100) {
      return res.status(400).json({ error: 'Favorites list cannot exceed 100 entries' });
    }

    for (const f of favorites) {
      if (!f || !Number.isFinite(Number(f.friendship_id))) continue;
      const favFlag = f.is_favorite ? 1 : 0;
      const parsedPos = Number(f.top_position);
      const topPos = favFlag ? (Number.isFinite(parsedPos) && parsedPos > 0 ? Math.floor(parsedPos) : 1) : 0;
      await execute(
        `UPDATE friends
         SET user_is_favorite = (CASE WHEN user_id = ? THEN ? ELSE user_is_favorite END),
             friend_is_favorite = (CASE WHEN friend_id = ? THEN ? ELSE friend_is_favorite END),
             is_favorite = (CASE WHEN user_id = ? THEN ? ELSE is_favorite END),
             user_top_position = (CASE WHEN user_id = ? THEN ? ELSE user_top_position END),
             friend_top_position = (CASE WHEN friend_id = ? THEN ? ELSE friend_top_position END)
         WHERE id = ? AND status = 'accepted' AND (user_id = ? OR friend_id = ?)`,
        [
          userId, favFlag,
          userId, favFlag,
          userId, favFlag,
          userId, topPos,
          userId, topPos,
          Number(f.friendship_id), userId, userId
        ]
      );
    }

    return res.json({ message: 'Top Friends favorites updated successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to update favorites' });
  }
});

// Remove Friend or Cancel Outgoing Request
router.delete('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const friendshipId = req.params.id;

    const existing = await queryOne<any>(
      'SELECT user_id, friend_id FROM friends WHERE id = ? AND (user_id = ? OR friend_id = ?)',
      [friendshipId, userId, userId]
    );
    if (existing) {
      await execute(
        'DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
        [existing.user_id, existing.friend_id, existing.friend_id, existing.user_id]
      );
    }

    return res.json({ message: 'Friend removed' });
  } catch {
    return res.status(500).json({ error: 'Failed to remove friend' });
  }
});

export default router;
