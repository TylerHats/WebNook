import fs from 'fs';
import path from 'path';
import { execute, query, queryOne, uploadsDir } from './connection';

function inferMimeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.flac': 'audio/flac',
    '.webm': 'audio/webm'
  };
  return map[ext] || 'application/octet-stream';
}

function extractUploadBasenames(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/\/uploads\/([A-Za-z0-9._-]+)/g) || [];
  return Array.from(new Set(matches.map(m => path.basename(m))));
}

async function backfillUploadRecord(
  filename: string,
  userId: number,
  kind: string,
  conversationId: number | null = null
) {
  if (!filename || !userId) return;
  const clean = path.basename(filename.split('?')[0]);
  if (!clean) return;
  let sizeBytes = 0;
  try {
    const full = path.join(uploadsDir, clean);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      sizeBytes = fs.statSync(full).size;
    }
  } catch {}
  try {
    await execute(
      `INSERT OR IGNORE INTO uploads (filename, user_id, kind, mime_type, size_bytes, original_name, conversation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [clean, userId, kind, inferMimeFromFilename(clean), sizeBytes, clean, conversationId]
    );
  } catch {}
}

interface Migration {
  version: number;
  name: string;
  up: () => Promise<void>;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: async () => {
      await execute(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          display_name TEXT,
          bio TEXT,
          avatar_url TEXT,
          banner_url TEXT,
          status_message TEXT,
          status_emoji TEXT,
          role TEXT DEFAULT 'user',
          is_totp_enabled INTEGER DEFAULT 0,
          totp_secret TEXT,
          privacy_default TEXT DEFAULT 'private',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS passkey_credentials (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          public_key TEXT NOT NULL,
          counter INTEGER NOT NULL,
          transports TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS password_resets (
          token TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS nooks (
          user_id INTEGER PRIMARY KEY,
          theme TEXT DEFAULT 'glassmorphism',
          custom_css TEXT DEFAULT '',
          bg_color TEXT DEFAULT '#12131C',
          text_color TEXT DEFAULT '#ffffff',
          accent_color TEXT DEFAULT '#6366f1',
          bg_music_url TEXT DEFAULT '',
          bg_music_title TEXT DEFAULT '',
          visibility_nook TEXT DEFAULT 'private',
          visibility_widgets TEXT DEFAULT 'friends',
          visibility_guestbook TEXT DEFAULT 'friends',
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS nook_widgets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          widget_type TEXT NOT NULL,
          title TEXT,
          position_order INTEGER DEFAULT 0,
          column_name TEXT DEFAULT 'left',
          config_json TEXT DEFAULT '{}',
          is_enabled INTEGER DEFAULT 1,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS nook_stickers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          sticker_url TEXT NOT NULL,
          pos_x REAL DEFAULT 50,
          pos_y REAL DEFAULT 50,
          scale REAL DEFAULT 1.0,
          rotation REAL DEFAULT 0,
          z_index INTEGER DEFAULT 10,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS friends (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          friend_id INTEGER NOT NULL,
          status TEXT DEFAULT 'pending',
          top_position INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, friend_id)
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS guestbook_entries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nook_user_id INTEGER NOT NULL,
          author_user_id INTEGER NOT NULL,
          content TEXT NOT NULL,
          status TEXT DEFAULT 'approved',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(nook_user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY(author_user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      await execute(`
        CREATE TABLE IF NOT EXISTS system_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);
    }
  },
  {
    version: 2,
    name: 'user_disable_columns',
    up: async () => {
      try {
        await execute('ALTER TABLE users ADD COLUMN is_disabled INTEGER DEFAULT 0');
      } catch (e) {}
      try {
        await execute('ALTER TABLE users ADD COLUMN disabled_reason TEXT DEFAULT ""');
      } catch (e) {}
    }
  },
  {
    version: 3,
    name: 'email_verification_and_onboarding',
    up: async () => {
      try {
        await execute('ALTER TABLE users ADD COLUMN is_email_verified INTEGER DEFAULT 0');
      } catch (e) {}
      try {
        await execute('ALTER TABLE users ADD COLUMN onboarding_completed INTEGER DEFAULT 0');
      } catch (e) {}
      await execute(`
        CREATE TABLE IF NOT EXISTS email_verifications (
          token TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
    }
  },
  {
    version: 4,
    name: 'v1.2.0_features_and_notifications',
    up: async () => {
      await execute(`
        CREATE TABLE IF NOT EXISTS notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          type TEXT NOT NULL,
          sender_id INTEGER,
          title TEXT,
          message TEXT,
          link_url TEXT,
          is_read INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      try { await execute('ALTER TABLE users ADD COLUMN notify_email_guestbook INTEGER DEFAULT 1'); } catch (e) {}
      try { await execute('ALTER TABLE users ADD COLUMN notify_email_friends INTEGER DEFAULT 1'); } catch (e) {}

      try { await execute('ALTER TABLE nooks ADD COLUMN steam_id64 TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN spotify_track_url TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN apple_music_url TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN card_visibility_json TEXT DEFAULT "{}"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN card_colors_json TEXT DEFAULT "{}"'); } catch (e) {}

      try { await execute('ALTER TABLE nook_stickers ADD COLUMN layer TEXT DEFAULT "above_cards"'); } catch (e) {}

      try { await execute('ALTER TABLE friends ADD COLUMN is_favorite INTEGER DEFAULT 0'); } catch (e) {}
    }
  },
  {
    version: 5,
    name: 'v1.5.0_nook_columns',
    up: async () => {
      try { await execute('ALTER TABLE nooks ADD COLUMN steam_display_mode TEXT DEFAULT "both"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN music_tracks_json TEXT DEFAULT "[]"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN top_songs_json TEXT DEFAULT "[]"'); } catch (e) {}
    }
  },
  {
    version: 6,
    name: 'v1.6.0_movies_books_spotify',
    up: async () => {
      try { await execute('ALTER TABLE nooks ADD COLUMN card_titles_json TEXT DEFAULT "{}"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN favorite_movies_json TEXT DEFAULT "[]"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN favorite_books_json TEXT DEFAULT "[]"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN storygraph_username TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN spotify_personal_mode TEXT DEFAULT "disabled"'); } catch (e) {}
      await execute(`
        CREATE TABLE IF NOT EXISTS spotify_user_tokens (
          user_id INTEGER PRIMARY KEY,
          access_token TEXT NOT NULL,
          refresh_token TEXT NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
    }
  },
  {
    version: 7,
    name: 'v1.9.0_unidirectional_friend_favorites',
    up: async () => {
      try { await execute('ALTER TABLE friends ADD COLUMN user_is_favorite INTEGER DEFAULT 0'); } catch (e) {}
      try { await execute('ALTER TABLE friends ADD COLUMN friend_is_favorite INTEGER DEFAULT 0'); } catch (e) {}
    }
  },
  {
    version: 8,
    name: 'v2.1.0_theme_sounds_and_animations',
    up: async () => {
      try { await execute('ALTER TABLE nooks ADD COLUMN theme_sounds_enabled INTEGER DEFAULT 1'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN theme_animations_enabled INTEGER DEFAULT 1'); } catch (e) {}
    }
  },
  {
    version: 9,
    name: 'v2.2.0_system_notifications_and_email_pref',
    up: async () => {
      try { await execute('ALTER TABLE users ADD COLUMN notify_email_system INTEGER DEFAULT 1'); } catch (e) {}
      try { await execute('ALTER TABLE notifications ADD COLUMN link_title TEXT DEFAULT ""'); } catch (e) {}
    }
  },
  {
    version: 10,
    name: 'v2.3.0_direct_messaging_and_group_chats',
    up: async () => {
      try { await execute('ALTER TABLE users ADD COLUMN notify_email_messages INTEGER DEFAULT 1'); } catch (e) {}
      await execute(`
        CREATE TABLE IF NOT EXISTS conversations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL,
          name TEXT DEFAULT '',
          creator_user_id INTEGER NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await execute(`
        CREATE TABLE IF NOT EXISTS conversation_members (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          conversation_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          is_muted INTEGER DEFAULT 0,
          last_read_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(conversation_id, user_id)
        )
      `);
      await execute(`
        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          conversation_id INTEGER NOT NULL,
          sender_id INTEGER NOT NULL,
          content TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Seed System Bot user
      const systemUser = await queryOne<any>('SELECT id FROM users WHERE username = "system"');
      if (!systemUser) {
        try {
          await execute(
            'INSERT INTO users (username, email, password_hash, display_name, role, is_email_verified, onboarding_completed) VALUES ("system", "system@webnook.local", "DISABLED", "System Announcement 🤖", "system", 1, 1)'
          );
        } catch (e) {}
      }
    }
  },
  {
    version: 11,
    name: 'v2.4.0_group_chat_settings_and_inline_notices',
    up: async () => {
      try { await execute('ALTER TABLE conversations ADD COLUMN avatar_url TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE messages ADD COLUMN is_system_notice INTEGER DEFAULT 0'); } catch (e) {}
    }
  },
  {
    version: 12,
    name: 'v2.5.0_bug_reports_reactions_and_replies',
    up: async () => {
      try { await execute('ALTER TABLE users ADD COLUMN reaction_picker_json TEXT DEFAULT \'["👍","❤️","😂","🔥","😮","🎉"]\''); } catch (e) {}
      try { await execute('ALTER TABLE users ADD COLUMN default_reaction TEXT DEFAULT "❤️"'); } catch (e) {}
      try { await execute('ALTER TABLE messages ADD COLUMN reply_to_id INTEGER DEFAULT NULL'); } catch (e) {}
      await execute(`
        CREATE TABLE IF NOT EXISTS message_reactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          message_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          emoji TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(message_id, user_id, emoji)
        )
      `);

      // Seed Bug Reports System Bot User
      const bugUser = await queryOne<any>('SELECT id FROM users WHERE username = "bug_reports"');
      if (!bugUser) {
        try {
          await execute(
            'INSERT INTO users (username, email, password_hash, display_name, role, is_email_verified, onboarding_completed) VALUES ("bug_reports", "bug_reports@webnook.local", "DISABLED", "Bug Reports & Support 🐛", "system", 1, 1)'
          );
        } catch (e) {}
      }
    }
  },
  {
    version: 13,
    name: 'v3.2.0_spotify_search_and_tab_titles',
    up: async () => {
      try {
        await execute('ALTER TABLE nooks ADD COLUMN steam_excluded_games_json TEXT DEFAULT "[]"');
      } catch (e) {}
    }
  },
  {
    version: 14,
    name: 'v3.4.0_legal_policies_sticker_anchors_and_indexes',
    up: async () => {
      // Legal Terms & Privacy acceptance tracking on users
      try { await execute('ALTER TABLE users ADD COLUMN terms_accepted_version TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE users ADD COLUMN terms_accepted_at DATETIME DEFAULT NULL'); } catch (e) {}

      // Dual-anchor columns on nook_stickers for stable responsive anchoring
      try { await execute('ALTER TABLE nook_stickers ADD COLUMN anchor_type TEXT DEFAULT "container"'); } catch (e) {}
      try { await execute('ALTER TABLE nook_stickers ADD COLUMN anchor_id TEXT DEFAULT ""'); } catch (e) {}

      // Default legal settings seeded idempotently
      const todayIso = new Date().toISOString().slice(0, 10);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['legal_version', '1.0']);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['legal_effective_date', todayIso]);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['legal_min_age', '13']);

      // Performance indexes for hot queries
      const indexStatements = [
        'CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON messages(conversation_id, created_at)',
        'CREATE INDEX IF NOT EXISTS idx_conv_members_user ON conversation_members(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_conv_members_conv_user ON conversation_members(conversation_id, user_id)',
        'CREATE INDEX IF NOT EXISTS idx_message_reactions_msg ON message_reactions(message_id)',
        'CREATE INDEX IF NOT EXISTS idx_friends_user_status ON friends(user_id, status)',
        'CREATE INDEX IF NOT EXISTS idx_friends_friend_status ON friends(friend_id, status)',
        'CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at)',
        'CREATE INDEX IF NOT EXISTS idx_guestbook_nook_status ON guestbook_entries(nook_user_id, status, created_at)',
        'CREATE INDEX IF NOT EXISTS idx_guestbook_reactions_entry ON guestbook_reactions(entry_id)',
        'CREATE INDEX IF NOT EXISTS idx_nook_stickers_user ON nook_stickers(user_id)'
      ];
      for (const sql of indexStatements) {
        try { await execute(sql); } catch (e) {}
      }
    }
  },
  {
    version: 15,
    name: 'v3.5.0_security_perf_and_features',
    up: async () => {
      // 1. User session revocation & TOTP pending-secret columns
      try { await execute('ALTER TABLE users ADD COLUMN token_version INTEGER DEFAULT 1'); } catch (e) {}
      try { await execute('ALTER TABLE users ADD COLUMN totp_pending_secret TEXT DEFAULT NULL'); } catch (e) {}

      // Ensure legacy safety columns exist before backfilling uploads on fresh installs
      try { await execute('ALTER TABLE users ADD COLUMN avatar_original_url TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE users ADD COLUMN banner_original_url TEXT DEFAULT ""'); } catch (e) {}
      try { await execute('ALTER TABLE conversation_members ADD COLUMN is_pinned INTEGER DEFAULT 0'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN hobbies_json TEXT DEFAULT "[]"'); } catch (e) {}
      try { await execute('ALTER TABLE nooks ADD COLUMN card_layout_json TEXT DEFAULT "[]"'); } catch (e) {}

      // 2. Per-user unidirectional Top Friends position columns
      try { await execute('ALTER TABLE friends ADD COLUMN user_top_position INTEGER DEFAULT 0'); } catch (e) {}
      try { await execute('ALTER TABLE friends ADD COLUMN friend_top_position INTEGER DEFAULT 0'); } catch (e) {}
      try {
        await execute(`
          UPDATE friends SET
            user_top_position = CASE
              WHEN COALESCE(user_is_favorite, is_favorite, 0) = 1
              THEN CASE WHEN top_position > 0 THEN top_position ELSE 1 END
              ELSE 0
            END,
            friend_top_position = CASE
              WHEN COALESCE(friend_is_favorite, 0) = 1
              THEN CASE WHEN top_position > 0 THEN top_position ELSE 1 END
              ELSE 0
            END
        `);
      } catch (e) {}

      // 3. Server-side session revocation table
      await execute(`
        CREATE TABLE IF NOT EXISTS user_sessions (
          jti TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          user_agent TEXT DEFAULT '',
          ip_address TEXT DEFAULT '',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          expires_at TEXT NOT NULL,
          revoked_at DATETIME DEFAULT NULL,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      await execute('CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id, revoked_at)');
      await execute('CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at)');

      // 4. Invite-only registration tables
      await execute(`
        CREATE TABLE IF NOT EXISTS invite_codes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT UNIQUE NOT NULL,
          created_by INTEGER NOT NULL,
          label TEXT DEFAULT '',
          max_uses INTEGER DEFAULT 1,
          uses_count INTEGER DEFAULT 0,
          expires_at TEXT DEFAULT NULL,
          is_revoked INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      await execute('CREATE INDEX IF NOT EXISTS idx_invite_codes_code ON invite_codes(code)');

      await execute(`
        CREATE TABLE IF NOT EXISTS invite_code_redemptions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          invite_code_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          redeemed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(invite_code_id) REFERENCES invite_codes(id) ON DELETE CASCADE,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);

      // 5. Indexed uploads registry table + backfill from existing records
      await execute(`
        CREATE TABLE IF NOT EXISTS uploads (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          filename TEXT UNIQUE NOT NULL,
          user_id INTEGER NOT NULL,
          kind TEXT NOT NULL DEFAULT 'other',
          mime_type TEXT DEFAULT '',
          size_bytes INTEGER NOT NULL DEFAULT 0,
          original_name TEXT DEFAULT '',
          conversation_id INTEGER DEFAULT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      await execute('CREATE INDEX IF NOT EXISTS idx_uploads_filename ON uploads(filename)');
      await execute('CREATE INDEX IF NOT EXISTS idx_uploads_user ON uploads(user_id, created_at DESC)');
      await execute('CREATE INDEX IF NOT EXISTS idx_uploads_conv ON uploads(conversation_id)');

      try {
        const usersRows = await query<any>(
          'SELECT id, avatar_url, avatar_original_url, banner_url, banner_original_url FROM users'
        );
        for (const u of usersRows) {
          for (const f of extractUploadBasenames(u.avatar_url || '')) await backfillUploadRecord(f, u.id, 'avatar');
          for (const f of extractUploadBasenames(u.avatar_original_url || '')) await backfillUploadRecord(f, u.id, 'avatar_orig');
          for (const f of extractUploadBasenames(u.banner_url || '')) await backfillUploadRecord(f, u.id, 'banner');
          for (const f of extractUploadBasenames(u.banner_original_url || '')) await backfillUploadRecord(f, u.id, 'banner_orig');
        }

        const nookRows = await query<any>(
          'SELECT user_id, bg_music_url, music_tracks_json, card_layout_json FROM nooks'
        );
        for (const n of nookRows) {
          for (const f of extractUploadBasenames(n.bg_music_url || '')) await backfillUploadRecord(f, n.user_id, 'music');
          for (const f of extractUploadBasenames(n.music_tracks_json || '')) await backfillUploadRecord(f, n.user_id, 'music');
          for (const f of extractUploadBasenames(n.card_layout_json || '')) await backfillUploadRecord(f, n.user_id, 'media');
        }

        const stickerRows = await query<any>('SELECT user_id, sticker_url FROM nook_stickers');
        for (const s of stickerRows) {
          for (const f of extractUploadBasenames(s.sticker_url || '')) await backfillUploadRecord(f, s.user_id, 'sticker');
        }

        const groupRows = await query<any>(
          `SELECT id, creator_user_id, avatar_url FROM conversations WHERE type = 'group' AND avatar_url LIKE '%/uploads/%'`
        );
        for (const c of groupRows) {
          let ownerId = c.creator_user_id;
          const ownerExists = ownerId ? await queryOne<any>('SELECT id FROM users WHERE id = ?', [ownerId]) : null;
          if (!ownerExists) {
            const fallbackMember = await queryOne<any>(
              'SELECT user_id FROM conversation_members WHERE conversation_id = ? LIMIT 1',
              [c.id]
            );
            ownerId = fallbackMember?.user_id || 0;
          }
          if (ownerId) {
            for (const f of extractUploadBasenames(c.avatar_url || '')) {
              await backfillUploadRecord(f, ownerId, 'group_avatar', c.id);
            }
          }
        }
      } catch (backfillErr) {
        console.warn('[Migration v15] Partial upload backfill warning:', backfillErr);
      }

      // 6. Classic Friend Bulletins & Home Activity Feed tables
      await execute(`
        CREATE TABLE IF NOT EXISTS bulletins (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          subject TEXT NOT NULL,
          body TEXT NOT NULL,
          mood TEXT DEFAULT '',
          visibility TEXT NOT NULL DEFAULT 'friends',
          expires_at TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      await execute('CREATE INDEX IF NOT EXISTS idx_bulletins_user_created ON bulletins(user_id, created_at DESC)');
      await execute('CREATE INDEX IF NOT EXISTS idx_bulletins_expires ON bulletins(expires_at)');

      await execute(`
        CREATE TABLE IF NOT EXISTS bulletin_replies (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bulletin_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          content TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(bulletin_id) REFERENCES bulletins(id) ON DELETE CASCADE,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      await execute('CREATE INDEX IF NOT EXISTS idx_bulletin_replies_bulletin ON bulletin_replies(bulletin_id, created_at ASC)');

      await execute(`
        CREATE TABLE IF NOT EXISTS activity_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          event_type TEXT NOT NULL,
          summary TEXT NOT NULL,
          metadata_json TEXT DEFAULT '{}',
          visibility TEXT NOT NULL DEFAULT 'friends',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      await execute('CREATE INDEX IF NOT EXISTS idx_activity_user_created ON activity_events(user_id, created_at DESC)');
      await execute('CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_events(created_at DESC)');

      // 7. Message cursor pagination index + default feature flags + bug_reports type repair
      await execute('CREATE INDEX IF NOT EXISTS idx_messages_conv_id ON messages(conversation_id, id DESC)');

      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['invite_only_registration', 'false']);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['module_bulletins_enabled', 'true']);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['module_activity_feed_enabled', 'true']);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['module_media_library_enabled', 'true']);
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', ['media_quota_mb', '100']);

      try {
        await execute(
          `UPDATE conversations SET type = 'bug_reports' WHERE type != 'bug_reports' AND creator_user_id = 0 AND name LIKE '%Bug Reports%'`
        );
      } catch (e) {}
    }
  },
  {
    version: 16,
    name: 'v3.5.1_audit_hardening_and_indexes',
    up: async () => {
      // 1. Ensure guestbook_reactions and its index exist cleanly
      await execute(`
        CREATE TABLE IF NOT EXISTS guestbook_reactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entry_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          emoji TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(entry_id) REFERENCES guestbook_entries(id) ON DELETE CASCADE,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(entry_id, user_id, emoji)
        )
      `);

      // 2. Missing performance indexes across core tables
      const newIndexes = [
        'CREATE INDEX IF NOT EXISTS idx_guestbook_reactions_entry ON guestbook_reactions(entry_id)',
        'CREATE INDEX IF NOT EXISTS idx_nook_widgets_user_order ON nook_widgets(user_id, is_enabled, column_name, position_order)',
        'CREATE INDEX IF NOT EXISTS idx_messages_conv_sender_id ON messages(conversation_id, sender_id, id)',
        'CREATE INDEX IF NOT EXISTS idx_messages_conv_reply ON messages(conversation_id, reply_to_id)',
        'CREATE INDEX IF NOT EXISTS idx_conversations_type ON conversations(type)',
        'CREATE INDEX IF NOT EXISTS idx_bulletins_user_id ON bulletins(user_id, id DESC)',
        'CREATE INDEX IF NOT EXISTS idx_activity_user_id ON activity_events(user_id, id DESC)',
        'CREATE INDEX IF NOT EXISTS idx_invite_redemptions_code ON invite_code_redemptions(invite_code_id)',
        'CREATE INDEX IF NOT EXISTS idx_passkeys_user ON passkey_credentials(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_users_role_disabled ON users(role, is_disabled)'
      ];
      for (const sql of newIndexes) {
        try { await execute(sql); } catch (e) {}
      }

      // 3. Message-ID cursor read tracking for sub-second unread accuracy
      try {
        await execute('ALTER TABLE conversation_members ADD COLUMN last_read_message_id INTEGER DEFAULT 0');
      } catch (e) {}
      try {
        await execute(`
          UPDATE conversation_members
          SET last_read_message_id = COALESCE(
            (SELECT MAX(m.id) FROM messages m WHERE m.conversation_id = conversation_members.conversation_id AND m.created_at <= conversation_members.last_read_at),
            0
          )
        `);
      } catch (e) {}

      // 4. Bug Reports per-thread ownership tracking (supports arbitrary reply depth + welcome notices)
      try {
        await execute('ALTER TABLE messages ADD COLUMN thread_owner_id INTEGER DEFAULT NULL');
      } catch (e) {}
      try {
        await execute('CREATE INDEX IF NOT EXISTS idx_messages_conv_thread_owner ON messages(conversation_id, thread_owner_id, id)');
      } catch (e) {}
      try {
        const bugRows = await query<{ id: number; sender_id: number; reply_to_id: number | null }>(
          `SELECT m.id, m.sender_id, m.reply_to_id
           FROM messages m
           JOIN conversations c ON m.conversation_id = c.id
           WHERE c.type = 'bug_reports'
           ORDER BY m.id ASC`
        );
        const byId = new Map<number, { id: number; sender_id: number; reply_to_id: number | null }>();
        for (const r of bugRows) byId.set(r.id, r);
        for (const r of bugRows) {
          if (r.sender_id === 0) continue;
          let curr = r;
          const visited = new Set<number>([curr.id]);
          let depth = 0;
          while (curr.reply_to_id && depth < 100 && !visited.has(curr.reply_to_id)) {
            const parent = byId.get(curr.reply_to_id);
            if (!parent || parent.sender_id === 0) break;
            visited.add(parent.id);
            curr = parent;
            depth++;
          }
          const ownerId = curr.sender_id > 0 ? curr.sender_id : r.sender_id;
          await execute('UPDATE messages SET thread_owner_id = ? WHERE id = ?', [ownerId, r.id]);
        }
      } catch (e) {}

      // 5. Backfill pre-existing uploads referenced in nooks.custom_css and nook_widgets.config_json
      try {
        const customCssRows = await query<{ user_id: number; custom_css: string }>(
          'SELECT user_id, custom_css FROM nooks WHERE custom_css IS NOT NULL AND custom_css != ""'
        );
        for (const row of customCssRows) {
          for (const f of extractUploadBasenames(row.custom_css || '')) {
            await backfillUploadRecord(f, row.user_id, 'media');
          }
        }
        const widgetRows = await query<{ user_id: number; config_json: string }>(
          'SELECT user_id, config_json FROM nook_widgets WHERE config_json IS NOT NULL AND config_json != ""'
        );
        for (const row of widgetRows) {
          for (const f of extractUploadBasenames(row.config_json || '')) {
            await backfillUploadRecord(f, row.user_id, 'media');
          }
        }
      } catch (e) {}
    }
  },
  {
    version: 17,
    name: 'v3.7.0_media_overprovision_setting',
    up: async () => {
      await execute('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)', [
        'media_overprovision_pct',
        '10'
      ]);
    }
  }
];

export async function runMigrations() {
  await execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const currentVersionRow = await queryOne<{ max_version: number }>(
    'SELECT MAX(version) as max_version FROM schema_migrations'
  );
  const currentVersion = currentVersionRow?.max_version || 0;

  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      console.log(`Running migration v${migration.version}: ${migration.name}...`);
      await migration.up();
      await execute('INSERT INTO schema_migrations (version, name) VALUES (?, ?)', [
        migration.version,
        migration.name
      ]);
      console.log(`Migration v${migration.version} applied successfully.`);
    }
  }

  // Legacy safety alters run after initial schema migrations so fresh databases already have base tables
  try {
    await execute('ALTER TABLE users ADD COLUMN avatar_original_url TEXT DEFAULT ""');
  } catch (e) {}
  try {
    await execute('ALTER TABLE users ADD COLUMN banner_original_url TEXT DEFAULT ""');
  } catch (e) {}
  try {
    await execute('ALTER TABLE conversation_members ADD COLUMN is_pinned INTEGER DEFAULT 0');
  } catch (e) {}
  try {
    await execute('ALTER TABLE nooks ADD COLUMN hobbies_json TEXT DEFAULT "[]"');
  } catch (e) {}
  try {
    await execute('ALTER TABLE nooks ADD COLUMN card_layout_json TEXT DEFAULT "[]"');
  } catch (e) {}
  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS guestbook_reactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entry_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        emoji TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(entry_id) REFERENCES guestbook_entries(id) ON DELETE CASCADE,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(entry_id, user_id, emoji)
      )
    `);
  } catch (e) {}
}
