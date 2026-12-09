import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { useRealtime } from '../context/RealtimeContext';
import { Sparkles, Palette, Music, Users, Shield, UserPlus, LogIn, Heart, Home, Star, Smile, Film, BookOpen, MessageSquare, Bug, HardDrive, Megaphone, Activity, Clock } from 'lucide-react';
import { formatSmartNotificationTime } from '../utils/dateUtils';
import { ALL_THEMES } from '../themes/registry';

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { appName, features } = useBranding();
  const { subscribe } = useRealtime();
  const [activityEvents, setActivityEvents] = useState<any[]>([]);
  const [hasMoreActivity, setHasMoreActivity] = useState(false);
  const [nextActivityCursor, setNextActivityCursor] = useState<number | null>(null);
  const [recentBulletins, setRecentBulletins] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    if (features.activity_feed_enabled !== false) {
      fetch('/api/activity/feed?limit=15', { credentials: 'same-origin', cache: 'no-store' })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data && Array.isArray(data.events)) {
            setActivityEvents(data.events);
            setHasMoreActivity(Boolean(data.has_more));
            setNextActivityCursor(data.next_before_id ?? null);
          }
        })
        .catch(() => {});
    }
    if (features.bulletins_enabled !== false) {
      fetch('/api/bulletins?limit=5', { credentials: 'same-origin', cache: 'no-store' })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data && Array.isArray(data.bulletins)) {
            setRecentBulletins(data.bulletins);
          }
        })
        .catch(() => {});
    }
  }, [user?.id, features.activity_feed_enabled, features.bulletins_enabled]);

  useEffect(() => {
    if (!user) return;
    const unsubActivity = subscribe('activity:new', (payload: any) => {
      if (!payload || !payload.id) return;
      setActivityEvents(prev => (prev.some(e => e.id === payload.id) ? prev : [payload, ...prev].slice(0, 30)));
    });
    const unsubBulletin = subscribe('bulletin:new', (payload: any) => {
      const b = payload?.bulletin;
      if (!b || !b.id) return;
      setRecentBulletins(prev => (prev.some(item => item.id === b.id) ? prev : [b, ...prev].slice(0, 5)));
    });
    return () => {
      unsubActivity();
      unsubBulletin();
    };
  }, [subscribe, user?.id]);

  const handleLoadMoreActivity = async () => {
    if (!nextActivityCursor) return;
    try {
      const res = await fetch(`/api/activity/feed?limit=15&before_id=${nextActivityCursor}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        const incoming = Array.isArray(data.events) ? data.events : [];
        setActivityEvents(prev => {
          const seen = new Set(prev.map(e => e.id));
          return [...prev, ...incoming.filter((e: any) => !seen.has(e.id))];
        });
        setHasMoreActivity(Boolean(data.has_more));
        setNextActivityCursor(data.next_before_id ?? null);
      }
    } catch {}
  };

  return (
    <div style={{ minHeight: '90vh', padding: '2rem 1rem', maxWidth: '1050px', margin: '0 auto' }}>
      {/* Hero Welcome Panel - Kitschy & Cozy */}
      <div className="nook-panel" style={{ textAlign: 'center', padding: '3.5rem 2rem', marginBottom: '2.5rem', position: 'relative', overflow: 'hidden', border: '2px dashed var(--accent-color)' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(99, 102, 241, 0.15)', border: '1px solid var(--accent-color)', padding: '0.4rem 1rem', borderRadius: '20px', fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-color)', marginBottom: '1.25rem' }}>
          <Sparkles size={16} />
          <span>Your Friendly Personal Web Nook ✨</span>
        </div>

        <h1 style={{ fontSize: '2.8rem', fontWeight: 900, lineHeight: 1.2, marginBottom: '1rem' }}>
          Welcome Home to {appName}! 🏡
        </h1>
        <p style={{ fontSize: '1.15rem', opacity: 0.85, maxWidth: '720px', margin: '0 auto 2rem', lineHeight: 1.6 }}>
          A cozy, private online space for you and your favorite people. Decorate your profile, pick cute themes, add stickers, play background music, chat in real-time, and swap notes in guestbooks!
        </p>

        {user ? (
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={`/nook/${user.username}`} className="btn-primary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <Home size={18} />
              <span>Step Inside My Nook (@{user.username})</span>
            </Link>
            <Link to="/messages" className="btn-secondary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <MessageSquare size={18} />
              <span>Open Messages</span>
            </Link>
            <Link to="/customize" className="btn-secondary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <Palette size={18} />
              <span>Decorate Profile</span>
            </Link>
            {features.bulletins_enabled !== false && (
              <Link to="/bulletins" className="btn-secondary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <Megaphone size={18} />
                <span>Friend Bulletins</span>
              </Link>
            )}
            {features.media_library_enabled !== false && (
              <Link to="/media" className="btn-secondary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <HardDrive size={18} />
                <span>Media Library</span>
              </Link>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" className="btn-primary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <UserPlus size={18} />
              <span>Create My Nook</span>
            </Link>
            <Link to="/login" className="btn-secondary" style={{ padding: '0.75rem 1.75rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <LogIn size={18} />
              <span>Welcome Back (Sign In)</span>
            </Link>
          </div>
        )}
      </div>

      {/* Friend Circle Hub: Activity Feed & Bulletins (Authenticated & Enabled) */}
      {user && (features.activity_feed_enabled !== false || features.bulletins_enabled !== false) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '2.5rem' }}>
          {features.activity_feed_enabled !== false && (
            <div className="nook-panel">
              <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Activity size={18} color="var(--accent-color)" />
                <span>Friend Circle Activity Feed</span>
              </div>
              {activityEvents.length === 0 ? (
                <p style={{ fontSize: '0.86rem', opacity: 0.72, margin: 0 }}>
                  No recent friend activity yet — customize your Nook, post a bulletin, or add friends!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '340px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                  {activityEvents.map(ev => (
                    <div key={ev.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '0.55rem 0.65rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)' }}>
                      <Link to={`/nook/${ev.username}`} style={{ textDecoration: 'none', flexShrink: 0 }}>
                        {ev.avatar_url ? (
                          <img src={ev.avatar_url} alt={ev.username} style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem' }}>
                            {(ev.display_name || ev.username || '?').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </Link>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.84rem', lineHeight: 1.4 }}>
                          <Link to={`/nook/${ev.username}`} style={{ color: 'var(--accent-color)', textDecoration: 'none', fontWeight: 700 }}>
                            @{ev.username}
                          </Link>{' '}
                          <span>{ev.summary}</span>
                        </div>
                        <div style={{ fontSize: '0.72rem', opacity: 0.62, marginTop: '0.15rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={11} />
                          <span>{formatSmartNotificationTime(ev.created_at)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {hasMoreActivity && (
                    <button type="button" onClick={handleLoadMoreActivity} className="btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem', alignSelf: 'center' }}>
                      Load Older Activity
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {features.bulletins_enabled !== false && (
            <div className="nook-panel">
              <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Megaphone size={18} color="var(--accent-color)" />
                  <span>Latest Friend Bulletins</span>
                </div>
                <Link to="/bulletins" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.28rem 0.65rem', textDecoration: 'none' }}>
                  View Board / Post
                </Link>
              </div>
              {recentBulletins.length === 0 ? (
                <p style={{ fontSize: '0.86rem', opacity: 0.72, margin: 0 }}>
                  No active bulletins right now. <Link to="/bulletins" style={{ color: 'var(--accent-color)' }}>Post a bulletin</Link> for your friends!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {recentBulletins.map(b => (
                    <Link
                      key={b.id}
                      to={`/bulletins?id=${b.id}`}
                      style={{
                        textDecoration: 'none',
                        color: 'inherit',
                        display: 'block',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '8px',
                        background: 'rgba(0,0,0,0.2)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                        <strong style={{ fontSize: '0.88rem' }}>{b.subject}</strong>
                        {b.mood && (
                          <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.45rem', borderRadius: '999px', background: 'rgba(99, 102, 241, 0.2)', color: 'var(--accent-color)' }}>
                            {b.mood}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', opacity: 0.72 }}>
                        by @{b.username} • {formatSmartNotificationTime(b.created_at)} • {b.reply_count || 0} repl{b.reply_count === 1 ? 'y' : 'ies'}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Feature Showcase Grid - Friendly Layperson Copy */}
      <h2 style={{ fontSize: '1.5rem', fontWeight: 800, textAlign: 'center', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
        <Star size={22} color="var(--accent-color)" />
        <span>Fun Things You Can Do Here</span>
        <Star size={22} color="var(--accent-color)" />
      </h2>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '3rem' }}>
        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: 'var(--accent-color)' }}>
            <MessageSquare size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Cozy Direct & Group Messaging</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            Chat 1-on-1 with accepted friends or create group chats with custom icons! Messages are styled after each person's unique Nook theme.
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(236, 72, 153, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#ec4899' }}>
            <Smile size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Emoji Reactions & Message Replies</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            React with custom emoji pickers, double-tap messages for quick reactions, and reply directly to messages with quote previews!
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#ef4444' }}>
            <Bug size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Direct Bug Reports & Support</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            Need help or noticed an issue? Send feedback straight to site admins in your private Bug Reports channel for fast support.
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(34, 197, 94, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#22c55e' }}>
            <Music size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Continuous Playlist Music Player</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            Upload custom MP3 audio files or search Spotify to create music playlists with automatic track autoplay, continuous playback, and looping!
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: 'var(--accent-color)' }}>
            <Palette size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Visual Sticker Studio</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            Drag, rotate, scale, and layer cute stickers anywhere over your live Nook page preview with our real-time Sticker Studio!
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(244, 63, 94, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#f43f5e' }}>
            <Sparkles size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>{ALL_THEMES.length} Unique Themes &amp; Sound FX</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            Pick from {ALL_THEMES.length} handcrafted themes (Cozy Cat Café, Greenhouse, VHS Mallwave, Orbital Nebula, Fireworks &amp; more) with toggleable audio FX &amp; ambient animations!
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(168, 85, 247, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#a855f7' }}>
            <Heart size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Top Friends & Guestbook</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            Showcase your best friends in a special profile grid, write friendly notes in guestbooks, and see who favorited you!
          </p>
        </div>

        <div className="nook-panel">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(234, 179, 8, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#eab308' }}>
            <Shield size={26} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Safe, Private & Peace-of-Mind Backups</h3>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, lineHeight: 1.5 }}>
            No ads, no algorithms, hardware Passkey security, plus automated scheduled backups to keep your Nook data completely safe!
          </p>
        </div>
      </div>
    </div>
  );
};
