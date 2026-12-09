import React, { useState, useRef, useEffect } from 'react';
import { Music, Disc, Play, Pause, Volume2 } from 'lucide-react';
import {
  isSafeAudioUrl,
  normalizeAppleMusicEmbedUrl,
  normalizeSpotifyEmbedUrl
} from '../../utils/urlValidation';

export interface MusicTrack {
  id: string;
  title: string;
  artist?: string;
  type: 'audio' | 'spotify' | 'apple';
  url: string;
  autoplay?: boolean;
}

interface MusicWidgetProps {
  title?: string;
  tracks?: MusicTrack[];
  autoNextPlay?: boolean;
  loopPlaylist?: boolean;
  // Legacy fallback props
  bgMusicUrl?: string;
  bgMusicTitle?: string;
  spotifyTrackUrl?: string;
  appleMusicUrl?: string;
}

export const MusicWidget: React.FC<MusicWidgetProps> = ({
  title = 'My Music Playlist',
  tracks = [],
  autoNextPlay = true,
  loopPlaylist = false,
  bgMusicUrl,
  bgMusicTitle,
  spotifyTrackUrl,
  appleMusicUrl
}) => {
  // Construct playlist array from tracks prop or legacy fallback props
  const playlist: MusicTrack[] = [...(tracks || [])];

  if (playlist.length === 0) {
    if (bgMusicUrl) {
      playlist.push({ id: 'legacy_audio', title: bgMusicTitle || 'Background Audio Track', type: 'audio', url: bgMusicUrl });
    }
    if (spotifyTrackUrl) {
      playlist.push({ id: 'legacy_spotify', title: 'Spotify Single Track', type: 'spotify', url: spotifyTrackUrl });
    }
    if (appleMusicUrl) {
      playlist.push({ id: 'legacy_apple', title: 'Apple Music Track', type: 'apple', url: appleMusicUrl });
    }
  }

  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (playlist.length === 0 && activeTrackIndex !== 0) {
      setActiveTrackIndex(0);
    } else if (playlist.length > 0 && activeTrackIndex >= playlist.length) {
      setActiveTrackIndex(playlist.length - 1);
    }
  }, [playlist.length, activeTrackIndex]);

  const safeIndex = playlist.length > 0 ? Math.min(activeTrackIndex, playlist.length - 1) : 0;
  const activeTrack = playlist[safeIndex];

  const isTouchDevice = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  // Reset time when active track changes
  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      if (isPlaying && playlist[activeTrackIndex]?.type === 'audio') {
        audioRef.current.play().catch(console.error);
      }
    }
  }, [activeTrackIndex, activeTrack?.url]);

  const handleTimeUpdate = () => {
    if (audioRef.current && !isSeeking) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds) || timeInSeconds < 0) return '0:00';
    const mins = Math.floor(timeInSeconds / 60);
    const secs = Math.floor(timeInSeconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Attempt autoplay on mount if first track is MP3 and has autoplay enabled
  useEffect(() => {
    if (playlist.length === 0) return;
    const firstTrack = playlist[0];
    if (firstTrack.type !== 'audio' || !firstTrack.autoplay || !isSafeAudioUrl(firstTrack.url)) return;

    const timer = setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.play()
          .then(() => {
            setIsPlaying(true);
            setAutoplayBlocked(false);
          })
          .catch(() => {
            setAutoplayBlocked(true);
          });
      }
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  // Global document click/tap listener to unblock autoplay if blocked
  useEffect(() => {
    if (!autoplayBlocked) return;

    const handleUserInteraction = () => {
      if (audioRef.current && autoplayBlocked) {
        audioRef.current.play()
          .then(() => {
            setIsPlaying(true);
            setAutoplayBlocked(false);
          })
          .catch(console.error);
      }
    };

    window.addEventListener('click', handleUserInteraction, { once: true });
    window.addEventListener('touchstart', handleUserInteraction, { once: true });

    return () => {
      window.removeEventListener('click', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
    };
  }, [autoplayBlocked]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play()
        .then(() => {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        })
        .catch(e => console.log('Playback blocked', e));
    }
  };

  const handleSelectTrack = (index: number) => {
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    setActiveTrackIndex(index);
  };

  // Handle MP3 Track ended logic (Auto Next Play & Loop, supporting mixed playlists)
  const handleTrackEnded = () => {
    setCurrentTime(0);
    if (!autoNextPlay || playlist.length === 0) {
      setIsPlaying(false);
      return;
    }

    const audioIndices = playlist
      .map((t, idx) => (t.type === 'audio' ? idx : -1))
      .filter((idx) => idx >= 0);

    const nextIdx = audioIndices.find((idx) => idx > safeIndex);
    if (nextIdx !== undefined) {
      setActiveTrackIndex(nextIdx);
      setIsPlaying(true);
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play().catch(console.error);
        }
      }, 100);
    } else if (loopPlaylist && audioIndices.length > 0) {
      setActiveTrackIndex(audioIndices[0]);
      setIsPlaying(true);
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play().catch(console.error);
        }
      }, 100);
    } else {
      setIsPlaying(false);
    }
  };

  const safeSpotifySrc = activeTrack?.type === 'spotify' ? normalizeSpotifyEmbedUrl(activeTrack.url) : null;
  const safeAppleSrc = activeTrack?.type === 'apple' ? normalizeAppleMusicEmbedUrl(activeTrack.url) : null;
  const safeAudioSrc = activeTrack?.type === 'audio' && isSafeAudioUrl(activeTrack.url) ? activeTrack.url : null;

  return (
    <div className="nook-panel" style={{ position: 'relative' }}>
      <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Music size={20} />
          <span>{title} ({playlist.length})</span>
        </div>
      </div>

      {playlist.length === 0 ? (
        <p style={{ opacity: 0.6, fontSize: '0.85rem', textAlign: 'center', padding: '1rem 0', margin: 0 }}>
          No music tracks or streaming links added yet ✨
        </p>
      ) : (
        <div>
          {/* Active Featured Track Player */}
          {activeTrack && (
            <div style={{ marginBottom: '1rem' }}>
              {activeTrack.type === 'audio' && (
                <div style={{
                  background: 'rgba(0, 0, 0, 0.25)',
                  padding: '1rem',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <button
                      type="button"
                      onClick={togglePlay}
                      disabled={!safeAudioSrc}
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '50%',
                        background: 'var(--accent-color, #6366f1)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: 'none',
                        cursor: safeAudioSrc ? 'pointer' : 'not-allowed',
                        opacity: safeAudioSrc ? 1 : 0.5,
                        boxShadow: isPlaying ? '0 0 14px var(--accent-color, #6366f1)' : 'none',
                        transition: 'all 0.2s ease',
                        flexShrink: 0
                      }}
                      title={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? <Pause size={20} /> : <Play size={20} style={{ marginLeft: '2px' }} />}
                    </button>

                    <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <Disc size={16} className={isPlaying ? 'animate-spin' : ''} style={{ color: 'var(--accent-color, #6366f1)', flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeTrack.title}</span>
                      </div>
                      {activeTrack.artist ? (
                        <div style={{ fontSize: '0.78rem', opacity: 0.8, marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {activeTrack.artist}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', opacity: 0.6, marginTop: '2px' }}>
                          {isPlaying ? 'Now Playing MP3' : 'MP3 Audio Track'}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <div style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center' }}>
                      <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        step={0.1}
                        value={currentTime}
                        onMouseDown={() => setIsSeeking(true)}
                        onTouchStart={() => setIsSeeking(true)}
                        onMouseUp={() => setIsSeeking(false)}
                        onTouchEnd={() => setIsSeeking(false)}
                        onChange={handleSeekChange}
                        style={{
                          width: '100%',
                          height: '8px',
                          borderRadius: '4px',
                          outline: 'none',
                          cursor: 'pointer',
                          WebkitAppearance: 'none',
                          appearance: 'none',
                          background: `linear-gradient(to right, var(--accent-color, #6366f1) 0%, var(--accent-color, #6366f1) ${
                            duration > 0 ? (currentTime / duration) * 100 : 0
                          }%, rgba(255, 255, 255, 0.18) ${
                            duration > 0 ? (currentTime / duration) * 100 : 0
                          }%, rgba(255, 255, 255, 0.18) 100%)`,
                          transition: 'background 0.1s linear'
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', opacity: 0.85, fontWeight: 600, padding: '0 2px' }}>
                      <span>{formatTime(currentTime)}</span>
                      <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
                    </div>
                  </div>

                  {safeAudioSrc ? (
                    <audio
                      ref={audioRef}
                      src={safeAudioSrc}
                      preload="metadata"
                      onTimeUpdate={handleTimeUpdate}
                      onLoadedMetadata={handleLoadedMetadata}
                      onDurationChange={handleLoadedMetadata}
                      onEnded={handleTrackEnded}
                      onError={() => {
                        setIsPlaying(false);
                        setAudioError('Unable to load or play this audio track.');
                      }}
                      style={{ display: 'none' }}
                    />
                  ) : (
                    <div style={{ fontSize: '0.75rem', color: '#f87171', fontWeight: 600 }}>
                      Invalid or disallowed audio track URL.
                    </div>
                  )}
                  {audioError && (
                    <div style={{ marginTop: '0.45rem', fontSize: '0.75rem', color: '#f87171', fontWeight: 600 }}>
                      {audioError}
                    </div>
                  )}
                </div>
              )}

              {(activeTrack.type === 'spotify' || activeTrack.type === 'apple') && (
                <div style={{
                  fontSize: '0.73rem',
                  opacity: 0.9,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: 'rgba(0,0,0,0.2)',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  marginBottom: '0.5rem',
                  border: '1px solid var(--border-color)'
                }}>
                  <span>💡</span>
                  <span>
                    Sign in to{' '}
                    <a
                      href={activeTrack.type === 'spotify' ? 'https://open.spotify.com' : 'https://music.apple.com'}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent-color, #38bdf8)', textDecoration: 'underline', fontWeight: 700 }}
                    >
                      {activeTrack.type === 'spotify' ? 'Spotify' : 'Apple Music'}
                    </a>{' '}
                    in your browser to hear full-length tracks!
                  </span>
                </div>
              )}

              {activeTrack.type === 'spotify' && (
                safeSpotifySrc ? (
                  <div style={{ borderRadius: '12px', overflow: 'hidden' }}>
                    <iframe
                      key={safeSpotifySrc}
                      title="Spotify Track"
                      src={safeSpotifySrc}
                      width="100%"
                      height="152"
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
                      referrerPolicy="strict-origin-when-cross-origin"
                      loading="lazy"
                      style={{ borderRadius: '12px', border: 'none' }}
                    />
                  </div>
                ) : (
                  <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', fontSize: '0.8rem', color: '#fca5a5' }}>
                    Unsupported or invalid Spotify embed URL.
                  </div>
                )
              )}

              {activeTrack.type === 'apple' && (
                safeAppleSrc ? (
                  <div style={{ borderRadius: '12px', overflow: 'hidden' }}>
                    <iframe
                      key={safeAppleSrc}
                      title="Apple Music Track"
                      src={safeAppleSrc}
                      width="100%"
                      height="175"
                      frameBorder="0"
                      allow="autoplay *; encrypted-media *; fullscreen *"
                      sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
                      referrerPolicy="strict-origin-when-cross-origin"
                      style={{ borderRadius: '12px', border: 'none' }}
                    />
                  </div>
                ) : (
                  <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', fontSize: '0.8rem', color: '#fca5a5' }}>
                    Unsupported or invalid Apple Music embed URL.
                  </div>
                )
              )}
            </div>
          )}

          {/* Playlist Track Items List */}
          {playlist.length > 1 && (
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.7, marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                All Playlist Tracks:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {playlist.map((tr, idx) => (
                  <div
                    key={tr.id || idx}
                    onClick={() => handleSelectTrack(idx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: activeTrackIndex === idx ? 'rgba(99, 102, 241, 0.15)' : 'rgba(0,0,0,0.18)',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '8px',
                      border: activeTrackIndex === idx ? '1px solid var(--accent-color)' : '1px solid var(--border-color)',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden', flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.8rem', opacity: 0.6, fontWeight: 700, width: '20px', flexShrink: 0 }}>#{idx + 1}</span>
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, minWidth: 0 }}>{tr.title}</span>
                    </div>

                    <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', opacity: 0.85, background: 'rgba(255,255,255,0.1)', padding: '0.15rem 0.5rem', borderRadius: '10px', fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}>
                      {tr.type === 'spotify' ? 'SPOTIFY' : tr.type === 'apple' ? 'APPLE MUSIC' : tr.type === 'audio' ? 'MP3' : tr.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {autoplayBlocked && (
        <div
          onClick={() => {
            if (audioRef.current) {
              audioRef.current.play().then(() => {
                setIsPlaying(true);
                setAutoplayBlocked(false);
              }).catch(console.error);
            }
          }}
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 99999,
            padding: '0.75rem 1.5rem',
            borderRadius: '30px',
            background: 'var(--accent-color, #6366f1)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.9rem',
            boxShadow: '0 8px 25px rgba(0,0,0,0.5)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            border: '2px solid rgba(255,255,255,0.2)',
            backdropFilter: 'blur(8px)'
          }}
        >
          <Volume2 size={20} />
          <span>🎵 {isTouchDevice ? 'Tap anywhere to start music' : 'Click anywhere to start music'}</span>
        </div>
      )}
    </div>
  );
};
