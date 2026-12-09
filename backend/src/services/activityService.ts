import { execute, queryOne } from '../db/connection';
import { getCachedSettingsSync } from './settingsCache';
import { emitToAcceptedFriends } from './realtimeService';

export type ActivityEventType =
  | 'bulletin_post'
  | 'theme_change'
  | 'status_update'
  | 'guestbook_sign'
  | 'friendship'
  | 'media_upload';

export async function recordActivityEvent(
  userId: number,
  eventType: ActivityEventType,
  summary: string,
  metadata: Record<string, any> = {},
  visibility: 'friends' | 'public' = 'friends'
): Promise<void> {
  try {
    if (!getCachedSettingsSync().module_activity_feed_enabled) {
      return;
    }

    const res = await execute(
      `INSERT INTO activity_events (user_id, event_type, summary, metadata_json, visibility)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, eventType, summary.slice(0, 300), JSON.stringify(metadata || {}), visibility]
    );

    const actor = await queryOne<any>(
      'SELECT username, display_name, avatar_url FROM users WHERE id = ?',
      [userId]
    );

    if (actor) {
      await emitToAcceptedFriends(userId, 'activity:new', {
        id: res.lastID,
        user_id: userId,
        event_type: eventType,
        summary,
        metadata,
        visibility,
        created_at: new Date().toISOString(),
        username: actor.username,
        display_name: actor.display_name,
        avatar_url: actor.avatar_url
      });
    }
  } catch (err) {
    console.error('[ActivityService] Failed to record activity event:', err);
  }
}
