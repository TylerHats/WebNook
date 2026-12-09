import { Router, Response } from 'express';
import { execute, query, queryOne } from '../db/connection';
import { authenticateToken, requireAdmin, AuthenticatedRequest } from '../middleware/authMiddleware';
import { createNotification } from './notificationRoutes';
import { sendStyledEmail } from '../services/emailService';
import { escapeHtml, isSafeUrl, createRateLimiter } from '../utils/security';
import { emitToUser, emitToUsers } from '../services/realtimeService';
import { attachGroupAvatarToConversation } from '../services/uploadRegistry';

const router = Router();

const ensuredSystemUsers = new Set<number>();
const ensureUserChannelsInflight = new Map<number, Promise<void>>();
let legacyBugReportsCleaned = false;

const messageLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Sending messages too quickly. Please wait a moment.'
});

export function clearEnsuredUsersCache() {
  ensuredSystemUsers.clear();
  ensureUserChannelsInflight.clear();
  legacyBugReportsCleaned = false;
}

// Helper to get or create the System Bot User (System Announcements)
export async function getSystemBotUser() {
  let sys = await queryOne<any>('SELECT id, username, display_name, avatar_url FROM users WHERE username = "system"');
  if (!sys) {
    try {
      await execute(
        'INSERT INTO users (username, email, password_hash, display_name, role, is_email_verified, onboarding_completed) VALUES ("system", "system@webnook.local", "DISABLED", "System Announcement 🤖", "system", 1, 1)'
      );
      sys = await queryOne<any>('SELECT id, username, display_name, avatar_url FROM users WHERE username = "system"');
    } catch (e) {
      console.error('[Messages System Error] Failed to create System Bot user:', e);
    }
  }
  return sys;
}

// Helper to ensure System Announcement DM conversation exists for a user
async function ensureSystemDM(userId: number) {
  const sys = await getSystemBotUser();
  if (!sys) return null;

  const existing = await queryOne<any>(`
    SELECT c.id
    FROM conversations c
    JOIN conversation_members cm ON c.id = cm.conversation_id
    WHERE c.type = 'direct' AND cm.user_id = ? AND c.creator_user_id = ?
  `, [userId, sys.id]);

  if (existing) return existing.id;

  const res = await execute('INSERT INTO conversations (type, name, creator_user_id) VALUES ("direct", "System 🤖", ?)', [sys.id]);
  const convId = res.lastID;

  await execute('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, userId]);
  await execute('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, sys.id]);

  await execute(
    'INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 0)',
    [convId, sys.id, 'Welcome to WebNook System Announcements! 🤖\n\nSecurity alerts, system news, and admin updates will appear right here. Non-admin users cannot send messages to this channel.']
  );

  return convId;
}

// Helper to ensure single global Bug Reports & Feature Requests channel exists (strictly type='bug_reports')
export async function ensureBugReportsChannel(userId: number) {
  if (!legacyBugReportsCleaned) {
    legacyBugReportsCleaned = true;
    try {
      const oldBugUsers = await query<any>('SELECT id FROM users WHERE username = "bug_reports"');
      if (oldBugUsers.length > 0) {
        const oldUserIds = oldBugUsers.map(u => Number(u.id)).filter(Number.isFinite);
        if (oldUserIds.length > 0) {
          const placeholders = oldUserIds.map(() => '?').join(',');
          await execute(
            `DELETE FROM conversations WHERE type = 'direct' AND creator_user_id IN (${placeholders})`,
            oldUserIds
          );
        }
        await execute(`DELETE FROM users WHERE username = 'bug_reports'`);
      }
    } catch {}
  }

  let conv = await queryOne<any>("SELECT id FROM conversations WHERE type = 'bug_reports'");
  if (!conv) {
    const res = await execute(
      "INSERT INTO conversations (type, name, creator_user_id) VALUES ('bug_reports', 'Bug Reports & Feature Requests 🐛', 0)"
    );
    conv = { id: res.lastID };

    await execute(
      "INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, 0, ?, 0)",
      [
        conv.id,
        "Welcome to Bug Reports & Feature Requests 🐛!\n\nSubmit your bugs, issue reports, or feature ideas here. Your submissions are sent directly to Administrators. When an admin replies to your report, their response will appear here as a direct reply."
      ]
    );
  }

  await execute("INSERT OR IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?)", [conv.id, userId]);
  return conv.id;
}

async function ensureUserDefaultChannels(userId: number) {
  if (ensuredSystemUsers.has(userId)) return;
  const inflight = ensureUserChannelsInflight.get(userId);
  if (inflight) return inflight;

  const p = (async () => {
    try {
      await ensureSystemDM(userId);
      await ensureBugReportsChannel(userId);
      ensuredSystemUsers.add(userId);
    } finally {
      ensureUserChannelsInflight.delete(userId);
    }
  })();

  ensureUserChannelsInflight.set(userId, p);
  return p;
}

// Helper: Check if two users are accepted friends
async function areAcceptedFriends(userA: number, userB: number): Promise<boolean> {
  if (userA === userB) return true;
  const friendRow = await queryOne<any>(`
    SELECT id FROM friends
    WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
      AND status = 'accepted'
  `, [userA, userB, userB, userA]);

  return !!friendRow;
}

async function resolveBugReportThreadOwner(
  msg: { sender_id: number; reply_to_id: number | null; thread_owner_id?: number | null },
  convId: number | string
): Promise<number> {
  if (msg.thread_owner_id && msg.thread_owner_id > 0) {
    return msg.thread_owner_id;
  }

  let currentSender = msg.sender_id;
  let currentReplyId = msg.reply_to_id;
  const visited = new Set<number>();
  let depth = 0;

  while (currentReplyId && depth < 100 && !visited.has(currentReplyId)) {
    visited.add(currentReplyId);
    const parent = await queryOne<{ id: number; sender_id: number; reply_to_id: number | null; thread_owner_id: number | null }>(
      'SELECT id, sender_id, reply_to_id, thread_owner_id FROM messages WHERE id = ? AND conversation_id = ?',
      [currentReplyId, convId]
    );
    if (!parent || parent.sender_id === 0) break;
    if (parent.thread_owner_id && parent.thread_owner_id > 0) {
      return parent.thread_owner_id;
    }
    currentSender = parent.sender_id;
    currentReplyId = parent.reply_to_id;
    depth++;
  }

  return currentSender;
}

async function getBugReportRecipients(threadOwnerId: number): Promise<number[]> {
  const admins = await query<{ id: number }>(
    "SELECT id FROM users WHERE role = 'admin' AND is_disabled = 0"
  );
  const set = new Set<number>(admins.map(a => a.id));
  if (threadOwnerId > 0) set.add(threadOwnerId);
  return Array.from(set);
}

// 1. Get Unread Message Count across all unmuted conversations (Isolates Bug Reports for non-admins)
router.get('/unread-count', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    await ensureUserDefaultChannels(userId);

    const result = isAdmin
      ? await queryOne<{ total_unread: number }>(`
          SELECT COUNT(m.id) as total_unread
          FROM messages m
          JOIN conversation_members cm ON m.conversation_id = cm.conversation_id
          WHERE cm.user_id = ?
            AND cm.is_muted = 0
            AND m.sender_id != ?
            AND m.id > COALESCE(cm.last_read_message_id, 0)
        `, [userId, userId])
      : await queryOne<{ total_unread: number }>(`
          SELECT COUNT(m.id) as total_unread
          FROM messages m
          JOIN conversation_members cm ON m.conversation_id = cm.conversation_id
          JOIN conversations c ON c.id = m.conversation_id
          WHERE cm.user_id = ?
            AND cm.is_muted = 0
            AND m.sender_id != ?
            AND m.id > COALESCE(cm.last_read_message_id, 0)
            AND (
              c.type != 'bug_reports'
              OR (m.sender_id > 0 AND m.thread_owner_id = ?)
            )
        `, [userId, userId, userId]);

    return res.json({ unread_count: result?.total_unread || 0 });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch unread count' });
  }
});

// 2. List all conversations for the logged-in user (Batched queries — zero N+1)
router.get('/conversations', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    await ensureUserDefaultChannels(userId);

    const convRows = await query<any>(`
      SELECT
        c.id, c.type, c.name, c.avatar_url, c.creator_user_id, c.created_at, c.updated_at,
        cm.is_muted, COALESCE(cm.is_pinned, 0) as is_pinned, cm.last_read_at, COALESCE(cm.last_read_message_id, 0) as last_read_message_id
      FROM conversations c
      JOIN conversation_members cm ON c.id = cm.conversation_id
      WHERE cm.user_id = ?
      ORDER BY COALESCE(cm.is_pinned, 0) DESC, c.updated_at DESC
    `, [userId]);

    if (convRows.length === 0) {
      return res.json({ conversations: [] });
    }

    // Separate standard vs restricted bug_reports conversations BEFORE querying members
    const standardConvIds = convRows
      .filter(c => isAdmin || c.type !== 'bug_reports')
      .map(c => c.id);
    const restrictedBugConvIds = convRows
      .filter(c => !isAdmin && c.type === 'bug_reports')
      .map(c => c.id);

    // Batch 1: All members + nook themes for visible-roster conversations (omit bug_reports roster for non-admins)
    const membersByConv = new Map<number, any[]>();
    if (standardConvIds.length > 0) {
      const memberPlaceholders = standardConvIds.map(() => '?').join(',');
      const memberRows = await query<any>(`
        SELECT
          cm.conversation_id,
          u.id, u.username, u.display_name, u.avatar_url, u.role,
          n.theme, n.bg_color, n.accent_color, n.text_color
        FROM conversation_members cm
        JOIN users u ON cm.user_id = u.id
        LEFT JOIN nooks n ON n.user_id = u.id
        WHERE cm.conversation_id IN (${memberPlaceholders})
      `, standardConvIds);

      for (const m of memberRows) {
        let arr = membersByConv.get(m.conversation_id);
        if (!arr) {
          arr = [];
          membersByConv.set(m.conversation_id, arr);
        }
        const { conversation_id: _cid, ...memberObj } = m;
        arr.push(memberObj);
      }
    }

    // Batch 2: All accepted friends for current user
    const friendRows = await query<{ fid: number }>(`
      SELECT CASE WHEN user_id = ? THEN friend_id ELSE user_id END as fid
      FROM friends
      WHERE status = 'accepted' AND (user_id = ? OR friend_id = ?)
    `, [userId, userId, userId]);
    const acceptedFriendIds = new Set(friendRows.map(f => f.fid));

    // Batch 3: Unread counts across standard conversations
    const unreadByConv = new Map<number, number>();
    if (standardConvIds.length > 0) {
      const stdPlaceholders = standardConvIds.map(() => '?').join(',');
      const unreadRows = await query<{ conversation_id: number; cnt: number }>(`
        SELECT m.conversation_id, COUNT(m.id) as cnt
        FROM messages m
        JOIN conversation_members cm ON m.conversation_id = cm.conversation_id AND cm.user_id = ?
        WHERE m.conversation_id IN (${stdPlaceholders})
          AND m.sender_id != ?
          AND m.id > COALESCE(cm.last_read_message_id, 0)
        GROUP BY m.conversation_id
      `, [userId, ...standardConvIds, userId]);
      for (const r of unreadRows) {
        unreadByConv.set(r.conversation_id, r.cnt);
      }
    }

    for (const bugConvId of restrictedBugConvIds) {
      const convObj = convRows.find(c => c.id === bugConvId);
      const lastReadMsgId = convObj?.last_read_message_id || 0;
      const unreadRow = await queryOne<{ count: number }>(`
        SELECT COUNT(id) as count FROM messages
        WHERE conversation_id = ? AND sender_id > 0 AND sender_id != ?
          AND thread_owner_id = ?
          AND id > ?
      `, [bugConvId, userId, userId, lastReadMsgId]);
      unreadByConv.set(bugConvId, unreadRow?.count || 0);
    }

    // Batch 4: Latest message across standard conversations
    const lastMsgByConv = new Map<number, any>();
    if (standardConvIds.length > 0) {
      const stdPlaceholders = standardConvIds.map(() => '?').join(',');
      const lastMsgRows = await query<any>(`
        SELECT m.id, m.conversation_id, m.sender_id, m.content, m.created_at, u.username as sender_username
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        WHERE m.id IN (
          SELECT MAX(id) FROM messages WHERE conversation_id IN (${stdPlaceholders}) GROUP BY conversation_id
        )
      `, standardConvIds);
      for (const lm of lastMsgRows) {
        lastMsgByConv.set(lm.conversation_id, {
          id: lm.id,
          sender_id: lm.sender_id,
          content: lm.content,
          created_at: lm.created_at,
          sender_username: lm.sender_id === 0 ? 'System' : (lm.sender_username || 'Deleted User')
        });
      }
    }

    for (const bugConvId of restrictedBugConvIds) {
      const lm = await queryOne<any>(`
        SELECT m.id, m.sender_id, m.content, m.created_at, u.username as sender_username
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        WHERE m.conversation_id = ?
          AND (m.sender_id = 0 OR m.thread_owner_id = ?)
        ORDER BY m.id DESC LIMIT 1
      `, [bugConvId, userId]);
      if (lm) {
        lastMsgByConv.set(bugConvId, {
          ...lm,
          sender_username: lm.sender_id === 0 ? 'System' : (lm.sender_username || 'Deleted User')
        });
      }
    }

    const conversations = [];
    const seenSystemUserIds = new Set<number>();

    for (const c of convRows) {
      const members = membersByConv.get(c.id) || [];
      let isLocked = false;
      const otherMember = members.find((m: any) => m.id !== userId);

      if (c.type === 'direct' && otherMember) {
        if (otherMember.role === 'system' || otherMember.username === 'system') {
          if (seenSystemUserIds.has(otherMember.id)) {
            continue;
          }
          seenSystemUserIds.add(otherMember.id);
        } else if (!acceptedFriendIds.has(otherMember.id)) {
          isLocked = true;
        }
      }

      conversations.push({
        ...c,
        unread_count: unreadByConv.get(c.id) || 0,
        is_locked: isLocked,
        members,
        last_message: lastMsgByConv.get(c.id) || null
      });
    }

    return res.json({ conversations });
  } catch (err) {
    console.error('Fetch conversations error:', err);
    return res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// 3. Start or Retrieve 1-on-1 Direct Message with Accepted Friend (or System Bot)
router.post('/conversations/direct', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const target_user_id = Number(req.body.target_user_id || req.body.friend_user_id || req.body.user_id);

    if (!target_user_id || isNaN(target_user_id)) {
      return res.status(400).json({ error: 'Target user ID is required' });
    }

    if (userId === target_user_id) {
      return res.status(400).json({ error: 'You cannot direct message yourself' });
    }

    const targetUser = await queryOne<any>('SELECT id, username, display_name, role FROM users WHERE id = ?', [target_user_id]);
    if (!targetUser) {
      return res.status(404).json({ error: 'Target user not found' });
    }

    const isSystemBot = targetUser.role === 'system' || targetUser.username === 'system';

    if (!isSystemBot && !(await areAcceptedFriends(userId, target_user_id))) {
      return res.status(403).json({ error: `You can only direct message accepted friends. You are not friends with @${targetUser.username}.` });
    }

    const existing = await queryOne<any>(`
      SELECT c.id
      FROM conversations c
      JOIN conversation_members cm1 ON c.id = cm1.conversation_id
      JOIN conversation_members cm2 ON c.id = cm2.conversation_id
      WHERE c.type = 'direct' AND cm1.user_id = ? AND cm2.user_id = ? AND cm1.id != cm2.id
    `, [userId, target_user_id]);

    if (existing) {
      return res.json({ conversation_id: existing.id });
    }

    const resInsert = await execute('INSERT INTO conversations (type, name, creator_user_id) VALUES ("direct", "", ?)', [userId]);
    const convId = resInsert.lastID;

    const uniqueMemberIds = Array.from(new Set([userId, target_user_id]));
    for (const mId of uniqueMemberIds) {
      await execute('INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, mId]);
    }

    emitToUsers(uniqueMemberIds, 'conversation:updated', { conversation_id: convId });

    return res.json({ conversation_id: convId });
  } catch (err) {
    console.error('Create direct conversation error:', err);
    return res.status(500).json({ error: 'Failed to start direct conversation' });
  }
});

// 4. Create Group Chat
router.post('/conversations/group', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { name, avatar_url, member_ids } = req.body;

    if (!Array.isArray(member_ids) || member_ids.length === 0) {
      return res.status(400).json({ error: 'At least one member is required to create a group chat' });
    }

    const cleanMemberIds = Array.from(new Set(member_ids.map(id => Number(id)))).filter(id => Number.isFinite(id) && id !== userId);

    if (cleanMemberIds.length === 0) {
      return res.status(400).json({ error: 'Please select valid group members' });
    }

    for (const mId of cleanMemberIds) {
      const isFriend = await areAcceptedFriends(userId, mId);
      if (!isFriend) {
        const memberUser = await queryOne<any>('SELECT username FROM users WHERE id = ?', [mId]);
        const mUsername = memberUser ? `@${memberUser.username}` : `User #${mId}`;
        return res.status(403).json({ error: `Cannot add ${mUsername} to group. You can only add accepted friends.` });
      }
    }

    const groupName = (name || 'Group Chat').trim();
    const groupAvatar = (avatar_url || '').trim();
    if (groupAvatar && !isSafeUrl(groupAvatar, true, false)) {
      return res.status(400).json({ error: 'Invalid group avatar URL' });
    }

    const resInsert = await execute(
      'INSERT INTO conversations (type, name, avatar_url, creator_user_id) VALUES ("group", ?, ?, ?)',
      [groupName, groupAvatar, userId]
    );
    const convId = resInsert.lastID;

    if (groupAvatar) {
      await attachGroupAvatarToConversation(groupAvatar, userId, convId);
    }

    await execute('INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, userId]);
    for (const mId of cleanMemberIds) {
      await execute('INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, mId]);
    }

    const creatorUser = await queryOne<any>('SELECT username FROM users WHERE id = ?', [userId]);
    await execute(
      'INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 1)',
      [convId, userId, `@${creatorUser?.username || 'User'} created the group chat "${groupName}"`]
    );

    emitToUsers([userId, ...cleanMemberIds], 'conversation:updated', { conversation_id: convId });

    return res.json({ conversation_id: convId });
  } catch (err) {
    console.error('Create group conversation error:', err);
    return res.status(500).json({ error: 'Failed to create group chat' });
  }
});

// Mark a single conversation as read
router.post('/conversations/:id/read', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const convId = req.params.id;
    const memberCheck = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!memberCheck) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }
    const conv = await queryOne<{ type: string }>('SELECT type FROM conversations WHERE id = ?', [convId]);
    const isBugRestricted = conv?.type === 'bug_reports' && !isAdmin;
    const maxRow = isBugRestricted
      ? await queryOne<{ max_id: number }>(
          'SELECT COALESCE(MAX(id), 0) as max_id FROM messages WHERE conversation_id = ? AND (sender_id = 0 OR thread_owner_id = ?)',
          [convId, userId]
        )
      : await queryOne<{ max_id: number }>(
          'SELECT COALESCE(MAX(id), 0) as max_id FROM messages WHERE conversation_id = ?',
          [convId]
        );
    const maxMsgId = maxRow?.max_id || 0;
    await execute(
      'UPDATE conversation_members SET last_read_at = CURRENT_TIMESTAMP, last_read_message_id = MAX(COALESCE(last_read_message_id, 0), ?) WHERE conversation_id = ? AND user_id = ?',
      [maxMsgId, convId, userId]
    );
    emitToUser(userId, 'conversation:updated', { conversation_id: Number(convId), action: 'read' });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Failed to mark conversation read' });
  }
});

// 5. Get Messages for a Conversation (Cursor Pagination, Batched Reactions & Replies, Bug Reports Privacy Isolation)
router.get('/conversations/:id/messages', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;
    const isAdmin = req.user!.role === 'admin';

    const memberCheck = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!memberCheck) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const conv = await queryOne<any>('SELECT type, name, avatar_url, creator_user_id FROM conversations WHERE id = ?', [convId]);
    let isLocked = false;
    let lockedReason = '';

    const systemBot = await getSystemBotUser();
    const isBugReportsChat = conv?.type === 'bug_reports';

    const isSystemChat = systemBot && conv?.type === 'direct' && (await queryOne<any>(
      'SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
      [convId, systemBot.id]
    ));

    if (isSystemChat && !isAdmin) {
      isLocked = true;
      lockedReason = 'Only administrators can post to System Announcements.';
    }

    if (conv?.type === 'direct' && !isSystemChat) {
      const members = await query<any>('SELECT user_id FROM conversation_members WHERE conversation_id = ?', [convId]);
      const other = members.find((m: any) => m.user_id !== userId);
      if (other) {
        const otherUser = await queryOne<any>('SELECT id, username, role FROM users WHERE id = ?', [other.user_id]);
        if (otherUser && otherUser.role !== 'system' && otherUser.username !== 'system') {
          const isFriend = await areAcceptedFriends(userId, otherUser.id);
          if (!isFriend) {
            isLocked = true;
            lockedReason = `This conversation is locked because you and @${otherUser.username} are no longer accepted friends. Past message history is preserved.`;
          }
        }
      }
    }

    const limitParam = parseInt(String(req.query.limit || '50'), 10);
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(100, limitParam)) : 50;
    const rawBefore = req.query.before_id !== undefined ? String(req.query.before_id).trim() : '';
    const beforeId = rawBefore !== '' && /^\d+$/.test(rawBefore) && Number(rawBefore) > 0 ? Number(rawBefore) : null;
    const rawAfter = req.query.after_id !== undefined ? String(req.query.after_id).trim() : '';
    const afterId = rawAfter !== '' && /^\d+$/.test(rawAfter) && Number(rawAfter) > 0 ? Number(rawAfter) : null;

    const bugFilterSql = isBugReportsChat && !isAdmin
      ? ' AND (m.sender_id = 0 OR m.thread_owner_id = ?)'
      : '';
    const bugFilterParams = isBugReportsChat && !isAdmin ? [userId] : [];

    let rawMessages: any[] = [];
    let hasMore = false;

    if (afterId !== null) {
      rawMessages = await query<any>(`
        SELECT
          m.id, m.conversation_id, m.sender_id, m.content, m.reply_to_id, m.is_system_notice, m.thread_owner_id, m.created_at,
          u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar_url, u.role as sender_role,
          n.theme as sender_theme, n.bg_color as sender_bg_color, n.accent_color as sender_accent_color, n.text_color as sender_text_color
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        LEFT JOIN nooks n ON n.user_id = u.id
        WHERE m.conversation_id = ? AND m.id > ?${bugFilterSql}
        ORDER BY m.id ASC
        LIMIT ?
      `, [convId, afterId, ...bugFilterParams, limit]);
    } else {
      const beforeClause = beforeId !== null ? ' AND m.id < ?' : '';
      const beforeParams = beforeId !== null ? [beforeId] : [];
      const descRows = await query<any>(`
        SELECT
          m.id, m.conversation_id, m.sender_id, m.content, m.reply_to_id, m.is_system_notice, m.thread_owner_id, m.created_at,
          u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar_url, u.role as sender_role,
          n.theme as sender_theme, n.bg_color as sender_bg_color, n.accent_color as sender_accent_color, n.text_color as sender_text_color
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        LEFT JOIN nooks n ON n.user_id = u.id
        WHERE m.conversation_id = ?${beforeClause}${bugFilterSql}
        ORDER BY m.id DESC
        LIMIT ?
      `, [convId, ...beforeParams, ...bugFilterParams, limit + 1]);

      hasMore = descRows.length > limit;
      rawMessages = (hasMore ? descRows.slice(0, limit) : descRows).reverse();
    }

    if (beforeId === null) {
      const maxReadId = rawMessages.length > 0 ? rawMessages[rawMessages.length - 1].id : 0;
      await execute(
        'UPDATE conversation_members SET last_read_at = CURRENT_TIMESTAMP, last_read_message_id = MAX(COALESCE(last_read_message_id, 0), ?) WHERE conversation_id = ? AND user_id = ?',
        [maxReadId, convId, userId]
      );
    }

    // Batch fetch reactions for all messages in this result
    const reactionsByMsg = new Map<number, Map<string, { emoji: string; count: number; user_reacted: boolean; users: string[] }>>();
    const replyTargetMap = new Map<number, { id: number; sender_username: string; content: string }>();

    if (rawMessages.length > 0) {
      const msgIds = rawMessages.map(m => m.id);
      const msgPlaceholders = msgIds.map(() => '?').join(',');
      const reactionRows = await query<any>(`
        SELECT mr.message_id, mr.emoji, mr.user_id, u.username
        FROM message_reactions mr
        JOIN users u ON mr.user_id = u.id
        WHERE mr.message_id IN (${msgPlaceholders})
        ORDER BY mr.created_at ASC
      `, msgIds);

      for (const r of reactionRows) {
        let map = reactionsByMsg.get(r.message_id);
        if (!map) {
          map = new Map();
          reactionsByMsg.set(r.message_id, map);
        }
        if (!map.has(r.emoji)) {
          map.set(r.emoji, { emoji: r.emoji, count: 0, user_reacted: false, users: [] });
        }
        const entry = map.get(r.emoji)!;
        entry.count += 1;
        entry.users.push(r.username);
        if (r.user_id === userId) {
          entry.user_reacted = true;
        }
      }

      const replyIds = Array.from(new Set(rawMessages.map(m => m.reply_to_id).filter((id: any) => id !== null && id !== undefined)));
      if (replyIds.length > 0) {
        const replyPlaceholders = replyIds.map(() => '?').join(',');
        const parentRows = await query<any>(`
          SELECT m.id, m.sender_id, m.content, u.username as sender_username
          FROM messages m
          LEFT JOIN users u ON m.sender_id = u.id
          WHERE m.id IN (${replyPlaceholders}) AND m.conversation_id = ?
        `, [...replyIds, convId]);

        for (const p of parentRows) {
          replyTargetMap.set(p.id, {
            id: p.id,
            sender_username: p.sender_id === 0 ? 'System' : (p.sender_username || 'Deleted User'),
            content: p.content
          });
        }
      }
    }

    const formattedMessages = rawMessages.map(msg => ({
      ...msg,
      sender_username: msg.sender_id === 0 ? 'System' : (msg.sender_username || 'Deleted User'),
      is_system_notice: !!msg.is_system_notice,
      reactions: Array.from(reactionsByMsg.get(msg.id)?.values() || []),
      reply_to: msg.reply_to_id ? (replyTargetMap.get(msg.reply_to_id) || null) : null
    }));

    return res.json({
      messages: formattedMessages,
      has_more: hasMore,
      next_before_id: formattedMessages.length > 0 ? formattedMessages[0].id : null,
      latest_id: formattedMessages.length > 0 ? formattedMessages[formattedMessages.length - 1].id : null,
      is_locked: isLocked,
      locked_reason: lockedReason,
      is_bug_reports: !!isBugReportsChat,
      is_system_chat: !!isSystemChat
    });
  } catch (err) {
    console.error('Fetch messages error:', err);
    return res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// 6. Post Message in Conversation (Validates reply_to_id scoping, system locks, & emits SSE)
router.post('/conversations/:id/messages', authenticateToken, messageLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;
    const { content, reply_to_id } = req.body;

    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: 'Message content cannot be empty' });
    }
    if (String(content).trim().length > 10000) {
      return res.status(400).json({ error: 'Message content exceeds 10,000 characters limit' });
    }

    const memberCheck = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!memberCheck) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const systemBot = await getSystemBotUser();
    const conv = await queryOne<any>('SELECT type, name FROM conversations WHERE id = ?', [convId]);
    const isBugReportsChat = conv?.type === 'bug_reports';
    const isAdmin = req.user!.role === 'admin';

    const isSystemChat = systemBot && conv?.type === 'direct' && (await queryOne<any>(
      'SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
      [convId, systemBot.id]
    ));

    if (isSystemChat && !isAdmin) {
      return res.status(403).json({ error: 'Only administrators can post to System Announcements.' });
    }

    if (conv?.type === 'direct' && !isSystemChat) {
      const members = await query<any>('SELECT user_id FROM conversation_members WHERE conversation_id = ?', [convId]);
      const other = members.find((m: any) => m.user_id !== userId);
      if (other) {
        const otherUser = await queryOne<any>('SELECT id, username, role FROM users WHERE id = ?', [other.user_id]);
        if (otherUser && otherUser.role !== 'system' && otherUser.username !== 'system') {
          const isFriend = await areAcceptedFriends(userId, otherUser.id);
          if (!isFriend) {
            return res.status(403).json({ error: `This conversation is locked because you and @${otherUser.username} are no longer friends.` });
          }
        }
      }
    }

    const cleanContent = String(content).trim();
    const replyId = reply_to_id ? Number(reply_to_id) : null;

    let verifiedParent: any = null;
    if (replyId !== null) {
      if (!Number.isFinite(replyId)) {
        return res.status(400).json({ error: 'Invalid reply target' });
      }
      verifiedParent = await queryOne<any>(
        `SELECT m.id, m.sender_id, m.reply_to_id, m.thread_owner_id, m.content, u.username as sender_username
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.id = ? AND m.conversation_id = ?`,
        [replyId, convId]
      );
      if (!verifiedParent) {
        return res.status(400).json({ error: 'Reply target message does not belong to this conversation' });
      }
      if (isBugReportsChat && !isAdmin && verifiedParent.sender_id !== 0) {
        const parentOwnerId = await resolveBugReportThreadOwner(verifiedParent, convId);
        if (parentOwnerId !== userId) {
          return res.status(403).json({ error: 'You cannot reply to another user\'s bug report' });
        }
      }
    }

    let bugThreadOwnerId: number | null = null;
    if (isBugReportsChat) {
      bugThreadOwnerId =
        verifiedParent && verifiedParent.sender_id !== 0
          ? await resolveBugReportThreadOwner(verifiedParent, convId)
          : userId;
    }

    const resInsert = await execute(
      'INSERT INTO messages (conversation_id, sender_id, content, reply_to_id, is_system_notice, thread_owner_id) VALUES (?, ?, ?, ?, 0, ?)',
      [convId, userId, cleanContent, replyId, bugThreadOwnerId]
    );

    await execute('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [convId]);
    await execute(
      'UPDATE conversation_members SET last_read_at = CURRENT_TIMESTAMP, last_read_message_id = MAX(COALESCE(last_read_message_id, 0), ?) WHERE conversation_id = ? AND user_id = ?',
      [resInsert.lastID, convId, userId]
    );

    const sender = await queryOne<any>('SELECT username, display_name FROM users WHERE id = ?', [userId]);
    const snippet = cleanContent.length > 80 ? cleanContent.substring(0, 77) + '...' : cleanContent;
    const safeSenderUsername = escapeHtml(sender?.username || 'user');
    const safeSnippet = escapeHtml(snippet);

    let sseRecipients: number[] = [];

    if (isBugReportsChat) {
      const threadOwnerId = bugThreadOwnerId || userId;
      sseRecipients = await getBugReportRecipients(threadOwnerId);

      if (!isAdmin) {
        const admins = await query<any>('SELECT id, email, username, notify_email_messages FROM users WHERE role = "admin" AND is_disabled = 0');
        for (const a of admins) {
          if (a.id !== userId) {
            await createNotification(
              a.id,
              'system',
              userId,
              `New Bug Report from @${sender?.username}`,
              snippet,
              `/messages?conv=${convId}`,
              'View Bug Reports',
              false,
              true
            );
            if (a.email && a.notify_email_messages !== 0) {
              sendStyledEmail({
                to: a.email,
                subject: `New Bug Report from @${sender?.username}`,
                title: `New Bug Report from @${sender?.username}`,
                bodyHtml: `<p>Hello @<strong>${escapeHtml(a.username)}</strong>,</p><p>A new bug report / feature request was submitted by @<strong>${safeSenderUsername}</strong>:</p><blockquote style="background:rgba(255,255,255,0.05);padding:0.75rem;border-left:3px solid #ef4444;">${safeSnippet}</blockquote>`,
                actionUrl: `/messages?conv=${convId}`,
                actionText: 'View Bug Reports',
                safetyUrl: `/messages?conv=${convId}`
              });
            }
          }
        }
      } else {
        const notifyTargetId =
          verifiedParent && verifiedParent.sender_id > 0 && verifiedParent.sender_id !== userId
            ? verifiedParent.sender_id
            : threadOwnerId > 0 && threadOwnerId !== userId
              ? threadOwnerId
              : null;
        if (notifyTargetId) {
          const targetUser = await queryOne<any>('SELECT id, email, username, notify_email_messages FROM users WHERE id = ?', [notifyTargetId]);
          if (targetUser) {
            await createNotification(
              targetUser.id,
              'system',
              userId,
              `Admin @${sender?.username} replied to your bug report`,
              snippet,
              `/messages?conv=${convId}`,
              'Open Bug Channel',
              false,
              true
            );
            if (targetUser.email && targetUser.notify_email_messages !== 0) {
              sendStyledEmail({
                to: targetUser.email,
                subject: `Admin Response to your Bug Report`,
                title: `Admin @${sender?.username} replied to your bug report`,
                bodyHtml: `<p>Hello @<strong>${escapeHtml(targetUser.username)}</strong>,</p><p>An administrator replied to your bug report / feature request:</p><blockquote style="background:rgba(255,255,255,0.05);padding:0.75rem;border-left:3px solid #6366f1;">${safeSnippet}</blockquote>`,
                actionUrl: `/messages?conv=${convId}`,
                actionText: 'Open Bug Channel',
                safetyUrl: `/messages?conv=${convId}`
              });
            }
          }
        }
      }
    } else {
      const members = await query<any>(`
        SELECT cm.user_id, cm.is_muted, u.email, u.username, u.notify_email_messages
        FROM conversation_members cm
        JOIN users u ON cm.user_id = u.id
        WHERE cm.conversation_id = ? AND cm.user_id != ?
      `, [convId, userId]);

      sseRecipients = [userId, ...members.map(m => m.user_id)];

      const notifTitle = conv?.type === 'group' ? `Group "${conv.name}": @${sender?.username}` : `New message from @${sender?.username}`;

      for (const m of members) {
        if (!m.is_muted) {
          await createNotification(
            m.user_id,
            'system',
            userId,
            notifTitle,
            snippet,
            `/messages?conv=${convId}`,
            'Open Messages',
            false,
            true
          );

          if (m.email && m.notify_email_messages !== 0) {
            sendStyledEmail({
              to: m.email,
              subject: `${notifTitle}`,
              title: notifTitle,
              bodyHtml: `<p>Hello @<strong>${escapeHtml(m.username)}</strong>,</p><p>You have a new message:</p><blockquote style="background:rgba(255,255,255,0.05);padding:0.75rem;border-left:3px solid #6366f1;">${safeSnippet}</blockquote>`,
              actionUrl: `/messages?conv=${convId}`,
              actionText: 'Open Messages',
              safetyUrl: `/messages?conv=${convId}`
            });
          }
        }
      }
    }

    const createdMsg = await queryOne<any>(`
      SELECT
        m.id, m.conversation_id, m.sender_id, m.content, m.reply_to_id, m.is_system_notice, m.thread_owner_id, m.created_at,
        u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar_url, u.role as sender_role,
        n.theme as sender_theme, n.bg_color as sender_bg_color, n.accent_color as sender_accent_color, n.text_color as sender_text_color
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      LEFT JOIN nooks n ON n.user_id = u.id
      WHERE m.id = ?
    `, [resInsert.lastID]);

    const replyTo = verifiedParent
      ? {
          id: verifiedParent.id,
          sender_username: verifiedParent.sender_id === 0 ? 'System' : (verifiedParent.sender_username || 'Deleted User'),
          content: verifiedParent.content
        }
      : null;

    const fullMsg = {
      ...createdMsg,
      is_system_notice: !!createdMsg.is_system_notice,
      reactions: [],
      reply_to: replyTo
    };

    emitToUsers(sseRecipients, 'message:new', {
      conversation_id: Number(convId),
      message: fullMsg
    });

    return res.json({ message: fullMsg });
  } catch (err) {
    console.error('Post message error:', err);
    return res.status(500).json({ error: 'Failed to post message' });
  }
});

// 7. Toggle Reaction on Message (Enforces Bug Reports thread ownership IDOR protection + emits SSE)
router.post('/conversations/:id/messages/:messageId/reactions', authenticateToken, messageLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const { id: convId, messageId } = req.params;
    const rawEmoji = req.body?.emoji;
    const emoji = rawEmoji !== undefined && rawEmoji !== null ? String(rawEmoji).trim() : '';

    if (!emoji || emoji.length > 32) {
      return res.status(400).json({ error: 'Valid emoji (max 32 characters) is required' });
    }

    const memberCheck = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!memberCheck) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const msgCheck = await queryOne<any>('SELECT id, sender_id, reply_to_id, thread_owner_id FROM messages WHERE id = ? AND conversation_id = ?', [messageId, convId]);
    if (!msgCheck) {
      return res.status(404).json({ error: 'Message not found in this conversation' });
    }

    const conv = await queryOne<any>('SELECT type FROM conversations WHERE id = ?', [convId]);
    const systemBot = await getSystemBotUser();
    const isSystemChat = systemBot && conv?.type === 'direct' && (await queryOne<any>(
      'SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
      [convId, systemBot.id]
    ));
    if (isSystemChat) {
      return res.status(403).json({ error: 'Reactions are not enabled on System Announcements.' });
    }

    const isBugReportsChat = conv?.type === 'bug_reports';
    let threadOwnerId = msgCheck.sender_id;

    if (isBugReportsChat) {
      if (msgCheck.sender_id === 0) {
        if (!isAdmin) {
          return res.status(403).json({ error: 'You cannot react to the system welcome notice' });
        }
        threadOwnerId = 0;
      } else {
        threadOwnerId = await resolveBugReportThreadOwner(
          { sender_id: msgCheck.sender_id, reply_to_id: msgCheck.reply_to_id, thread_owner_id: msgCheck.thread_owner_id },
          convId
        );
        if (!isAdmin && threadOwnerId !== userId) {
          return res.status(403).json({ error: 'You cannot react to another user\'s bug report' });
        }
      }
    }

    const existing = await queryOne<any>(
      'SELECT id FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?',
      [messageId, userId, emoji]
    );

    if (existing) {
      await execute('DELETE FROM message_reactions WHERE id = ?', [existing.id]);
    } else {
      await execute('INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)', [messageId, userId, emoji]);
    }

    const reactionRows = await query<any>(`
      SELECT mr.emoji, mr.user_id, u.username
      FROM message_reactions mr
      JOIN users u ON mr.user_id = u.id
      WHERE mr.message_id = ?
      ORDER BY mr.created_at ASC
    `, [messageId]);

    const reactionMap = new Map<string, { emoji: string; count: number; user_reacted: boolean; users: string[] }>();
    const broadcastMap = new Map<string, { emoji: string; count: number; users: string[] }>();
    for (const r of reactionRows) {
      if (!reactionMap.has(r.emoji)) {
        reactionMap.set(r.emoji, { emoji: r.emoji, count: 0, user_reacted: false, users: [] });
        broadcastMap.set(r.emoji, { emoji: r.emoji, count: 0, users: [] });
      }
      const entry = reactionMap.get(r.emoji)!;
      entry.count += 1;
      entry.users.push(r.username);
      if (r.user_id === userId) {
        entry.user_reacted = true;
      }

      const bEntry = broadcastMap.get(r.emoji)!;
      bEntry.count += 1;
      bEntry.users.push(r.username);
    }

    const recipients = isBugReportsChat
      ? await getBugReportRecipients(threadOwnerId)
      : (await query<{ user_id: number }>('SELECT user_id FROM conversation_members WHERE conversation_id = ?', [convId])).map(r => r.user_id);

    emitToUsers(recipients, 'message:reaction', {
      conversation_id: Number(convId),
      message_id: Number(messageId),
      reactions: Array.from(broadcastMap.values())
    });

    return res.json({
      message_id: Number(messageId),
      reactions: Array.from(reactionMap.values())
    });
  } catch (err) {
    console.error('Toggle reaction error:', err);
    return res.status(500).json({ error: 'Failed to toggle reaction' });
  }
});

// 8. Update User Reaction Preferences (Quick Emojis & Default Double-Tap Emoji)
router.put('/reaction-settings', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { reaction_picker_json, default_reaction } = req.body;

    let parsedPicker: any = ['👍', '❤️', '😂', '🔥', '😮', '🎉'];
    if (reaction_picker_json !== undefined) {
      if (typeof reaction_picker_json === 'string') {
        try {
          parsedPicker = JSON.parse(reaction_picker_json);
        } catch {
          return res.status(400).json({ error: 'Invalid reaction_picker_json JSON format' });
        }
      } else {
        parsedPicker = reaction_picker_json;
      }
      if (
        !Array.isArray(parsedPicker) ||
        parsedPicker.length === 0 ||
        parsedPicker.length > 20 ||
        parsedPicker.some((e: any) => typeof e !== 'string' || !e.trim() || e.trim().length > 32)
      ) {
        return res.status(400).json({ error: 'reaction_picker_json must be an array of 1 to 20 emojis (max 32 chars each)' });
      }
      parsedPicker = parsedPicker.map((e: string) => e.trim());
    }
    const pickerJson = JSON.stringify(parsedPicker);

    const defaultEmoji = String(default_reaction || '❤️').trim();
    if (!defaultEmoji || defaultEmoji.length > 32) {
      return res.status(400).json({ error: 'Default reaction emoji must be 1 to 32 characters' });
    }

    await execute(
      'UPDATE users SET reaction_picker_json = ?, default_reaction = ? WHERE id = ?',
      [pickerJson, defaultEmoji, userId]
    );

    return res.json({ message: 'Reaction preferences saved successfully!' });
  } catch {
    return res.status(500).json({ error: 'Failed to update reaction preferences' });
  }
});

// 9. Update Group Chat Settings (Name & Avatar)
router.put('/conversations/:id/settings', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;
    const { name, avatar_url } = req.body;

    const memberCheck = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!memberCheck) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const conv = await queryOne<any>('SELECT type, name, avatar_url FROM conversations WHERE id = ?', [convId]);
    if (conv?.type !== 'group') {
      return res.status(400).json({ error: 'Settings can only be modified for group chats' });
    }

    const cleanName = (name !== undefined ? String(name) : conv.name).trim() || 'Group Chat';
    const cleanAvatar = avatar_url !== undefined ? String(avatar_url).trim() : conv.avatar_url;
    if (cleanAvatar && !isSafeUrl(cleanAvatar, true, false)) {
      return res.status(400).json({ error: 'Invalid group avatar URL' });
    }

    await execute('UPDATE conversations SET name = ?, avatar_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [cleanName, cleanAvatar, convId]);

    if (cleanAvatar) {
      await attachGroupAvatarToConversation(cleanAvatar, userId, Number(convId));
    }

    const sender = await queryOne<any>('SELECT username FROM users WHERE id = ?', [userId]);
    await execute(
      'INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 1)',
      [convId, userId, `@${sender?.username} updated the group settings`]
    );

    const members = await query<{ user_id: number }>('SELECT user_id FROM conversation_members WHERE conversation_id = ?', [convId]);
    emitToUsers(members.map(m => m.user_id), 'conversation:updated', { conversation_id: Number(convId), action: 'settings' });

    return res.json({ message: 'Group chat settings updated successfully' });
  } catch {
    return res.status(500).json({ error: 'Failed to update group chat settings' });
  }
});

// 10. Add Member to Group Chat
router.post('/conversations/:id/members', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;
    const { new_member_id } = req.body;

    if (!new_member_id) return res.status(400).json({ error: 'New member ID is required' });

    const callerMember = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!callerMember) {
      return res.status(403).json({ error: 'You are not a member of this group chat' });
    }

    const conv = await queryOne<any>('SELECT type FROM conversations WHERE id = ?', [convId]);
    if (conv?.type !== 'group') {
      return res.status(400).json({ error: 'Members can only be added to group chats' });
    }

    const isFriend = await areAcceptedFriends(userId, Number(new_member_id));
    if (!isFriend) {
      const targetUser = await queryOne<any>('SELECT username FROM users WHERE id = ?', [new_member_id]);
      return res.status(403).json({ error: `You can only add accepted friends to the group chat. You are not friends with @${targetUser?.username || 'user'}.` });
    }

    const existing = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, new_member_id]);
    if (existing) {
      return res.status(400).json({ error: 'User is already a member of this group chat' });
    }

    await execute('INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)', [convId, new_member_id]);
    await execute('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [convId]);

    const inviter = await queryOne<any>('SELECT username FROM users WHERE id = ?', [userId]);
    const addedUser = await queryOne<any>('SELECT username FROM users WHERE id = ?', [new_member_id]);

    await execute(
      'INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 1)',
      [convId, userId, `@${inviter?.username} added @${addedUser?.username} to the group chat`]
    );

    const members = await query<{ user_id: number }>('SELECT user_id FROM conversation_members WHERE conversation_id = ?', [convId]);
    emitToUsers(members.map(m => m.user_id), 'conversation:updated', { conversation_id: Number(convId), action: 'member_added' });

    return res.json({ message: `@${addedUser?.username} added to the group chat!` });
  } catch {
    return res.status(500).json({ error: 'Failed to add member to group chat' });
  }
});

// 11. Leave Group Chat
router.post('/conversations/:id/leave', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;

    const callerMember = await queryOne<any>('SELECT id FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!callerMember) {
      return res.status(403).json({ error: 'You are not a member of this group chat' });
    }

    const conv = await queryOne<any>('SELECT type FROM conversations WHERE id = ?', [convId]);
    if (conv?.type !== 'group') {
      return res.status(400).json({ error: 'You can only leave group chats' });
    }

    await execute('DELETE FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    await execute('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [convId]);

    const userObj = await queryOne<any>('SELECT username FROM users WHERE id = ?', [userId]);
    await execute(
      'INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 1)',
      [convId, userId, `@${userObj?.username} left the group chat`]
    );

    const members = await query<{ user_id: number }>('SELECT user_id FROM conversation_members WHERE conversation_id = ?', [convId]);
    emitToUsers([userId, ...members.map(m => m.user_id)], 'conversation:updated', { conversation_id: Number(convId), action: 'member_left' });

    return res.json({ message: 'You have left the group chat' });
  } catch {
    return res.status(500).json({ error: 'Failed to leave group chat' });
  }
});

// 12. Toggle Mute
router.put('/conversations/:id/mute', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;
    const { is_muted } = req.body;

    await execute('UPDATE conversation_members SET is_muted = ? WHERE conversation_id = ? AND user_id = ?', [is_muted ? 1 : 0, convId, userId]);

    return res.json({ message: is_muted ? 'Conversation muted' : 'Conversation unmuted' });
  } catch {
    return res.status(500).json({ error: 'Failed to update mute settings' });
  }
});

// 13. Toggle Pin/Unpin Conversation
router.post('/conversations/:id/pin', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const convId = req.params.id;

    const member = await queryOne<any>('SELECT is_pinned FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
    if (!member) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const newPinnedStatus = member.is_pinned ? 0 : 1;
    await execute('UPDATE conversation_members SET is_pinned = ? WHERE conversation_id = ? AND user_id = ?', [newPinnedStatus, convId, userId]);

    return res.json({ is_pinned: !!newPinnedStatus, message: newPinnedStatus ? 'Conversation pinned' : 'Conversation unpinned' });
  } catch {
    return res.status(500).json({ error: 'Failed to toggle pin state' });
  }
});

// 14. Admin DM Broadcast
router.post('/admin/broadcast', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { target_type, target_user_id, content } = req.body;

    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: 'Message content is required' });
    }

    const sys = await getSystemBotUser();
    if (!sys) return res.status(500).json({ error: 'System Bot unavailable' });

    const cleanContent = String(content).trim();

    if (cleanContent.length > 10000) {
      return res.status(400).json({ error: 'Broadcast content exceeds 10,000 characters limit' });
    }

    if (target_type === 'user') {
      if (!target_user_id) return res.status(400).json({ error: 'Target User ID required' });
      const targetId = Number(target_user_id);
      const targetUser = await queryOne<{ id: number }>(
        "SELECT id FROM users WHERE id = ? AND is_disabled = 0 AND role != 'system'",
        [targetId]
      );
      if (!targetUser) {
        return res.status(404).json({ error: 'Target user not found or disabled' });
      }
      const convId = await ensureSystemDM(targetId);
      if (convId) {
        const resMsg = await execute('INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 0)', [convId, sys.id, cleanContent]);
        await execute('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [convId]);
        emitToUser(targetId, 'message:new', {
          conversation_id: convId,
          message: {
            id: resMsg.lastID,
            conversation_id: convId,
            sender_id: sys.id,
            sender_username: 'system',
            sender_display_name: sys.display_name,
            content: cleanContent,
            is_system_notice: false,
            reactions: [],
            reply_to: null,
            created_at: new Date().toISOString()
          }
        });
      }
      return res.json({ message: 'System message sent to target user DM!' });
    } else {
      const users = await query<any>("SELECT id FROM users WHERE is_disabled = 0 AND role != 'system'");
      let count = 0;
      for (const u of users) {
        const convId = await ensureSystemDM(u.id);
        if (convId) {
          const resMsg = await execute('INSERT INTO messages (conversation_id, sender_id, content, is_system_notice) VALUES (?, ?, ?, 0)', [convId, sys.id, cleanContent]);
          await execute('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [convId]);
          emitToUser(u.id, 'message:new', {
            conversation_id: convId,
            message: {
              id: resMsg.lastID,
              conversation_id: convId,
              sender_id: sys.id,
              sender_username: 'system',
              sender_display_name: sys.display_name,
              content: cleanContent,
              is_system_notice: false,
              reactions: [],
              reply_to: null,
              created_at: new Date().toISOString()
            }
          });
          count++;
        }
      }
      return res.json({ message: `System DM broadcast sent to ${count} users!` });
    }
  } catch (err) {
    console.error('Admin DM broadcast error:', err);
    return res.status(500).json({ error: 'Failed to broadcast system message' });
  }
});

export default router;
