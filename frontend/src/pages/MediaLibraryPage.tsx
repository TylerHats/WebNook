import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../utils/clipboard';
import { HardDrive, Upload, Trash2, Copy, Music, Film, CheckCircle2, Sparkles, RefreshCw, AlertTriangle } from 'lucide-react';

interface MediaItem {
  id: number;
  filename: string;
  kind: string;
  mime_type: string;
  size_bytes: number;
  original_name?: string;
  created_at: string;
  url: string;
  poster_url?: string;
  in_use: boolean;
}

interface QuotaInfo {
  usedBytes: number;
  quotaBytes: number;
  quotaMb: number;
  overprovisionPct?: number;
  hardCapBytes?: number;
  hardCapMb?: number;
  percentUsed: number;
  overQuota?: boolean;
  fileCount: number;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MediaLibraryPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [files, setFiles] = useState<MediaItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [filter, setFilter] = useState<'all' | 'images' | 'videos' | 'audio' | 'unused'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [moduleDisabled, setModuleDisabled] = useState(false);

  const loadMedia = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/media', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.status === 403) {
        setModuleDisabled(true);
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setFiles(Array.isArray(data.files) ? data.files : []);
        setQuota(data.quota || null);
      } else {
        showToast(data.error || 'Failed to load Media Library', 'error');
      }
    } catch {
      showToast('Failed to load Media Library', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadMedia();
    } else {
      setIsLoading(false);
    }
  }, [user?.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const inputEl = e.target;
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.file) {
        setFiles(prev => [data.file, ...prev]);
        if (data.quota) setQuota(data.quota);
        if (data.over_quota && data.quota_warning) {
          showToast(data.quota_warning, 'warning');
        } else {
          showToast(data.message || 'Uploaded to Media Library!', 'success');
        }
      } else {
        if (data.quota) setQuota(data.quota);
        showToast(data.error || 'Upload failed', 'error');
      }
    } catch {
      showToast('Error uploading media file', 'error');
    } finally {
      setIsUploading(false);
      inputEl.value = '';
    }
  };

  const handleCleanupUnused = async () => {
    setIsCleaning(true);
    try {
      const res = await fetch('/api/media/cleanup-orphans', {
        method: 'POST',
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || 'Unused media cleaned up!', 'success');
        await loadMedia();
      } else {
        showToast(data.error || 'Failed to clean unused media', 'error');
      }
    } catch {
      showToast('Error cleaning unused media', 'error');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleDelete = async (item: MediaItem, force = false) => {
    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/media/${item.id}${force ? '?force=true' : ''}`, {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.in_use && !force) {
        if (window.confirm(`"${item.original_name || item.filename}" is currently used on your Nook or in a group chat. Delete it anyway?`)) {
          await handleDelete(item, true);
        }
        return;
      }
      if (res.ok) {
        setFiles(prev => prev.filter(f => f.id !== item.id));
        if (data.quota) setQuota(data.quota);
        showToast('Media file deleted', 'info');
      } else {
        showToast(data.error || 'Failed to delete media file', 'error');
      }
    } catch {
      showToast('Error deleting media file', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyUrl = async (url: string) => {
    const fullUrl = `${window.location.origin}${url}`;
    const ok = await copyToClipboard(fullUrl);
    showToast(ok ? 'Media URL copied to clipboard!' : 'Failed to copy URL', ok ? 'info' : 'error');
  };

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <h2>Sign In Required</h2>
        <p style={{ opacity: 0.8 }}>Please log in to manage your Personal Media Library.</p>
        <Link to="/login" className="btn-primary" style={{ marginTop: '1rem', display: 'inline-block', textDecoration: 'none' }}>
          Go to Login
        </Link>
      </div>
    );
  }

  if (moduleDisabled) {
    return (
      <div className="nook-panel" style={{ maxWidth: '640px', margin: '3rem auto', textAlign: 'center', padding: '2.5rem' }}>
        <HardDrive size={36} color="var(--accent-color)" style={{ marginBottom: '0.75rem' }} />
        <h2>Media Library Disabled</h2>
        <p style={{ opacity: 0.8 }}>The site administrator has turned off the Personal Media Library module.</p>
      </div>
    );
  }

  const visibleFiles = files.filter(f => f.kind !== 'media_poster');
  const unusedCount = visibleFiles.filter(f => !f.in_use).length;
  const filteredFiles = visibleFiles.filter(f => {
    if (filter === 'images') return f.mime_type?.startsWith('image/');
    if (filter === 'videos') return f.mime_type?.startsWith('video/');
    if (filter === 'audio') return f.mime_type?.startsWith('audio/') || f.kind === 'music';
    if (filter === 'unused') return !f.in_use;
    return true;
  });

  const isOverQuota = Boolean(quota?.overQuota || (quota && quota.quotaBytes > 0 && quota.usedBytes > quota.quotaBytes));

  return (
    <div style={{ maxWidth: '1000px', margin: '2rem auto', padding: '0 1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.9rem', fontWeight: 900, margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <HardDrive size={26} color="var(--accent-color)" />
            <span>Personal Media Library</span>
          </h1>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '0.3rem 0 0' }}>
            Manage your avatars, banners, stickers, music tracks, videos, and gallery photos.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <label className="btn-primary" style={{ cursor: isUploading ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <Upload size={16} />
            <span>{isUploading ? 'Optimizing & Uploading...' : 'Upload Media'}</span>
            <input
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v,audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac"
              disabled={isUploading}
              onChange={handleUpload}
              style={{ display: 'none' }}
            />
          </label>
          <button
            type="button"
            disabled={isCleaning || unusedCount === 0}
            onClick={handleCleanupUnused}
            className="btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
          >
            <Sparkles size={15} />
            <span>{isCleaning ? 'Cleaning...' : `Clean Up Unused (${unusedCount})`}</span>
          </button>
          <button
            type="button"
            onClick={loadMedia}
            className="btn-secondary"
            title="Refresh Library"
            style={{ padding: '0.5rem 0.7rem' }}
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Quota Summary Bar (Turns Red on Over-Provisioning / Over Quota) */}
      {quota && (
        <div
          className="nook-panel"
          style={{
            marginBottom: '1.5rem',
            ...(isOverQuota
              ? {
                  borderColor: '#ef4444',
                  background: 'rgba(127, 29, 29, 0.25)',
                  boxShadow: '0 0 18px rgba(239, 68, 68, 0.24)'
                }
              : {})
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{ fontWeight: 800, fontSize: '0.94rem', color: isOverQuota ? '#fca5a5' : undefined, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              {isOverQuota && <AlertTriangle size={17} color="#ef4444" />}
              <span>
                Storage Used: {formatBytes(quota.usedBytes)} / {quota.quotaMb > 0 ? `${quota.quotaMb} MB` : 'Unlimited'}
              </span>
              {isOverQuota && (
                <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#ef4444', color: '#ffffff' }}>
                  OVER QUOTA
                </span>
              )}
            </span>
            <span style={{ fontSize: '0.82rem', fontWeight: isOverQuota ? 700 : 400, color: isOverQuota ? '#fca5a5' : undefined, opacity: isOverQuota ? 1 : 0.78 }}>
              {quota.fileCount} file(s) •{' '}
              {quota.quotaMb > 0
                ? `${quota.percentUsed}% used${
                    quota.overprovisionPct && quota.overprovisionPct > 0
                      ? ` (hard cap: ${quota.hardCapMb ?? quota.quotaMb} MB w/ +${quota.overprovisionPct}%)`
                      : ''
                  }`
                : 'No quota limit'}
            </span>
          </div>
          {quota.quotaBytes > 0 && (
            <div style={{ width: '100%', height: '10px', borderRadius: '999px', background: isOverQuota ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, quota.percentUsed)}%`,
                  height: '100%',
                  background: isOverQuota || quota.percentUsed > 90 ? '#ef4444' : quota.percentUsed > 70 ? '#f59e0b' : 'var(--accent-color)',
                  transition: 'width 0.3s ease'
                }}
              />
            </div>
          )}
          {isOverQuota && (
            <div style={{ marginTop: '0.7rem', fontSize: '0.82rem', color: '#fecaca', fontWeight: 600 }}>
              You have exceeded your {quota.quotaMb} MB storage quota and entered the {quota.overprovisionPct ?? 10}% over-provisioning buffer ({quota.hardCapMb ?? quota.quotaMb} MB maximum limit). Clean up unused files below to free up space before large uploads are blocked.
            </div>
          )}
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        {[
          { id: 'all', label: `All (${visibleFiles.length})` },
          { id: 'images', label: `Images (${visibleFiles.filter(f => f.mime_type?.startsWith('image/')).length})` },
          { id: 'videos', label: `Videos (${visibleFiles.filter(f => f.mime_type?.startsWith('video/')).length})` },
          { id: 'audio', label: `Audio (${visibleFiles.filter(f => f.mime_type?.startsWith('audio/') || f.kind === 'music').length})` },
          { id: 'unused', label: `Unused (${unusedCount})` }
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as any)}
            className={filter === tab.id ? 'btn-primary' : 'btn-secondary'}
            style={{ fontSize: '0.84rem', padding: '0.4rem 0.9rem' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Media Grid */}
      {isLoading ? (
        <div className="nook-panel" style={{ textAlign: 'center', padding: '2.5rem', opacity: 0.7 }}>
          Loading Personal Media Library...
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="nook-panel" style={{ textAlign: 'center', padding: '2.5rem', opacity: 0.75 }}>
          No media files match this view.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '1rem' }}>
          {filteredFiles.map(item => {
            const isImage = item.mime_type?.startsWith('image/');
            const isVideo = item.mime_type?.startsWith('video/');
            const isAudio = !isVideo && (item.mime_type?.startsWith('audio/') || item.kind === 'music');
            return (
              <div key={item.id} className="nook-panel" style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ height: '140px', borderRadius: '8px', background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
                  {isImage ? (
                    <img src={item.url} alt={item.original_name || item.filename} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  ) : isVideo ? (
                    <video
                      controls
                      preload="metadata"
                      playsInline
                      src={`${item.url}#t=0.001`}
                      poster={item.poster_url || undefined}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : isAudio ? (
                    <div style={{ width: '100%', padding: '0.6rem', textAlign: 'center' }}>
                      <Music size={32} color="var(--accent-color)" style={{ marginBottom: '0.4rem' }} />
                      <audio controls src={item.url} style={{ width: '100%', height: '34px' }} />
                    </div>
                  ) : (
                    <Film size={32} style={{ opacity: 0.5 }} />
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: '6px',
                      right: '6px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.45rem',
                      borderRadius: '999px',
                      background: item.in_use ? 'rgba(34, 197, 94, 0.85)' : 'rgba(245, 158, 11, 0.85)',
                      color: '#fff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem'
                    }}
                  >
                    {item.in_use && <CheckCircle2 size={11} />}
                    <span>{item.in_use ? 'In Use' : 'Unused'}</span>
                  </span>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.original_name || item.filename}>
                    {item.original_name || item.filename}
                  </div>
                  <div style={{ fontSize: '0.74rem', opacity: 0.68, marginTop: '0.15rem' }}>
                    {item.kind} • {formatBytes(item.size_bytes)}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.45rem', marginTop: 'auto' }}>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(item.url)}
                    className="btn-secondary"
                    style={{ flex: 1, fontSize: '0.76rem', padding: '0.35rem 0.5rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
                  >
                    <Copy size={13} />
                    <span>Copy URL</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item)}
                    className="btn-secondary"
                    style={{ fontSize: '0.76rem', padding: '0.35rem 0.55rem', color: '#f87171' }}
                    title="Delete Media File"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
