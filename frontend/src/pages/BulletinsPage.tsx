import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useRealtime } from '../context/RealtimeContext';
import { Megaphone, Send, Trash2, MessageCircle, Clock, Smile, Globe, Users, Sparkles } from 'lucide-react';
import { formatSmartNotificationTime } from '../utils/dateUtils';

interface Bulletin {
  id: number;
  user_id: number;
  subject: string;
  body: string;
  mood: string;
  visibility: 'friends' | 'public';
  expires_at: string;
  created_at: string;
  username: string;
  display_name?: string;
  avatar_url?: string;
  reply_count?: number;
}

interface BulletinReply {
  id: number;
  bulletin_id: number;
  user_id: number;
  content: string;
  created_at: string;
  username: string;
  display_name?: string;
  avatar_url?: string;
}

const MOOD_PRESETS = ['✨ Cozy', '🎵 Listening to music', '☕ Caffeinated', '🎮 Gaming', '📚 Reading', '💭 Late night thoughts', '🌙 Sleepy'];

function formatCountdown(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const totalHours = Math.floor(ms / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}d ${hours}h left`;
  if (totalHours >= 1) return `${totalHours}h left`;
  const mins = Math.max(1, Math.floor(ms / 60000));
  return `${mins}m left`;
}

export const BulletinsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();
  const [searchParams] = useSearchParams();
  const targetIdParam = searchParams.get('id');

  const [bulletins, setBulletins] = useState<Bulletin[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextBeforeId, setNextBeforeId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moduleDisabled, setModuleDisabled] = useState(false);

  // Composer state
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState('');
  const [durationHours, setDurationHours] = useState<number>(72);
  const [visibility, setVisibility] = useState<'friends' | 'public'>('friends');
  const [isPosting, setIsPosting] = useState(false);

  // Expanded replies per bulletin
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [repliesMap, setRepliesMap] = useState<Record<number, BulletinReply[]>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [submittingReplyId, setSubmittingReplyId] = useState<number | null>(null);

  const loadBulletins = async (beforeId?: number | null) => {
    if (!user) return;
    if (beforeId) setIsLoadingMore(true);
    else setIsLoading(true);

    try {
      const params = new URLSearchParams({ limit: '25' });
      if (beforeId) params.set('before_id', String(beforeId));
      const res = await fetch(`/api/bulletins?${params.toString()}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.status === 403) {
        setModuleDisabled(true);
        return;
      }
      const data = await res.json();
      if (res.ok) {
        const incoming: Bulletin[] = Array.isArray(data.bulletins) ? data.bulletins : [];
        if (beforeId) {
          setBulletins(prev => {
            const seen = new Set(prev.map(b => b.id));
            return [...prev, ...incoming.filter(b => !seen.has(b.id))];
          });
        } else {
          setBulletins(incoming);
        }
        setHasMore(Boolean(data.has_more));
        setNextBeforeId(data.next_before_id ?? null);
      }
    } catch {
      showToast('Failed to load Friend Bulletins', 'error');
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  const loadReplies = async (bulletinId: number) => {
    try {
      const res = await fetch(`/api/bulletins/${bulletinId}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        setRepliesMap(prev => ({ ...prev, [bulletinId]: data.replies || [] }));
        if (data.bulletin) {
          setBulletins(prev => {
            if (prev.some(b => b.id === data.bulletin.id)) return prev;
            return [{ ...data.bulletin, reply_count: (data.replies || []).length }, ...prev];
          });
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (user) {
      loadBulletins();
    } else {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user && targetIdParam) {
      const idNum = Number(targetIdParam);
      if (Number.isFinite(idNum) && idNum > 0) {
        setExpandedIds(prev => ({ ...prev, [idNum]: true }));
        loadReplies(idNum);
      }
    }
  }, [user?.id, targetIdParam]);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribe('bulletin:new', (payload: any) => {
      const b = payload?.bulletin;
      if (!b || !b.id) return;
      setBulletins(prev => (prev.some(item => item.id === b.id) ? prev : [b, ...prev]));
    });
    return () => unsub();
  }, [subscribe, user?.id]);

  const handleCreateBulletin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) {
      showToast('Please enter both a subject and a bulletin message.', 'error');
      return;
    }
    setIsPosting(true);
    try {
      const res = await fetch('/api/bulletins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          subject: subject.trim(),
          body: body.trim(),
          mood: mood.trim(),
          duration_hours: durationHours,
          visibility
        })
      });
      const data = await res.json();
      if (res.ok && data.bulletin) {
        setBulletins(prev => (prev.some(b => b.id === data.bulletin.id) ? prev : [data.bulletin, ...prev]));
        setSubject('');
        setBody('');
        setMood('');
        showToast('Bulletin pinned to your friends’ board!', 'success');
      } else {
        showToast(data.error || 'Failed to post bulletin', 'error');
      }
    } catch {
      showToast('Error posting bulletin', 'error');
    } finally {
      setIsPosting(false);
    }
  };

  const handleToggleReplies = (bulletinId: number) => {
    const nextOpen = !expandedIds[bulletinId];
    setExpandedIds(prev => ({ ...prev, [bulletinId]: nextOpen }));
    if (nextOpen && !repliesMap[bulletinId]) {
      loadReplies(bulletinId);
    }
  };

  const handlePostReply = async (e: React.FormEvent, bulletinId: number) => {
    e.preventDefault();
    const content = (replyDrafts[bulletinId] || '').trim();
    if (!content) return;
    setSubmittingReplyId(bulletinId);
    try {
      const res = await fetch(`/api/bulletins/${bulletinId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        setRepliesMap(prev => ({
          ...prev,
          [bulletinId]: [...(prev[bulletinId] || []), data.reply]
        }));
        setBulletins(prev =>
          prev.map(b =>
            b.id === bulletinId ? { ...b, reply_count: (b.reply_count || 0) + 1 } : b
          )
        );
        setReplyDrafts(prev => ({ ...prev, [bulletinId]: '' }));
      } else {
        showToast(data.error || 'Failed to post reply', 'error');
      }
    } catch {
      showToast('Error posting reply', 'error');
    } finally {
      setSubmittingReplyId(null);
    }
  };

  const handleDeleteBulletin = async (bulletinId: number) => {
    try {
      const res = await fetch(`/api/bulletins/${bulletinId}`, {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      if (res.ok) {
        setBulletins(prev => prev.filter(b => b.id !== bulletinId));
        showToast('Bulletin deleted', 'info');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Failed to delete bulletin', 'error');
      }
    } catch {
      showToast('Error deleting bulletin', 'error');
    }
  };

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <h2>Sign In Required</h2>
        <p style={{ opacity: 0.8 }}>Please log in to view and post Friend Bulletins.</p>
        <Link to="/login" className="btn-primary" style={{ marginTop: '1rem', display: 'inline-block', textDecoration: 'none' }}>
          Go to Login
        </Link>
      </div>
    );
  }

  if (moduleDisabled) {
    return (
      <div className="nook-panel" style={{ maxWidth: '640px', margin: '3rem auto', textAlign: 'center', padding: '2.5rem' }}>
        <Megaphone size={36} color="var(--accent-color)" style={{ marginBottom: '0.75rem' }} />
        <h2>Friend Bulletins Disabled</h2>
        <p style={{ opacity: 0.8 }}>The site administrator has turned off Friend Bulletins.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '880px', margin: '2rem auto', padding: '0 1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.9rem', fontWeight: 900, margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Megaphone size={26} color="var(--accent-color)" />
            <span>Friend Bulletins</span>
          </h1>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '0.3rem 0 0' }}>
            Classic MySpace-style ephemeral notes, quizzes, and updates shared with your circle.
          </p>
        </div>
        <Link to="/" className="btn-secondary" style={{ textDecoration: 'none', fontSize: '0.85rem' }}>
          Back to Home Hub
        </Link>
      </div>

      {/* Bulletin Composer */}
      <div className="nook-panel" style={{ marginBottom: '1.75rem', border: '1px solid var(--accent-color)' }}>
        <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Sparkles size={18} color="var(--accent-color)" />
          <span>Post a New Bulletin</span>
        </div>

        <form onSubmit={handleCreateBulletin} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Subject</label>
            <input
              type="text"
              maxLength={120}
              required
              placeholder="e.g. Weekend cozy game night / Life update!"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              style={{ width: '100%', padding: '0.65rem 0.8rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.3rem' }}>Message</label>
            <textarea
              rows={4}
              maxLength={4000}
              required
              placeholder="Write a note, life survey, hangout invite, or announcement for your friends..."
              value={body}
              onChange={e => setBody(e.target.value)}
              style={{ width: '100%', padding: '0.7rem 0.8rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', boxSizing: 'border-box', resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 200px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                <Smile size={14} />
                <span>Mood Tag (Optional)</span>
              </label>
              <input
                type="text"
                maxLength={40}
                placeholder="e.g. ✨ Feeling creative"
                value={mood}
                onChange={e => setMood(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                <Clock size={14} />
                <span>Expires In</span>
              </label>
              <select
                value={durationHours}
                onChange={e => setDurationHours(Number(e.target.value))}
                style={{ padding: '0.52rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
              >
                <option value={24}>24 Hours</option>
                <option value={72}>3 Days</option>
                <option value={168}>7 Days</option>
                <option value={240}>10 Days</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Visibility</label>
              <select
                value={visibility}
                onChange={e => setVisibility(e.target.value as 'friends' | 'public')}
                style={{ padding: '0.52rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
              >
                <option value="friends">Friends Only</option>
                <option value="public">Public + Friends</option>
              </select>
            </div>

            <button type="submit" disabled={isPosting} className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <Send size={15} />
              <span>{isPosting ? 'Posting...' : 'Post Bulletin'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {MOOD_PRESETS.map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setMood(preset)}
                className="btn-secondary"
                style={{ fontSize: '0.73rem', padding: '0.2rem 0.55rem', opacity: mood === preset ? 1 : 0.78 }}
              >
                {preset}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* Bulletins List */}
      {isLoading ? (
        <div className="nook-panel" style={{ textAlign: 'center', padding: '2.5rem', opacity: 0.7 }}>
          Loading Friend Bulletins...
        </div>
      ) : bulletins.length === 0 ? (
        <div className="nook-panel" style={{ textAlign: 'center', padding: '2.5rem', opacity: 0.75 }}>
          No active bulletins right now. Post the first one above!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {bulletins.map(b => {
            const isExpanded = Boolean(expandedIds[b.id]);
            const replies = repliesMap[b.id] || [];
            const canDelete = b.user_id === user.id || user.role === 'admin';
            return (
              <div key={b.id} className="nook-panel" style={{ border: Number(targetIdParam) === b.id ? '2px solid var(--accent-color)' : undefined }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Link to={`/nook/${b.username}`} style={{ textDecoration: 'none' }}>
                      {b.avatar_url ? (
                        <img src={b.avatar_url} alt={b.username} style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent-color)' }} />
                      ) : (
                        <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                          {(b.display_name || b.username).slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </Link>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800 }}>{b.subject}</h3>
                      <div style={{ fontSize: '0.78rem', opacity: 0.75, display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                        <Link to={`/nook/${b.username}`} style={{ color: 'var(--accent-color)', textDecoration: 'none', fontWeight: 700 }}>
                          {b.display_name || b.username} (@{b.username})
                        </Link>
                        <span>•</span>
                        <span>{formatSmartNotificationTime(b.created_at)}</span>
                        <span>•</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          {b.visibility === 'public' ? <Globe size={12} /> : <Users size={12} />}
                          <span>{b.visibility === 'public' ? 'Public' : 'Friends'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {b.mood && (
                      <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '999px', background: 'rgba(99, 102, 241, 0.18)', border: '1px solid var(--accent-color)', fontWeight: 600 }}>
                        {b.mood}
                      </span>
                    )}
                    <span style={{ fontSize: '0.74rem', padding: '0.2rem 0.55rem', borderRadius: '999px', background: 'rgba(255,255,255,0.08)', opacity: 0.85, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Clock size={12} />
                      <span>{formatCountdown(b.expires_at)}</span>
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBulletin(b.id)}
                        className="btn-secondary"
                        style={{ padding: '0.28rem 0.5rem', color: '#f87171' }}
                        title="Delete Bulletin"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55, fontSize: '0.94rem', marginBottom: '0.9rem' }}>
                  {b.body}
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.65rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => handleToggleReplies(b.id)}
                    className="btn-secondary"
                    style={{ fontSize: '0.8rem', padding: '0.32rem 0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <MessageCircle size={14} />
                    <span>
                      {isExpanded ? 'Hide' : 'Show'} Replies ({replies.length > 0 ? replies.length : (b.reply_count || 0)})
                    </span>
                  </button>
                </div>

                {isExpanded && (
                  <div style={{ marginTop: '0.85rem', paddingLeft: '0.75rem', borderLeft: '2px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {replies.length === 0 ? (
                      <div style={{ fontSize: '0.82rem', opacity: 0.65 }}>No replies yet. Be the first!</div>
                    ) : (
                      replies.map(r => (
                        <div key={r.id} style={{ background: 'rgba(0,0,0,0.22)', padding: '0.55rem 0.75rem', borderRadius: '8px' }}>
                          <div style={{ fontSize: '0.76rem', opacity: 0.75, marginBottom: '0.2rem' }}>
                            <Link to={`/nook/${r.username}`} style={{ color: 'var(--accent-color)', textDecoration: 'none', fontWeight: 700 }}>
                              @{r.username}
                            </Link>{' '}
                            • {formatSmartNotificationTime(r.created_at)}
                          </div>
                          <div style={{ fontSize: '0.86rem', whiteSpace: 'pre-wrap' }}>{r.content}</div>
                        </div>
                      ))
                    )}

                    <form onSubmit={(e) => handlePostReply(e, b.id)} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                      <input
                        type="text"
                        maxLength={1500}
                        placeholder="Write a reply..."
                        value={replyDrafts[b.id] || ''}
                        onChange={e => setReplyDrafts(prev => ({ ...prev, [b.id]: e.target.value }))}
                        style={{ flex: 1, padding: '0.45rem 0.7rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                      />
                      <button
                        type="submit"
                        disabled={submittingReplyId === b.id}
                        className="btn-primary"
                        style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem' }}
                      >
                        {submittingReplyId === b.id ? 'Sending...' : 'Reply'}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}

          {hasMore && nextBeforeId && (
            <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => loadBulletins(nextBeforeId)}
                className="btn-secondary"
              >
                {isLoadingMore ? 'Loading...' : 'Load Older Bulletins'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
