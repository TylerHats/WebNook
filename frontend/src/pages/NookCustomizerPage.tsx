import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Palette, Sparkles, Image, Music, Eye, Code, Plus, Trash2, Save, Gamepad2, Layers, CheckSquare, Volume2, Upload, FileText, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Crop, RotateCcw, Shield, AlertTriangle, Film, FolderOpen, X, Check, RefreshCw } from 'lucide-react';
import { StickerCanvas, Sticker } from '../components/nook/StickerCanvas';
import { PRESET_STICKERS } from '../constants/presetStickers';

const VisualStickerStudioModal = React.lazy(() =>
  import('../components/nook/VisualStickerStudioModal').then(m => ({ default: m.VisualStickerStudioModal }))
);
import { MusicTrack } from '../components/widgets/MusicWidget';
import { HobbiesWidget, HobbyItem } from '../components/widgets/HobbiesWidget';
import {
  MediaGalleryWidget,
  MediaGalleryItem,
  MediaFrameStyle,
  MediaFilterPreset,
  MediaGalleryLayout,
  MEDIA_FRAME_OPTIONS,
  MEDIA_FILTER_OPTIONS,
  getLayoutOptionsForCount,
  getDefaultLayoutForCount,
  getFilterCss,
  resolveItemFilter
} from '../components/widgets/MediaGalleryWidget';
import { ImageCropModal } from '../components/ui/ImageCropModal';
import { CustomSelect } from '../components/ui/CustomSelect';
import { MarkdownRenderer } from '../components/ui/MarkdownRenderer';
import { ThemeBookshelfPicker } from '../components/nook/ThemeBookshelfPicker';
import { ThemeDefinition, ThemePalette } from '../themes/types';
import { playThemeSound } from '../utils/themeSoundEngine';
import { ThemeAnimationOverlay } from '../components/nook/ThemeAnimationOverlay';
import { SteamWidget } from '../components/widgets/SteamWidget';
import { sanitizeHtml } from '../utils/sanitize';
import { getThemeById } from '../themes/registry';
import {
  buildNookRootProps,
  parseNookStyleOverrides,
  toHexInputFallback,
  BorderRadiusPreset,
  GlassBlurPreset,
  GlowIntensityPreset,
  FontOverridePreset,
  BgPatternPreset
} from '../utils/nookStyle';

export interface NookCardConfig {
  id: string;
  type: 'bio' | 'music' | 'friends' | 'guestbook' | 'steam' | 'movies' | 'books' | 'hobbies' | 'markdown' | 'html' | 'media_gallery';
  title?: string;
  icon?: string;
  enabled: boolean;
  content_markdown?: string;
  content_html?: string;
  photo_urls?: string[];
  media_items?: MediaGalleryItem[];
  gallery_layout?: MediaGalleryLayout;
  frame_style?: MediaFrameStyle;
  filter_preset?: MediaFilterPreset;
  favorite_movies?: any[];
  favorite_books?: any[];
  music_tracks?: any[];
  hobbies?: any[];
  steam_id64?: string;
  steam_display_mode?: 'none' | 'recently_played' | 'top_games' | 'both';
  steam_excluded_games?: string[];
}

const DEFAULT_CARD_LAYOUT: NookCardConfig[] = [
  { id: 'c_bio', type: 'bio', title: 'About Me', enabled: true },
  { id: 'c_music', type: 'music', title: 'My Music Playlist', enabled: true },
  { id: 'c_friends', type: 'friends', title: 'Top Friends', enabled: true },
  { id: 'c_hobbies', type: 'hobbies', title: 'Hobbies & Passions', enabled: true },
  { id: 'c_movies', type: 'movies', title: 'Movies & TV Favorites', enabled: true },
  { id: 'c_books', type: 'books', title: 'Reading Nook & Books', enabled: true },
  { id: 'c_steam', type: 'steam', title: 'Steam Showcase', enabled: true }
];

export const NookCustomizerPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [theme, setTheme] = useState('glassmorphism');
  const [savedTheme, setSavedTheme] = useState('glassmorphism');
  const [visibilityNook, setVisibilityNook] = useState('private');
  const [cardLayout, setCardLayout] = useState<NookCardConfig[]>(DEFAULT_CARD_LAYOUT);

  // Image Crop Modal state
  const pendingAvatarOrigRef = useRef<File | null>(null);
  const pendingBannerOrigRef = useRef<File | null>(null);
  const pendingGalleryOrigRef = useRef<File | null>(null);
  const skipFirstAutosaveRef = useRef(true);
  const autosaveIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cropModal, setCropModal] = useState<{
    isOpen: boolean;
    file: File | string | null;
    title: string;
    aspectRatio: number;
    target: 'avatar' | 'banner' | 'sticker' | 'media_gallery';
    isRecrop?: boolean;
    allowAspectChoice?: boolean;
    allowSkipCrop?: boolean;
    cardIdx?: number;
    itemIdx?: number;
    existingOriginalUrl?: string;
  }>({
    isOpen: false,
    file: null,
    title: '',
    aspectRatio: 1,
    target: 'avatar',
    isRecrop: false,
    allowAspectChoice: false,
    allowSkipCrop: false
  });

  const [userQuota, setUserQuota] = useState<{
    usedBytes: number;
    quotaBytes: number;
    quotaMb: number;
    overprovisionPct: number;
    hardCapBytes: number;
    hardCapMb: number;
    percentUsed: number;
    overQuota: boolean;
    fileCount: number;
  } | null>(null);
  const [galleryUploadingCardId, setGalleryUploadingCardId] = useState<string | null>(null);
  const [galleryQuotaError, setGalleryQuotaError] = useState<string | null>(null);
  const [bgColor, setBgColor] = useState('#12131C');
  const [cardBgColor, setCardBgColor] = useState('rgba(255,255,255,0.06)');
  const [accentColor, setAccentColor] = useState('#6366f1');
  const [textColor, setTextColor] = useState('#ffffff');
  const [borderColor, setBorderColor] = useState('rgba(255,255,255,0.1)');

  const [savedBgColor, setSavedBgColor] = useState('#12131C');
  const [savedCardBgColor, setSavedCardBgColor] = useState('rgba(255,255,255,0.06)');
  const [savedAccentColor, setSavedAccentColor] = useState('#6366f1');
  const [savedTextColor, setSavedTextColor] = useState('#ffffff');
  const [savedBorderColor, setSavedBorderColor] = useState('rgba(255,255,255,0.1)');

  const [borderRadiusPreset, setBorderRadiusPreset] = useState<BorderRadiusPreset>('');
  const [glassBlurPreset, setGlassBlurPreset] = useState<GlassBlurPreset>('');
  const [glowIntensityPreset, setGlowIntensityPreset] = useState<GlowIntensityPreset>('');
  const [fontOverridePreset, setFontOverridePreset] = useState<FontOverridePreset>('');
  const [bgPatternPreset, setBgPatternPreset] = useState<BgPatternPreset>('');

  const [savedBorderRadiusPreset, setSavedBorderRadiusPreset] = useState<BorderRadiusPreset>('');
  const [savedGlassBlurPreset, setSavedGlassBlurPreset] = useState<GlassBlurPreset>('');
  const [savedGlowIntensityPreset, setSavedGlowIntensityPreset] = useState<GlowIntensityPreset>('');
  const [savedFontOverridePreset, setSavedFontOverridePreset] = useState<FontOverridePreset>('');
  const [savedBgPatternPreset, setSavedBgPatternPreset] = useState<BgPatternPreset>('');

  // Steam & Music integration state
  const [steamId64, setSteamId64] = useState('');
  const [steamDisplayMode, setSteamDisplayMode] = useState<'none' | 'recently_played' | 'top_games' | 'both'>('both');
  const [spotifyTrackUrl, setSpotifyTrackUrl] = useState('');
  const [appleMusicUrl, setAppleMusicUrl] = useState('');
  const [bgMusicUrl, setBgMusicUrl] = useState('');
  const [bgMusicTitle, setBgMusicTitle] = useState('');
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [autoNextPlay, setAutoNextPlay] = useState(true);
  const [loopPlaylist, setLoopPlaylist] = useState(false);
  const [newTrackType, setNewTrackType] = useState<'spotify' | 'apple' | 'audio'>('spotify');
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');
  const [showStickerStudio, setShowStickerStudio] = useState(false);

  // Custom file upload label states
  const [avatarFileName, setAvatarFileName] = useState('');
  const [bannerFileName, setBannerFileName] = useState('');
  const [audioFileName, setAudioFileName] = useState('');
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const [stickerFileName, setStickerFileName] = useState('');

  const handleAddTrack = () => {
    if (!newTrackUrl && newTrackType !== 'audio') return;
    const track: MusicTrack = {
      id: `tr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: newTrackTitle.trim() || (newTrackType === 'spotify' ? 'Spotify Track' : newTrackType === 'apple' ? 'Apple Music Track' : 'Audio Track'),
      type: newTrackType,
      url: newTrackUrl.trim()
    };
    setMusicTracks(prev => [...prev, track]);
    setNewTrackTitle('');
    setNewTrackUrl('');
    showToast('Track added to playlist draft!', 'info');
  };

  const handleRemoveTrack = (index: number) => {
    setMusicTracks(prev => prev.filter((_, i) => i !== index));
  };

  const handleMoveTrack = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= musicTracks.length) return;
    const updated = [...musicTracks];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    setMusicTracks(updated);
  };

  // Card Enablement Toggles & Custom Titles
  const [cardVisibility, setCardVisibility] = useState<Record<string, boolean>>({
    bio: true,
    music: true,
    friends: true,
    guestbook: true,
    steam: true,
    movies: true,
    books: true
  });

  const [cardTitles, setCardTitles] = useState<Record<string, string>>({
    bio: 'About Me',
    music: 'My Music Playlist',
    friends: 'Top Friends',
    guestbook: 'Guestbook',
    steam: 'Steam Showcase',
    movies: 'Movies & TV Favorites',
    books: 'Reading Nook & Books'
  });

  const [favoriteMovies, setFavoriteMovies] = useState<any[]>([]);
  const [favoriteBooks, setFavoriteBooks] = useState<any[]>([]);
  const [topFriends, setTopFriends] = useState<any[]>([]);
  const [storygraphUsername, setStorygraphUsername] = useState('');
  const [themeSoundsEnabled, setThemeSoundsEnabled] = useState(true);
  const [themeAnimationsEnabled, setThemeAnimationsEnabled] = useState(true);

  // Search popover modals
  const [showSpotifySearch, setShowSpotifySearch] = useState(false);
  const [spotifySearchQ, setSpotifySearchQ] = useState('');
  const [spotifyResults, setSpotifyResults] = useState<any[]>([]);

  const [showMoviesSearch, setShowMoviesSearch] = useState(false);
  const [moviesSearchQ, setMoviesSearchQ] = useState('');
  const [moviesResults, setMoviesResults] = useState<any[]>([]);

  const [showBooksSearch, setShowBooksSearch] = useState(false);
  const [booksSearchQ, setBooksSearchQ] = useState('');
  const [booksResults, setBooksResults] = useState<any[]>([]);

  const [hobbies, setHobbies] = useState<HobbyItem[]>([]);
  const [customCss, setCustomCss] = useState('');
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [isInitialLoaded, setIsInitialLoaded] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [cssWarnings, setCssWarnings] = useState<string[]>([]);
  const [isValidatingCss, setIsValidatingCss] = useState(false);

  const [libraryPickerState, setLibraryPickerState] = useState<{
    isOpen: boolean;
    cardIdx: number | null;
    loading: boolean;
    disabled: boolean;
    error: string | null;
    tab: 'all' | 'images' | 'videos';
    items: Array<{
      id: number;
      filename: string;
      kind: string;
      mime_type: string;
      size_bytes: number;
      original_name?: string;
      url: string;
      poster_url?: string;
      in_use?: boolean;
    }>;
  }>({
    isOpen: false,
    cardIdx: null,
    loading: false,
    disabled: false,
    error: null,
    tab: 'all',
    items: []
  });

  useEffect(() => {
    if (!libraryPickerState.isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLibraryPickerState(prev => ({ ...prev, isOpen: false, cardIdx: null }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [libraryPickerState.isOpen]);

  useEffect(() => {
    if (user) {
      fetch(`/api/nook/quota?_t=${Date.now()}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      })
        .then(r => (r.ok ? r.json() : null))
        .then(qData => {
          if (qData?.quota) setUserQuota(qData.quota);
        })
        .catch(() => {});

      fetch(`/api/nook/profile/${user.username}?_t=${Date.now()}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      })
        .then(res => res.json())
        .then(data => {
          if (data.nookSettings) {
            setTheme(data.nookSettings.theme || 'glassmorphism');
            setSavedTheme(data.nookSettings.theme || 'glassmorphism');
            setVisibilityNook(data.nookSettings.visibility_nook || 'private');
            const initBg = data.nookSettings.bg_color || '#12131C';
            const initAccent = data.nookSettings.accent_color || '#6366f1';
            const initText = data.nookSettings.text_color || '#ffffff';
            setBgColor(initBg);
            setSavedBgColor(initBg);
            setAccentColor(initAccent);
            setSavedAccentColor(initAccent);
            setTextColor(initText);
            setSavedTextColor(initText);

            if (data.nookSettings.card_colors_json) {
              const parsedCardColors = parseNookStyleOverrides(data.nookSettings.card_colors_json);
              if (parsedCardColors.cardBg) {
                setCardBgColor(parsedCardColors.cardBg);
                setSavedCardBgColor(parsedCardColors.cardBg);
              }
              if (parsedCardColors.border) {
                setBorderColor(parsedCardColors.border);
                setSavedBorderColor(parsedCardColors.border);
              }
              const rad = parsedCardColors.borderRadius || '';
              const blur = parsedCardColors.glassBlur || '';
              const glow = parsedCardColors.glowIntensity || '';
              const font = parsedCardColors.fontOverride || '';
              const pat = parsedCardColors.bgPattern || '';
              setBorderRadiusPreset(rad);
              setSavedBorderRadiusPreset(rad);
              setGlassBlurPreset(blur);
              setSavedGlassBlurPreset(blur);
              setGlowIntensityPreset(glow);
              setSavedGlowIntensityPreset(glow);
              setFontOverridePreset(font);
              setSavedFontOverridePreset(font);
              setBgPatternPreset(pat);
              setSavedBgPatternPreset(pat);
            }

            setBgMusicUrl(data.nookSettings.bg_music_url || '');
            setBgMusicTitle(data.nookSettings.bg_music_title || '');
            setSteamId64(data.nookSettings.steam_id64 || '');
            setSteamDisplayMode(data.nookSettings.steam_display_mode || 'both');
            setSpotifyTrackUrl(data.nookSettings.spotify_track_url || '');
            setAppleMusicUrl(data.nookSettings.apple_music_url || '');
            setStorygraphUsername(data.nookSettings.storygraph_username || '');
            setCustomCss(data.nookSettings.custom_css || '');
            if (Array.isArray(data.topFriends)) setTopFriends(data.topFriends);
            if (data.nookSettings.theme_sounds_enabled !== undefined) setThemeSoundsEnabled(!!data.nookSettings.theme_sounds_enabled);
            if (data.nookSettings.theme_animations_enabled !== undefined) setThemeAnimationsEnabled(!!data.nookSettings.theme_animations_enabled);

            if (data.nookSettings.music_tracks_json) {
              try {
                const parsedTracks = typeof data.nookSettings.music_tracks_json === 'string'
                  ? JSON.parse(data.nookSettings.music_tracks_json)
                  : data.nookSettings.music_tracks_json;
                if (Array.isArray(parsedTracks)) {
                  setMusicTracks(parsedTracks);
                } else if (parsedTracks && typeof parsedTracks === 'object') {
                  setMusicTracks(parsedTracks.tracks || []);
                  if (parsedTracks.autoNextPlay !== undefined) setAutoNextPlay(!!parsedTracks.autoNextPlay);
                  if (parsedTracks.loopPlaylist !== undefined) setLoopPlaylist(!!parsedTracks.loopPlaylist);
                }
              } catch (e) {}
            }

            if (data.nookSettings.favorite_movies_json) {
              try {
                const parsed = typeof data.nookSettings.favorite_movies_json === 'string'
                  ? JSON.parse(data.nookSettings.favorite_movies_json)
                  : data.nookSettings.favorite_movies_json;
                if (Array.isArray(parsed)) setFavoriteMovies(parsed);
              } catch (e) {}
            }

            if (data.nookSettings.favorite_books_json) {
              try {
                const parsed = typeof data.nookSettings.favorite_books_json === 'string'
                  ? JSON.parse(data.nookSettings.favorite_books_json)
                  : data.nookSettings.favorite_books_json;
                if (Array.isArray(parsed)) setFavoriteBooks(parsed);
              } catch (e) {}
            }

            if (data.nookSettings.hobbies_json) {
              try {
                const parsed = typeof data.nookSettings.hobbies_json === 'string'
                  ? JSON.parse(data.nookSettings.hobbies_json)
                  : data.nookSettings.hobbies_json;
                if (Array.isArray(parsed)) setHobbies(parsed);
              } catch (e) {}
            }

            if (data.nookSettings.card_titles_json) {
              try {
                const parsed = typeof data.nookSettings.card_titles_json === 'string'
                  ? JSON.parse(data.nookSettings.card_titles_json)
                  : data.nookSettings.card_titles_json;
                setCardTitles(prev => ({ ...prev, ...parsed }));
              } catch (e) {}
            }

            if (data.nookSettings.card_visibility_json) {
              try {
                const parsed = typeof data.nookSettings.card_visibility_json === 'string'
                  ? JSON.parse(data.nookSettings.card_visibility_json)
                  : data.nookSettings.card_visibility_json;
                setCardVisibility(prev => ({ ...prev, ...parsed }));
              } catch (e) {}
            }

            if (data.nookSettings.card_layout_json) {
              try {
                const parsedLayout = typeof data.nookSettings.card_layout_json === 'string'
                  ? JSON.parse(data.nookSettings.card_layout_json)
                  : data.nookSettings.card_layout_json;
                if (Array.isArray(parsedLayout) && parsedLayout.length > 0) {
                  const initMovies = data.nookSettings.favorite_movies_json ? (typeof data.nookSettings.favorite_movies_json === 'string' ? JSON.parse(data.nookSettings.favorite_movies_json) : data.nookSettings.favorite_movies_json) : [];
                  const initBooks = data.nookSettings.favorite_books_json ? (typeof data.nookSettings.favorite_books_json === 'string' ? JSON.parse(data.nookSettings.favorite_books_json) : data.nookSettings.favorite_books_json) : [];
                  let initTracks: any[] = [];
                  if (data.nookSettings.music_tracks_json) {
                    const p = typeof data.nookSettings.music_tracks_json === 'string' ? JSON.parse(data.nookSettings.music_tracks_json) : data.nookSettings.music_tracks_json;
                    initTracks = Array.isArray(p) ? p : (p?.tracks || []);
                  }
                  const initHobbies = data.nookSettings.hobbies_json ? (typeof data.nookSettings.hobbies_json === 'string' ? JSON.parse(data.nookSettings.hobbies_json) : data.nookSettings.hobbies_json) : [];

                  const initializedLayout = parsedLayout.map((c: any, idx: number) => {
                    const cardCopy = { ...c };
                    const firstMoviesIdx = parsedLayout.findIndex((item: any) => item.type === 'movies');
                    const firstBooksIdx = parsedLayout.findIndex((item: any) => item.type === 'books');
                    const firstMusicIdx = parsedLayout.findIndex((item: any) => item.type === 'music');
                    const firstHobbiesIdx = parsedLayout.findIndex((item: any) => item.type === 'hobbies');

                    if (cardCopy.type === 'movies') {
                      if (!cardCopy.favorite_movies) {
                        cardCopy.favorite_movies = idx === firstMoviesIdx ? [...initMovies] : [];
                      }
                    }
                    if (cardCopy.type === 'books') {
                      if (!cardCopy.favorite_books) {
                        cardCopy.favorite_books = idx === firstBooksIdx ? [...initBooks] : [];
                      }
                    }
                    if (cardCopy.type === 'music') {
                      if (!cardCopy.music_tracks) {
                        cardCopy.music_tracks = idx === firstMusicIdx ? [...initTracks] : [];
                      }
                    }
                    if (cardCopy.type === 'hobbies') {
                      if (!cardCopy.hobbies) {
                        cardCopy.hobbies = idx === firstHobbiesIdx ? [...initHobbies] : [];
                      }
                    }
                    if (cardCopy.type === 'steam') {
                      if (!cardCopy.steam_id64) cardCopy.steam_id64 = data.nookSettings.steam_id64 || '';
                      if (!cardCopy.steam_display_mode) cardCopy.steam_display_mode = data.nookSettings.steam_display_mode || 'both';
                    }
                    return cardCopy;
                  });
                  setCardLayout(initializedLayout.filter((c: any) => c.type !== 'guestbook'));
                }
              } catch (e) {}
            }
          }
          if (data.stickers) {
            setStickers(data.stickers);
          }
        })
        .catch(err => console.error(err))
        .finally(() => setIsInitialLoaded(true));
    }
  }, [user?.id]);
  const handleApplyPalette = (palette: { bg: string; cardBg: string; accent: string; text: string; border: string }) => {
    setBgColor(palette.bg);
    setCardBgColor(palette.cardBg);
    setAccentColor(palette.accent);
    setTextColor(palette.text);
    setBorderColor(palette.border);
    showToast('Theme palette applied!', 'info');
  };

  const handleResetToThemeDefaults = () => {
    const def = getThemeById(theme);
    if (def) {
      setBgColor(def.palette.bg);
      setCardBgColor(def.palette.cardBg);
      setAccentColor(def.palette.accent);
      setTextColor(def.palette.text);
      setBorderColor(def.palette.border);
    }
    setBorderRadiusPreset('');
    setGlassBlurPreset('');
    setGlowIntensityPreset('');
    setFontOverridePreset('');
    setBgPatternPreset('');
    showToast('Reset colors and style overrides to theme defaults!', 'info');
  };

  const handleDiscardStagedTheme = () => {
    setTheme(savedTheme);
    setBgColor(savedBgColor);
    setCardBgColor(savedCardBgColor);
    setAccentColor(savedAccentColor);
    setTextColor(savedTextColor);
    setBorderColor(savedBorderColor);
    setBorderRadiusPreset(savedBorderRadiusPreset);
    setGlassBlurPreset(savedGlassBlurPreset);
    setGlowIntensityPreset(savedGlowIntensityPreset);
    setFontOverridePreset(savedFontOverridePreset);
    setBgPatternPreset(savedBgPatternPreset);
    showToast('Reverted staged theme & colors to saved profile', 'info');
  };

  const handleAddSticker = (url: string) => {
    const newSticker: Sticker = {
      sticker_url: url,
      pos_x: Math.floor(Math.random() * 60) + 20,
      pos_y: Math.floor(Math.random() * 60) + 20,
      scale: 1.0,
      rotation: Math.floor(Math.random() * 30) - 15,
      layer: 'above_cards',
      anchor_type: 'card',
      anchor_id: 'header'
    };
    setStickers([...stickers, newSticker]);
    showToast('Sticker added to canvas!', 'info');
  };

  const applyQuotaMeta = (data: any, showOverWarning = true) => {
    if (data?.quota) {
      setUserQuota(data.quota);
    }
    if (showOverWarning && data?.over_quota && data?.quota_warning) {
      showToast(data.quota_warning, 'warning');
    }
  };

  const handleCustomStickerUpload = async (file: File | null) => {
    if (!file || !user) return;
    const formData = new FormData();
    formData.append('sticker', file);

    try {
      const res = await fetch('/api/nook/upload/sticker', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        handleAddSticker(data.sticker_url);
        showToast('Custom sticker uploaded & converted to optimized WebP!', 'success');
        applyQuotaMeta(data, true);
      } else {
        applyQuotaMeta(data, false);
        showToast(data.error || 'Failed to upload sticker', 'error');
      }
    } catch (e) {
      showToast('Error uploading sticker file', 'error');
    }
  };

  const handleMediaGalleryUpload = async (
    cardIdx: number,
    mainFile: File,
    opts?: {
      itemIdx?: number;
      existingOriginalUrl?: string;
      aspectRatio?: number;
      skippedCrop?: boolean;
      mediaTypeHint?: 'image' | 'video';
    }
  ) => {
    if (!user) return;
    const targetCard = cardLayout[cardIdx];
    if (!targetCard) return;

    const currentItems = targetCard.media_items || [];
    if (opts?.itemIdx === undefined && currentItems.length >= 5) {
      showToast('Media Gallery cards can hold a maximum of 5 items.', 'error');
      return;
    }

    const origFile =
      opts?.itemIdx === undefined && !opts?.skippedCrop && opts?.mediaTypeHint !== 'video'
        ? pendingGalleryOrigRef.current
        : null;
    pendingGalleryOrigRef.current = null;

    const estimatedIncoming = mainFile.size + (origFile ? origFile.size : 0);
    if (
      userQuota &&
      userQuota.hardCapBytes > 0 &&
      (opts?.mediaTypeHint === 'video' || mainFile.type.startsWith('video/')) &&
      userQuota.usedBytes + estimatedIncoming > userQuota.hardCapBytes
    ) {
      const msg = `Upload blocked: this video (${(mainFile.size / (1024 * 1024)).toFixed(2)} MB) would exceed your ${userQuota.quotaMb} MB storage cap (+${userQuota.overprovisionPct}% over-provisioning = ${userQuota.hardCapMb} MB max). Delete unused files in your Media Library first.`;
      setGalleryQuotaError(msg);
      showToast(msg, 'error');
      return;
    }

    setGalleryQuotaError(null);
    setGalleryUploadingCardId(targetCard.id);

    const formData = new FormData();
    formData.append('media', mainFile);
    if (origFile) {
      formData.append('media_original', origFile);
    }
    if (opts?.existingOriginalUrl) {
      formData.append('existing_original_url', opts.existingOriginalUrl);
    }

    try {
      const res = await fetch('/api/nook/upload/media-gallery', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        applyQuotaMeta(data, false);
        const errMsg = data.error || `Upload failed (${res.status})`;
        if (res.status === 413 || data.code === 'QUOTA_EXCEEDED') {
          setGalleryQuotaError(errMsg);
        }
        showToast(errMsg, 'error');
        return;
      }

      setCardLayout(prev =>
        prev.map((card, idx) => {
          if (idx !== cardIdx) return card;
          const existingList = [...(card.media_items || [])];
          if (opts?.itemIdx !== undefined && existingList[opts.itemIdx]) {
            existingList[opts.itemIdx] = {
              ...existingList[opts.itemIdx],
              url: data.url,
              original_url: data.original_url || existingList[opts.itemIdx].original_url || data.url,
              aspect_ratio: opts.aspectRatio ?? existingList[opts.itemIdx].aspect_ratio
            };
          } else {
            if (existingList.length >= 5) return card;
            existingList.push({
              id: `mg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              media_type: data.media_type === 'video' ? 'video' : 'image',
              url: data.url,
              original_url: data.media_type === 'image' ? data.original_url || data.url : undefined,
              poster_url: data.media_type === 'video' ? data.poster_url : undefined,
              caption: '',
              filter: 'inherit',
              aspect_ratio: opts?.aspectRatio
            });
          }
          const validLayouts = getLayoutOptionsForCount(existingList.length);
          const nextLayout =
            card.gallery_layout && validLayouts.some(l => l.value === card.gallery_layout)
              ? card.gallery_layout
              : getDefaultLayoutForCount(existingList.length);
          return {
            ...card,
            media_items: existingList,
            gallery_layout: nextLayout
          };
        })
      );

      if (data.over_quota && data.quota_warning) {
        applyQuotaMeta(data, true);
      } else {
        applyQuotaMeta(data, false);
        showToast(
          opts?.itemIdx !== undefined
            ? 'Updated photo crop cleanly!'
            : data.media_type === 'video'
              ? 'Video uploaded to Media Gallery!'
              : 'Photo added to Media Gallery!',
          'success'
        );
      }
    } catch {
      showToast('Error uploading media gallery item', 'error');
    } finally {
      setGalleryUploadingCardId(null);
    }
  };

  const openMediaLibraryPicker = async (cardIdx: number) => {
    setLibraryPickerState(prev => ({
      ...prev,
      isOpen: true,
      cardIdx,
      loading: true,
      disabled: false,
      error: null
    }));

    try {
      const res = await fetch('/api/media', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.status === 403) {
        setLibraryPickerState(prev => ({
          ...prev,
          loading: false,
          disabled: true,
          error: 'Personal Media Library is currently disabled by your site administrator.',
          items: []
        }));
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLibraryPickerState(prev => ({
          ...prev,
          loading: false,
          error: data.error || 'Failed to load Personal Media Library'
        }));
        return;
      }
      if (data.quota) {
        setUserQuota(data.quota);
      }
      const hiddenAuxiliaryKinds = new Set(['media_poster', 'avatar_orig', 'banner_orig', 'media_orig']);
      const usableItems = (Array.isArray(data.files) ? data.files : []).filter((f: any) => {
        if (!f || !f.url) return false;
        if (hiddenAuxiliaryKinds.has(f.kind)) return false;
        return Boolean(f.mime_type?.startsWith('image/') || f.mime_type?.startsWith('video/'));
      });
      setLibraryPickerState(prev => ({
        ...prev,
        loading: false,
        disabled: false,
        error: null,
        items: usableItems
      }));
    } catch {
      setLibraryPickerState(prev => ({
        ...prev,
        loading: false,
        error: 'Network error while loading Personal Media Library.'
      }));
    }
  };

  const handlePickLibraryItem = (picked: {
    mime_type: string;
    url: string;
    poster_url?: string;
    original_name?: string;
  }) => {
    const targetIdx = libraryPickerState.cardIdx;
    if (targetIdx === null) return;
    const currentCard = cardLayout[targetIdx];
    if (!currentCard) return;
    if ((currentCard.media_items || []).length >= 5) {
      showToast('Media Gallery cards can hold a maximum of 5 items.', 'error');
      return;
    }

    const isVideo = Boolean(picked.mime_type?.startsWith('video/'));
    setCardLayout(prev =>
      prev.map((card, idx) => {
        if (idx !== targetIdx) return card;
        const nextList = [...(card.media_items || [])];
        if (nextList.length >= 5) return card;
        nextList.push({
          id: `mg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          media_type: isVideo ? 'video' : 'image',
          url: picked.url,
          original_url: isVideo ? undefined : picked.url,
          poster_url: isVideo ? picked.poster_url : undefined,
          caption: '',
          filter: 'inherit'
        });
        const validLayouts = getLayoutOptionsForCount(nextList.length);
        const nextLayout =
          card.gallery_layout && validLayouts.some(l => l.value === card.gallery_layout)
            ? card.gallery_layout
            : getDefaultLayoutForCount(nextList.length);
        return {
          ...card,
          media_items: nextList,
          gallery_layout: nextLayout
        };
      })
    );
    showToast('Added from Media Library (uses no extra storage)!', 'success');
  };

  const handleRemoveSticker = (index: number) => {
    setStickers(stickers.filter((_, i) => i !== index));
  };

  const handleToggleStickerLayer = (index: number) => {
    setStickers(stickers.map((st, i) => {
      if (i === index) {
        const nextLayer = st.layer === 'behind_cards' ? 'above_cards' : 'behind_cards';
        return { ...st, layer: nextLayer };
      }
      return st;
    }));
  };

  const handleSearchSpotify = async () => {
    if (!spotifySearchQ.trim()) return;
    try {
      const res = await fetch(`/api/integrations/spotify/search?q=${encodeURIComponent(spotifySearchQ)}`, {
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Spotify search failed', 'error');
        return;
      }
      setSpotifyResults(data.tracks || []);
    } catch (e) {
      showToast('Spotify search failed', 'error');
    }
  };

  const handleSearchMovies = async () => {
    if (!moviesSearchQ.trim()) return;
    try {
      const res = await fetch(`/api/integrations/movies/search?q=${encodeURIComponent(moviesSearchQ)}`, {
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Movies search failed', 'error');
        return;
      }
      setMoviesResults(data.results || []);
    } catch (e) {
      showToast('Movies search failed', 'error');
    }
  };

  const handleSearchBooks = async () => {
    if (!booksSearchQ.trim()) return;
    try {
      const res = await fetch(`/api/integrations/books/search?q=${encodeURIComponent(booksSearchQ)}`, {
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Books search failed', 'error');
        return;
      }
      setBooksResults(data.books || []);
    } catch (e) {
      showToast('Books search failed', 'error');
    }
  };

  const handleStoryGraphCsvUpload = async (file: File | null) => {
    if (!file || !user) return;
    const formData = new FormData();
    formData.append('csv', file);

    try {
      const res = await fetch('/api/nook/import/storygraph', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setFavoriteBooks(prev => [...prev, ...data.books]);
        setCardLayout(prev => {
          let updatedFirstBooksCard = false;
          return prev.map(card => {
            if (card.type === 'books' && !updatedFirstBooksCard) {
              updatedFirstBooksCard = true;
              return { ...card, favorite_books: [...(card.favorite_books || []), ...data.books] };
            }
            return card;
          });
        });
        showToast(data.message || 'StoryGraph CSV imported!', 'success');
      } else {
        showToast(data.error || 'Failed to import CSV', 'error');
      }
    } catch (e) {
      showToast('Error importing StoryGraph CSV', 'error');
    }
  };

  const handleValidateCss = async () => {
    if (!user) return;
    setIsValidatingCss(true);
    try {
      const res = await fetch('/api/nook/css/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ css: customCss })
      });
      const data = await res.json();
      if (res.ok) {
        const warnings = Array.isArray(data.warnings) ? data.warnings : [];
        setCssWarnings(warnings);
        if (warnings.length === 0) {
          showToast('CSS validated cleanly for your .nook-user-scope sandbox!', 'success');
        } else {
          showToast(`CSS sanitized with ${warnings.length} security warning(s)`, 'info');
        }
      } else {
        showToast(data.error || 'Failed to validate CSS', 'error');
      }
    } catch {
      showToast('Error validating CSS', 'error');
    } finally {
      setIsValidatingCss(false);
    }
  };

  const handleSave = async (silent = false, themeToSave?: string, overrideStickers?: Sticker[]): Promise<boolean> => {
    if (!user) return false;
    setIsSaving(true);

    const activeThemeToPersist = themeToSave || (!silent ? theme : savedTheme);
    const isThemeStagedUnsaved = !!silent && !themeToSave && theme !== savedTheme;

    const bgToPersist = isThemeStagedUnsaved ? savedBgColor : bgColor;
    const cardBgToPersist = isThemeStagedUnsaved ? savedCardBgColor : cardBgColor;
    const accentToPersist = isThemeStagedUnsaved ? savedAccentColor : accentColor;
    const textToPersist = isThemeStagedUnsaved ? savedTextColor : textColor;
    const borderToPersist = isThemeStagedUnsaved ? savedBorderColor : borderColor;
    const radiusToPersist = isThemeStagedUnsaved ? savedBorderRadiusPreset : borderRadiusPreset;
    const blurToPersist = isThemeStagedUnsaved ? savedGlassBlurPreset : glassBlurPreset;
    const glowToPersist = isThemeStagedUnsaved ? savedGlowIntensityPreset : glowIntensityPreset;
    const fontToPersist = isThemeStagedUnsaved ? savedFontOverridePreset : fontOverridePreset;
    const patternToPersist = isThemeStagedUnsaved ? savedBgPatternPreset : bgPatternPreset;
    const stickersToPersist = overrideStickers ?? stickers;

    const cleanedMovies = favoriteMovies.map(m => {
      let r = m.rating;
      if (r === '' || r === null || r === undefined || Number.isNaN(Number(r))) r = 3;
      return { ...m, rating: Math.max(0, Math.min(5, Number(r))) };
    });

    const cleanedBooks = favoriteBooks.map(b => {
      let r = b.rating;
      if (r === '' || r === null || r === undefined || Number.isNaN(Number(r))) r = 3;
      return { ...b, rating: Math.max(0, Math.min(5, Number(r))) };
    });

    try {
      // Save Nook Customization
      const custRes = await fetch('/api/nook/customization', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          theme: activeThemeToPersist,
          visibility_nook: visibilityNook,
          bg_color: bgToPersist,
          text_color: textToPersist,
          accent_color: accentToPersist,
          bg_music_url: bgMusicUrl,
          bg_music_title: bgMusicTitle,
          steam_id64: steamId64,
          steam_display_mode: steamDisplayMode,
          spotify_track_url: spotifyTrackUrl,
          apple_music_url: appleMusicUrl,
          card_visibility_json: cardVisibility,
          card_colors_json: {
            cardBg: cardBgToPersist,
            border: borderToPersist,
            borderRadius: radiusToPersist,
            glassBlur: blurToPersist,
            glowIntensity: glowToPersist,
            fontOverride: fontToPersist,
            bgPattern: patternToPersist
          },
          card_titles_json: cardTitles,
          music_tracks_json: { tracks: musicTracks, autoNextPlay, loopPlaylist },
          favorite_movies_json: cleanedMovies,
          favorite_books_json: cleanedBooks,
          hobbies_json: hobbies,
          card_layout_json: cardLayout,
          storygraph_username: storygraphUsername,
          theme_sounds_enabled: themeSoundsEnabled,
          theme_animations_enabled: themeAnimationsEnabled,
          custom_css: customCss
        })
      });

      // Save Stickers
      const stickRes = await fetch('/api/nook/stickers', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ stickers: stickersToPersist })
      });

      const custData = await custRes.json().catch(() => ({}));
      if (custRes.ok && stickRes.ok) {
        setSavedTheme(activeThemeToPersist);
        setSavedBgColor(bgToPersist);
        setSavedCardBgColor(cardBgToPersist);
        setSavedAccentColor(accentToPersist);
        setSavedTextColor(textToPersist);
        setSavedBorderColor(borderToPersist);
        setSavedBorderRadiusPreset(radiusToPersist);
        setSavedGlassBlurPreset(blurToPersist);
        setSavedGlowIntensityPreset(glowToPersist);
        setSavedFontOverridePreset(fontToPersist);
        setSavedBgPatternPreset(patternToPersist);
        const warnings = Array.isArray(custData.css_warnings) ? custData.css_warnings : [];
        setCssWarnings(warnings);
        if (!silent) {
          showToast('Nook customized successfully!', 'success');
          if (warnings.length > 0) {
            showToast(`CSS sandbox warning: ${warnings[0]}`, 'info');
          }
        }
        return true;
      } else {
        if (!silent) showToast(custData.error || 'Failed to save customization', 'error');
        return false;
      }
    } catch (e) {
      if (!silent) showToast('Error saving customization', 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleCommitTheme = async (targetThemeId: string, _palette: ThemePalette) => {
    setTheme(targetThemeId);
    await handleSave(false, targetThemeId);
  };

  // Debounced Autosave Effect (Theme & Color changes require deliberate save action)
  useEffect(() => {
    if (!isInitialLoaded) return;
    if (skipFirstAutosaveRef.current) {
      skipFirstAutosaveRef.current = false;
      return;
    }

    setAutosaveStatus('saving');
    const timer = setTimeout(async () => {
      const ok = await handleSave(true);
      if (ok) {
        setAutosaveStatus('saved');
        if (autosaveIdleTimerRef.current) clearTimeout(autosaveIdleTimerRef.current);
        autosaveIdleTimerRef.current = setTimeout(() => setAutosaveStatus('idle'), 2500);
      } else {
        setAutosaveStatus('idle');
      }
    }, 1500);

    return () => {
      clearTimeout(timer);
      if (autosaveIdleTimerRef.current) clearTimeout(autosaveIdleTimerRef.current);
    };
  }, [
    visibilityNook,
    steamId64, steamDisplayMode, spotifyTrackUrl, appleMusicUrl, bgMusicUrl, bgMusicTitle,
    musicTracks, autoNextPlay, loopPlaylist, cardVisibility, cardTitles, favoriteMovies,
    favoriteBooks, storygraphUsername, themeSoundsEnabled, themeAnimationsEnabled,
    hobbies, customCss, stickers, cardLayout
  ]);

  const hasUnsavedColors =
    bgColor !== savedBgColor ||
    cardBgColor !== savedCardBgColor ||
    accentColor !== savedAccentColor ||
    textColor !== savedTextColor ||
    borderColor !== savedBorderColor ||
    borderRadiusPreset !== savedBorderRadiusPreset ||
    glassBlurPreset !== savedGlassBlurPreset ||
    glowIntensityPreset !== savedGlowIntensityPreset ||
    fontOverridePreset !== savedFontOverridePreset ||
    bgPatternPreset !== savedBgPatternPreset;

  const handleMusicFileUpload = async (file: File | null) => {
    if (!file || !user) return;
    if (file.size > 50 * 1024 * 1024) {
      showToast('Audio file is too large (max 50 MB).', 'error');
      return;
    }
    setIsUploadingAudio(true);
    const formData = new FormData();
    formData.append('music', file);
    try {
      const res = await fetch('/api/nook/upload/music', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const rawText = await res.text();
      let data: any = {};
      try { data = rawText ? JSON.parse(rawText) : {}; } catch { data = {}; }
      const uploadedUrl = data.bg_music_url || data.music_url;
      if (res.ok && uploadedUrl) {
        setBgMusicUrl(uploadedUrl);
        const newTrack: MusicTrack = {
          id: `tr_${Date.now()}`,
          title: bgMusicTitle.trim() || file.name.replace(/\.[^/.]+$/, ''),
          type: 'audio',
          url: uploadedUrl
        };
        setMusicTracks(prev => [...prev, newTrack]);
        showToast('Background audio file uploaded & added to playlist!', 'success');
        applyQuotaMeta(data, true);
      } else {
        applyQuotaMeta(data, false);
        showToast(data.error || `Failed to upload audio file (${res.status})`, 'error');
      }
    } catch (e) {
      showToast('Error uploading audio file', 'error');
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const handleAvatarFileUpload = async (file: File | null, isRecrop = false) => {
    if (!file || !user) return;
    const formData = new FormData();
    formData.append('avatar', file);
    if (!isRecrop && pendingAvatarOrigRef.current) {
      formData.append('avatar_original', pendingAvatarOrigRef.current);
    }
    try {
      const res = await fetch(`/api/nook/upload/avatar?is_recrop=${isRecrop}`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Profile avatar updated successfully!', 'success');
        applyQuotaMeta(data, true);
        refreshUser();
      } else {
        applyQuotaMeta(data, false);
        showToast(data.error || 'Failed to upload avatar', 'error');
      }
    } catch (e) {
      showToast('Error uploading avatar file', 'error');
    } finally {
      pendingAvatarOrigRef.current = null;
    }
  };

  const handleBannerFileUpload = async (file: File | null, isRecrop = false) => {
    if (!file || !user) return;
    const formData = new FormData();
    formData.append('banner', file);
    if (!isRecrop && pendingBannerOrigRef.current) {
      formData.append('banner_original', pendingBannerOrigRef.current);
    }
    try {
      const res = await fetch(`/api/nook/upload/banner?is_recrop=${isRecrop}`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Banner image updated successfully!', 'success');
        applyQuotaMeta(data, true);
        refreshUser();
      } else {
        applyQuotaMeta(data, false);
        showToast(data.error || 'Failed to upload banner', 'error');
      }
    } catch (e) {
      showToast('Error uploading banner file', 'error');
    } finally {
      pendingBannerOrigRef.current = null;
    }
  };

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <h2>Login Required</h2>
        <p>Please log in to customize your Nook.</p>
      </div>
    );
  }

  const activeThemeMeta = getThemeById(theme);
  const currentStyleOverrides = {
    cardBg: cardBgColor,
    border: borderColor,
    borderRadius: borderRadiusPreset,
    glassBlur: glassBlurPreset,
    glowIntensity: glowIntensityPreset,
    fontOverride: fontOverridePreset,
    bgPattern: bgPatternPreset
  };
  const customizerRootProps = buildNookRootProps({
    theme,
    bgColor,
    textColor,
    accentColor,
    overrides: currentStyleOverrides
  });

  const handleGlobalClick = (e: React.MouseEvent) => {
    if (themeSoundsEnabled) {
      playThemeSound(theme, themeSoundsEnabled, 'click', { x: e.clientX, y: e.clientY });
    }
  };

  return (
    <div
      className={customizerRootProps.className}
      style={{ ...customizerRootProps.style, padding: '2rem 1rem' }}
      onClick={handleGlobalClick}
    >
      {/* Theme Animation Overlay in Customizer Live Preview */}
      {themeAnimationsEnabled && <ThemeAnimationOverlay theme={theme} soundsEnabled={themeSoundsEnabled} />}

      {/* Dedicated Visual Sticker Studio Modal */}
      <Suspense fallback={null}>
        {showStickerStudio && (
          <VisualStickerStudioModal
            isOpen={showStickerStudio}
            onClose={() => setShowStickerStudio(false)}
            stickers={stickers}
            onSaveStickers={(updatedStickers) => {
              setStickers(updatedStickers);
              handleSave(false, undefined, updatedStickers);
            }}
            theme={theme}
            bgColor={bgColor}
            cardBgColor={cardBgColor}
            accentColor={accentColor}
            textColor={textColor}
            borderColor={borderColor}
            styleOverrides={currentStyleOverrides}
            cardLayout={cardLayout}
            hobbies={hobbies}
            user={user}
            favoriteMovies={favoriteMovies}
            favoriteBooks={favoriteBooks}
            topFriends={topFriends}
            nookSettings={{
              steam_id64: steamId64,
              steam_display_mode: steamDisplayMode,
              bg_music_url: bgMusicUrl,
              bg_music_title: bgMusicTitle,
              spotify_track_url: spotifyTrackUrl,
              apple_music_url: appleMusicUrl,
              music_tracks_json: musicTracks,
              card_visibility_json: cardVisibility,
              card_titles_json: cardTitles
            }}
          />
        )}
      </Suspense>

      <div style={{ maxWidth: '900px', margin: '0 auto', position: 'relative', zIndex: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 280px' }}>
            <h1 style={{ fontSize: '1.8rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Palette size={28} style={{ flexShrink: 0 }} />
              <span>Nook Visual Studio & Customizer</span>
            </h1>
            <p style={{ opacity: 0.7, marginTop: '0.25rem' }}>Design your dream page with cute themes, audio, stickers, and custom CSS.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0, marginTop: '0.25rem' }}>
            {autosaveStatus === 'saving' && (
              <span style={{ fontSize: '0.78rem', color: 'var(--accent-color)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Sparkles size={14} /> Autosaving...
              </span>
            )}
            {autosaveStatus === 'saved' && (
              <span style={{ fontSize: '0.78rem', color: '#22c55e', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                ✓ Autosaved
              </span>
            )}
            <button onClick={() => handleSave(false)} className="btn-primary" disabled={isSaving} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Save size={18} style={{ flexShrink: 0 }} />
              <span>{isSaving ? 'Saving...' : 'Save Nook'}</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Direct Photo Uploads Panel */}
          <div className="nook-panel">
            <div className="nook-panel-header">
              <Image size={20} />
              <span>Upload Profile Avatar & Banner Images</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>Upload Avatar Image</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}>
                    <Upload size={16} />
                    <span>{avatarFileName || 'Choose Avatar Image...'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) {
                          pendingAvatarOrigRef.current = f;
                          setAvatarFileName(f.name);
                          setCropModal({ isOpen: true, file: f, title: 'Crop Profile Avatar Image', aspectRatio: 1, target: 'avatar', isRecrop: false });
                        }
                        e.target.value = '';
                      }}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {(user?.avatar_original_url || user?.avatar_url) && (
                    <button
                      type="button"
                      onClick={() => {
                        const src = user.avatar_original_url || user.avatar_url;
                        if (src) {
                          setCropModal({ isOpen: true, file: src, title: 'Adjust Avatar Position & Crop', aspectRatio: 1, target: 'avatar', isRecrop: true });
                        }
                      }}
                      className="btn-secondary"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
                    >
                      <Crop size={16} />
                      <span>Adjust Crop</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>Upload Banner Image</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}>
                    <Upload size={16} />
                    <span>{bannerFileName || 'Choose Banner Image...'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) {
                          pendingBannerOrigRef.current = f;
                          setBannerFileName(f.name);
                          setCropModal({ isOpen: true, file: f, title: 'Crop Header Banner Image', aspectRatio: 3, target: 'banner', isRecrop: false });
                        }
                        e.target.value = '';
                      }}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {(user?.banner_original_url || user?.banner_url) && (
                    <button
                      type="button"
                      onClick={() => {
                        const src = user.banner_original_url || user.banner_url;
                        if (src) {
                          setCropModal({ isOpen: true, file: src, title: 'Adjust Banner Position & Crop', aspectRatio: 3, target: 'banner', isRecrop: true });
                        }
                      }}
                      className="btn-secondary"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
                    >
                      <Crop size={16} />
                      <span>Adjust Crop</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Theme Selector & Color Palette Customizer */}
          <div className="nook-panel">
            <div className="nook-panel-header">
              <Sparkles size={20} />
              <span>Choose Nook Theme & Color Palettes</span>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <ThemeBookshelfPicker
                currentSavedThemeId={savedTheme}
                stagedThemeId={theme}
                hasUnsavedColors={hasUnsavedColors}
                onStageTheme={(selectedThemeObj) => {
                  setTheme(selectedThemeObj.id);
                  handleApplyPalette(selectedThemeObj.palette);
                }}
                onCommitTheme={(targetThemeId, palette) => {
                  handleCommitTheme(targetThemeId, palette);
                }}
                onDiscardStagedTheme={handleDiscardStagedTheme}
                isSaving={isSaving}
              />
            </div>

            {/* Theme Sound & Animation Toggles - Rendered dynamically from active theme capability metadata */}
            {(activeThemeMeta?.supportsSounds || activeThemeMeta?.supportsAnimations) && (
              <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.25rem', display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                {activeThemeMeta?.supportsSounds && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={themeSoundsEnabled}
                      onChange={e => setThemeSoundsEnabled(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                    />
                    <span>🔊 Enable Theme Sound Effects (Clicks, Bleeps, Purrs &amp; Chimes)</span>
                  </label>
                )}

                {activeThemeMeta?.supportsAnimations && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={themeAnimationsEnabled}
                      onChange={e => setThemeAnimationsEnabled(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                    />
                    <span>✨ Enable Theme Scenes, Cursors &amp; Animations (Overlays, Trails &amp; Easter Eggs)</span>
                  </label>
                )}
              </div>
            )}

            {/* Custom Theme Color Overrides (All 5 Palette Channels) */}
            <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <h4 style={{ fontSize: '0.92rem', fontWeight: 700, margin: 0 }}>Theme Color Overrides (All 5 Palette Channels):</h4>
                <button
                  type="button"
                  onClick={handleResetToThemeDefaults}
                  className="btn-secondary"
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <RotateCcw size={13} />
                  <span>Reset to Theme Defaults</span>
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.9rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>Base Background</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={toHexInputFallback(bgColor, '#12131c')} onChange={e => setBgColor(e.target.value)} style={{ width: '36px', height: '36px', border: 'none', background: 'none', cursor: 'pointer' }} />
                    <input type="text" value={bgColor} onChange={e => setBgColor(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.8rem' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>Card Panel Surface</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={toHexInputFallback(cardBgColor, '#181b2b')} onChange={e => setCardBgColor(e.target.value)} style={{ width: '36px', height: '36px', border: 'none', background: 'none', cursor: 'pointer' }} />
                    <input type="text" value={cardBgColor} onChange={e => setCardBgColor(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.8rem' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>Accent Highlight</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={toHexInputFallback(accentColor, '#6366f1')} onChange={e => setAccentColor(e.target.value)} style={{ width: '36px', height: '36px', border: 'none', background: 'none', cursor: 'pointer' }} />
                    <input type="text" value={accentColor} onChange={e => setAccentColor(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.8rem' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>Main Text Color</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={toHexInputFallback(textColor, '#ffffff')} onChange={e => setTextColor(e.target.value)} style={{ width: '36px', height: '36px', border: 'none', background: 'none', cursor: 'pointer' }} />
                    <input type="text" value={textColor} onChange={e => setTextColor(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.8rem' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>Card Border Color</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={toHexInputFallback(borderColor, '#6366f1')} onChange={e => setBorderColor(e.target.value)} style={{ width: '36px', height: '36px', border: 'none', background: 'none', cursor: 'pointer' }} />
                    <input type="text" value={borderColor} onChange={e => setBorderColor(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.8rem' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Style & Pop Customization Controls */}
            <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginBottom: '0.75rem' }}>Style &amp; Pop Overrides:</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.9rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Corner Shape</label>
                  <select
                    value={borderRadiusPreset}
                    onChange={e => setBorderRadiusPreset(e.target.value as BorderRadiusPreset)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                  >
                    <option value="">Theme Default</option>
                    <option value="sharp">Sharp (2px)</option>
                    <option value="soft">Soft (10px)</option>
                    <option value="rounded">Rounded (20px)</option>
                    <option value="pill">Expressive Pill (28px)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Backdrop Glass Blur</label>
                  <select
                    value={glassBlurPreset}
                    onChange={e => setGlassBlurPreset(e.target.value as GlassBlurPreset)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                  >
                    <option value="">Theme Default</option>
                    <option value="none">Crisp / No Blur</option>
                    <option value="subtle">Subtle (8px)</option>
                    <option value="medium">Medium Frost (18px)</option>
                    <option value="frosted">Heavy Crystal (30px)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Panel Accent Glow</label>
                  <select
                    value={glowIntensityPreset}
                    onChange={e => setGlowIntensityPreset(e.target.value as GlowIntensityPreset)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                  >
                    <option value="">Theme Default</option>
                    <option value="none">Flat / No Glow</option>
                    <option value="soft">Soft Ambient Halo</option>
                    <option value="vibrant">Vibrant Neon Pop</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Background Pattern</label>
                  <select
                    value={bgPatternPreset}
                    onChange={e => setBgPatternPreset(e.target.value as BgPatternPreset)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                  >
                    <option value="">Theme Default</option>
                    <option value="none">Solid / Clean Gradient</option>
                    <option value="dots">Polka Dot Matrix</option>
                    <option value="grid">Blueprint Grid</option>
                    <option value="scanlines">CRT Scanlines</option>
                    <option value="stars">Starfield Sparkle</option>
                    <option value="diagonal">Retro Diagonal Stripes</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Typography Font</label>
                  <select
                    value={fontOverridePreset}
                    onChange={e => setFontOverridePreset(e.target.value as FontOverridePreset)}
                    style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.35)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                  >
                    <option value="">Theme Default</option>
                    <option value="outfit">Outfit (Modern Clean)</option>
                    <option value="space-grotesk">Space Grotesk (Geometric Sci-Fi)</option>
                    <option value="fredoka">Fredoka (Cozy Rounded)</option>
                    <option value="playfair">Playfair Display (Editorial Serif)</option>
                    <option value="jetbrains">JetBrains Mono (Developer Terminal)</option>
                    <option value="vt323">VT323 (Retro CRT Terminal)</option>
                    <option value="press-start">Press Start 2P (8-Bit Arcade)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Nook Card & Widget Ordering Manager */}
          <div className="nook-panel">
            <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Layers size={20} color="var(--accent-color)" />
                <span>Nook Card Layout & Order Manager</span>
              </div>
              <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>({cardLayout.length} Cards Total)</span>
            </div>

            <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1rem' }}>
              Drag or use <strong>Up ▲ / Down ▼</strong> buttons to reorder your cards in the exact sequence they display on your Nook. You can add custom Markdown/HTML cards or duplicate preformatted cards anytime!
            </p>

            {/* Quick Add Card Buttons */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const newCard: NookCardConfig = {
                    id: `c_md_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                    type: 'markdown',
                    title: 'My Custom Note',
                    enabled: true,
                    content_markdown: '### ✨ Welcome to my Nook!\nWrite your custom markdown text or upload photos here...'
                  };
                  setCardLayout(prev => [...prev, newCard]);
                  showToast('Added Custom Markdown Card!', 'info');
                }}
                style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <FileText size={16} />
                <span>+ Add Custom Markdown Card</span>
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const newCard: NookCardConfig = {
                    id: `c_html_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                    type: 'html',
                    title: 'My Custom HTML Embed',
                    enabled: true,
                    content_html: '<div style="padding: 1rem; text-align: center; background: rgba(99,102,241,0.1); border-radius: 8px;">\n  <h3 style="margin:0; color:#6366f1;">✨ Custom HTML Card</h3>\n  <p>Input raw HTML, embeds, or custom widgets here!</p>\n</div>'
                  };
                  setCardLayout(prev => [...prev, newCard]);
                  showToast('Added Custom HTML Card!', 'info');
                }}
                style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)' }}
              >
                <Code size={16} />
                <span>+ Add Custom HTML Card</span>
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const newCard: NookCardConfig = {
                    id: `c_mg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                    type: 'media_gallery',
                    title: 'Photo & Video Gallery',
                    enabled: true,
                    media_items: [],
                    gallery_layout: 'single-square',
                    frame_style: 'theme',
                    filter_preset: 'none'
                  };
                  setCardLayout(prev => [...prev, newCard]);
                  showToast('Added Media Gallery Card! Upload 1–5 photos or videos below.', 'info');
                }}
                style={{ padding: '0.45rem 0.8rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: 'linear-gradient(135deg, #0ea5e9 0%, #10b981 100%)' }}
              >
                <Image size={16} />
                <span>+ Add Media Gallery Card</span>
              </button>

              {/* Add Preformatted Card Dropdown */}
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <CustomSelect
                  value=""
                  variant="btn-primary"
                  onChange={(val: string | number) => {
                    const strVal = String(val);
                    if (!strVal) return;
                    const labels: Record<string, string> = {
                      bio: 'About Me',
                      music: 'My Music Playlist',
                      friends: 'Top Friends',
                      hobbies: 'Hobbies & Passions',
                      movies: 'Movies & TV Favorites',
                      books: 'Reading Nook & Books',
                      steam: 'Steam Showcase',
                      guestbook: 'Guestbook Notes',
                      media_gallery: 'Photo & Video Gallery'
                    };
                    const newCard: NookCardConfig = {
                      id: `c_${strVal}_${Date.now()}`,
                      type: strVal as any,
                      title: labels[strVal] || 'Card',
                      enabled: true,
                      media_items: strVal === 'media_gallery' ? [] : undefined,
                      gallery_layout: strVal === 'media_gallery' ? 'single-square' : undefined,
                      frame_style: strVal === 'media_gallery' ? 'theme' : undefined,
                      filter_preset: strVal === 'media_gallery' ? 'none' : undefined,
                      favorite_movies: strVal === 'movies' ? [] : undefined,
                      favorite_books: strVal === 'books' ? [] : undefined,
                      music_tracks: strVal === 'music' ? [] : undefined,
                      hobbies: strVal === 'hobbies' ? [] : undefined,
                      steam_id64: strVal === 'steam' ? steamId64 : undefined,
                      steam_display_mode: strVal === 'steam' ? steamDisplayMode : undefined
                    };
                    setCardLayout(prev => [...prev, newCard]);
                    showToast(`Added ${labels[strVal] || 'Card'} Card!`, 'info');
                  }}
                  placeholder="+ Add Preformatted Card..."
                  options={[
                    { value: 'bio', label: '📝 About Me / Bio Card' },
                    { value: 'music', label: '🎵 Profile Anthem & Music Player' },
                    { value: 'friends', label: '👥 Top Friends Grid' },
                    { value: 'hobbies', label: '🎯 Hobbies & Passions' },
                    { value: 'movies', label: '🍿 Movies & TV Showcase' },
                    { value: 'books', label: '📖 Reading Nook & Books' },
                    { value: 'steam', label: '🎮 Steam Gaming Showcase' },
                    { value: 'media_gallery', label: '🖼️ Media Gallery (1–5 Photos/Videos)' }
                  ]}
                  style={{ minWidth: '210px' }}
                />
              </div>
            </div>

            {/* Reorderable List of Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {cardLayout.map((c, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === cardLayout.length - 1;

                return (
                  <div
                    key={c.id}
                    style={{
                      background: 'rgba(0,0,0,0.25)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '10px',
                      padding: '0.75rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 auto', minWidth: 0, flexWrap: 'wrap' }}>
                      {/* Up / Down reorder controls */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flexShrink: 0 }}>
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => {
                            const updated = [...cardLayout];
                            const temp = updated[idx];
                            updated[idx] = updated[idx - 1];
                            updated[idx - 1] = temp;
                            setCardLayout(updated);
                          }}
                          style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: isFirst ? 'rgba(255,255,255,0.2)' : '#fff', cursor: isFirst ? 'default' : 'pointer', padding: '2px 5px', borderRadius: '4px', fontSize: '0.7rem' }}
                          title="Move Card Up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => {
                            const updated = [...cardLayout];
                            const temp = updated[idx];
                            updated[idx] = updated[idx + 1];
                            updated[idx + 1] = temp;
                            setCardLayout(updated);
                          }}
                          style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: isLast ? 'rgba(255,255,255,0.2)' : '#fff', cursor: isLast ? 'default' : 'pointer', padding: '2px 5px', borderRadius: '4px', fontSize: '0.7rem' }}
                          title="Move Card Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>

                    {/* Enable Checkbox */}
                    <input
                      type="checkbox"
                      checked={c.enabled !== false}
                      onChange={e => {
                        const updated = [...cardLayout];
                        updated[idx].enabled = e.target.checked;
                        setCardLayout(updated);
                      }}
                      style={{ width: '18px', height: '18px', accentColor: 'var(--accent-color)', cursor: 'pointer', flexShrink: 0 }}
                    />

                    {/* Card Type Badge */}
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.45rem',
                        borderRadius: '6px',
                        background:
                          c.type === 'markdown'
                            ? 'rgba(56,189,248,0.2)'
                            : c.type === 'html'
                              ? 'rgba(168,85,247,0.2)'
                              : c.type === 'media_gallery'
                                ? 'rgba(16,185,129,0.22)'
                                : 'rgba(255,255,255,0.1)',
                        color:
                          c.type === 'markdown'
                            ? '#38bdf8'
                            : c.type === 'html'
                              ? '#c084fc'
                              : c.type === 'media_gallery'
                                ? '#34d399'
                                : 'var(--text-main)',
                        flexShrink: 0,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {c.type === 'media_gallery' ? 'MEDIA GALLERY' : c.type.toUpperCase()}
                    </span>

                    {/* Card Title Input */}
                    <input
                      type="text"
                      placeholder="Card Title Header..."
                      value={c.title || ''}
                      onChange={e => {
                        const updated = [...cardLayout];
                        updated[idx].title = e.target.value;
                        setCardLayout(updated);
                      }}
                      style={{ flex: '1 1 120px', minWidth: 0, padding: '0.4rem 0.6rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem', fontWeight: 600 }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {/* Delete Card Button */}
                    <button
                      type="button"
                      onClick={() => setCardLayout(cardLayout.filter((_, i) => i !== idx))}
                      style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', borderRadius: '6px', padding: '0.35rem 0.6rem', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                      title="Remove Card"
                    >
                      <Trash2 size={14} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
          </div>

          {/* Dynamic Card Showcase Panels (Dedicated Editor for EVERY Card in cardLayout) */}
          {cardLayout.map((c, cIdx) => {
            const cardNumLabel = `Card #${cIdx + 1}: ${c.title || c.type.toUpperCase()}`;

            const updateCardMovies = (newMovies: any[]) => {
              const updated = [...cardLayout];
              updated[cIdx].favorite_movies = newMovies;
              setCardLayout(updated);
              if (cIdx === cardLayout.findIndex(item => item.type === 'movies')) setFavoriteMovies(newMovies);
            };

            const updateCardBooks = (newBooks: any[]) => {
              const updated = [...cardLayout];
              updated[cIdx].favorite_books = newBooks;
              setCardLayout(updated);
              if (cIdx === cardLayout.findIndex(item => item.type === 'books')) setFavoriteBooks(newBooks);
            };

            const updateCardMusic = (newTracks: any[]) => {
              const updated = [...cardLayout];
              updated[cIdx].music_tracks = newTracks;
              setCardLayout(updated);
              if (cIdx === cardLayout.findIndex(item => item.type === 'music')) setMusicTracks(newTracks);
            };
            const updateCardHobbies = (newHobbies: any[]) => {
              const updated = [...cardLayout];
              updated[cIdx].hobbies = newHobbies;
              setCardLayout(updated);
              if (cIdx === cardLayout.findIndex(item => item.type === 'hobbies')) setHobbies(newHobbies);
            };

            if (c.type === 'steam') {
              const cardExcludedGames: string[] = c.steam_excluded_games || [];

              const toggleGameExclusion = (gameTitle: string) => {
                const cleanTitle = gameTitle.trim();
                if (!cleanTitle) return;
                const isAlreadyExcluded = cardExcludedGames.some(ex => ex.toLowerCase() === cleanTitle.toLowerCase());
                let updatedExclusions: string[];
                if (isAlreadyExcluded) {
                  updatedExclusions = cardExcludedGames.filter(ex => ex.toLowerCase() !== cleanTitle.toLowerCase());
                  showToast(`Restored "${cleanTitle}" to Steam card`, 'info');
                } else {
                  updatedExclusions = [...cardExcludedGames, cleanTitle];
                  showToast(`Excluded "${cleanTitle}" from Steam card`, 'info');
                }
                const updatedLayout = [...cardLayout];
                updatedLayout[cIdx].steam_excluded_games = updatedExclusions;
                setCardLayout(updatedLayout);
              };

              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>🎮 Steam Showcase Settings ({cardNumLabel})</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1rem' }}>
                    Enter any Steam username/display name, 64-bit Steam ID, or Steam profile URL to show live avatar, status, and games:
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Steam Username / Profile ID / URL:</label>
                      <input
                        type="text"
                        placeholder="e.g. TylerHats, 76561198000000000, or https://steamcommunity.com/id/TylerHats"
                        value={c.steam_id64 !== undefined ? c.steam_id64 : steamId64}
                        onChange={e => {
                          const updated = [...cardLayout];
                          updated[cIdx].steam_id64 = e.target.value;
                          setCardLayout(updated);
                          if (cIdx === cardLayout.findIndex(item => item.type === 'steam')) setSteamId64(e.target.value);
                        }}
                        style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Display Mode:</label>
                      <select
                        value={c.steam_display_mode !== undefined ? c.steam_display_mode : steamDisplayMode}
                        onChange={e => {
                          const updated = [...cardLayout];
                          updated[cIdx].steam_display_mode = e.target.value as any;
                          setCardLayout(updated);
                          if (cIdx === cardLayout.findIndex(item => item.type === 'steam')) setSteamDisplayMode(e.target.value as any);
                        }}
                        style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                      >
                        <option value="both">Top 3 Recently Played + Top 3 All-Time Games (Both)</option>
                        <option value="recently_played">Top 3 Recently Played Games (Past 2 Weeks Only)</option>
                        <option value="top_games">Top 3 All-Time Games (Lifetime Hours Only)</option>
                        <option value="none">Hide Games List (Show Avatar & Status Only)</option>
                      </select>
                    </div>
                  </div>

                  {/* Excluded Games List Tag Pills Section */}
                  <div style={{ marginTop: '1.25rem', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span>🚫 Excluded Games Filter List</span>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6, fontWeight: 400 }}>({cardExcludedGames.length} filtered)</span>
                    </div>
                    <p style={{ fontSize: '0.78rem', opacity: 0.75, marginBottom: '0.75rem' }}>
                      Excluded games are hidden from your profile. Next games in line automatically fill the 3 slots! Click any game below or enter title manually:
                    </p>

                    {/* Manual Title Entry */}
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <input
                        type="text"
                        placeholder="Type exact game title to filter..."
                        id={`manual_exclude_${c.id}`}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            const el = e.target as HTMLInputElement;
                            if (el.value) {
                              toggleGameExclusion(el.value);
                              el.value = '';
                            }
                          }
                        }}
                        style={{ flex: 1, padding: '0.45rem 0.65rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.82rem' }}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => {
                          const el = document.getElementById(`manual_exclude_${c.id}`) as HTMLInputElement;
                          if (el && el.value) {
                            toggleGameExclusion(el.value);
                            el.value = '';
                          }
                        }}
                        style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem' }}
                      >
                        + Exclude Title
                      </button>
                    </div>

                    {/* Excluded Pills */}
                    {cardExcludedGames.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                        {cardExcludedGames.map(title => (
                          <span
                            key={title}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              background: 'rgba(239, 68, 68, 0.18)',
                              border: '1px solid rgba(239, 68, 68, 0.4)',
                              color: '#fca5a5',
                              padding: '0.2rem 0.55rem',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 600
                            }}
                          >
                            <span>🚫 {title}</span>
                            <button
                              type="button"
                              onClick={() => toggleGameExclusion(title)}
                              title={`Restore "${title}"`}
                              style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', fontSize: '0.8rem', padding: 0, marginLeft: '0.2rem' }}
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.75rem', opacity: 0.6, fontStyle: 'italic' }}>
                        No games excluded yet. Click any game in the preview below to filter it.
                      </div>
                    )}
                  </div>

                  {/* Live Steam Card Test & Interactive Preview */}
                  <div style={{ marginTop: '1.25rem' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem', opacity: 0.9 }}>
                      <Sparkles size={16} color="var(--accent-color)" />
                      <span>Live Steam Card Test & Interactive Preview:</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: '0.65rem', fontStyle: 'italic' }}>
                      💡 Tip: Click any game in the live preview below to exclude it from your profile card. The next unexcluded game in line will automatically shift up!
                    </p>
                    <SteamWidget
                      title={c.title || 'Steam Showcase'}
                      steamInput={c.steam_id64 !== undefined ? c.steam_id64 : steamId64}
                      displayMode={c.steam_display_mode !== undefined ? c.steam_display_mode : steamDisplayMode}
                      excludedGames={cardExcludedGames}
                      isCustomizerPreview={true}
                      onToggleExclude={toggleGameExclusion}
                    />
                  </div>
                </div>
              );
            }

            if (c.type === 'music') {
              const cardTracks = c.music_tracks || (cIdx === cardLayout.findIndex(item => item.type === 'music') ? musicTracks : []);
              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Music size={20} />
                      <span>🎵 Profile Music Playlist ({cardNumLabel} - {cardTracks.length} tracks)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSpotifySearch(!showSpotifySearch)}
                      className="btn-primary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                    >
                      {showSpotifySearch ? 'Close Search' : 'Search Spotify 🎵'}
                    </button>
                  </div>

                  {showSpotifySearch && (
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                        <input
                          type="text"
                          placeholder="Search track name or artist on Spotify..."
                          value={spotifySearchQ}
                          onChange={e => setSpotifySearchQ(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleSearchSpotify()}
                          style={{ flex: 1, minWidth: 0, padding: '0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem' }}
                        />
                        <button type="button" onClick={handleSearchSpotify} className="btn-primary" style={{ padding: '0.55rem 1rem', fontSize: '0.85rem' }}>
                          Search
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', maxHeight: '240px', overflowY: 'auto' }}>
                        {spotifyResults.map((t: any) => (
                          <div key={t.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '0.65rem', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            {t.albumCover && <img src={t.albumCover} alt="" style={{ width: '45px', height: '45px', borderRadius: '6px', objectFit: 'cover', flexShrink: 0 }} />}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
                              <div style={{ fontSize: '0.75rem', opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.artist}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newTr: MusicTrack = {
                                  id: `tr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                                  title: `${t.title}${t.artist ? ' - ' + t.artist : ''}`,
                                  type: 'spotify',
                                  url: t.spotifyUrl
                                };
                                updateCardMusic([...cardTracks, newTr]);
                                showToast(`Added "${t.title}" to playlist!`, 'success');
                              }}
                              className="btn-primary"
                              style={{ padding: '0.3rem 0.65rem', fontSize: '0.75rem', flexShrink: 0 }}
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Add Streaming Track */}
                    <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.75rem' }}>Add Streaming Track (Spotify or Apple Music):</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', alignItems: 'center' }}>
                        <select
                          value={newTrackType}
                          onChange={e => setNewTrackType(e.target.value as any)}
                          style={{ padding: '0.55rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                        >
                          <option value="spotify">Spotify</option>
                          <option value="apple">Apple Music</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Track Title (e.g. Midnight City)"
                          value={newTrackTitle}
                          onChange={e => setNewTrackTitle(e.target.value)}
                          style={{ padding: '0.55rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                        />
                        <input
                          type="url"
                          placeholder={newTrackType === 'spotify' ? 'https://open.spotify.com/track/...' : 'https://music.apple.com/...'}
                          value={newTrackUrl}
                          onChange={e => setNewTrackUrl(e.target.value)}
                          style={{ padding: '0.55rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newTrackUrl) return;
                            const newTr: MusicTrack = {
                              id: `tr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                              title: newTrackTitle.trim() || 'Track',
                              type: newTrackType,
                              url: newTrackUrl.trim()
                            };
                            updateCardMusic([...cardTracks, newTr]);
                            setNewTrackTitle('');
                            setNewTrackUrl('');
                            showToast('Track added to playlist!', 'success');
                          }}
                          className="btn-primary"
                          style={{ padding: '0.55rem 1rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <Plus size={16} />
                          <span>Add Track</span>
                        </button>
                      </div>
                    </div>

                    {/* Upload Audio File */}
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: '0.85rem', borderRadius: '10px', border: '1px dashed var(--border-color)' }}>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Upload Audio File to Playlist (MP3 / WAV)</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder="Audio Track Title"
                          value={bgMusicTitle}
                          onChange={e => setBgMusicTitle(e.target.value)}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                        />
                        <label className="btn-secondary" style={{ cursor: isUploadingAudio ? 'wait' : 'pointer', opacity: isUploadingAudio ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}>
                          <Upload size={16} />
                          <span>{isUploadingAudio ? 'Uploading & Optimizing...' : (audioFileName || 'Choose Audio File...')}</span>
                          <input
                            type="file"
                            accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.webm"
                            disabled={isUploadingAudio}
                            onChange={async (e) => {
                              const inputEl = e.target;
                              const f = inputEl.files?.[0];
                              if (!f || !user) return;
                              if (f.size > 50 * 1024 * 1024) {
                                showToast('Audio file is too large (max 50 MB).', 'error');
                                inputEl.value = '';
                                return;
                              }
                              setAudioFileName(f.name);
                              setIsUploadingAudio(true);
                              const formData = new FormData();
                              formData.append('music', f);
                              try {
                                const res = await fetch('/api/nook/upload/music?card_only=true', {
                                  method: 'POST',
                                  credentials: 'same-origin',
                                  body: formData
                                });
                                const rawText = await res.text();
                                let data: any = {};
                                try { data = rawText ? JSON.parse(rawText) : {}; } catch { data = {}; }
                                const uploadedUrl = data.bg_music_url || data.music_url;
                                if (res.ok && uploadedUrl) {
                                  const track: MusicTrack = {
                                    id: `tr_${Date.now()}`,
                                    title: bgMusicTitle.trim() || f.name.replace(/\.[^/.]+$/, ''),
                                    type: 'audio',
                                    url: uploadedUrl,
                                    autoplay: false
                                  };
                                  updateCardMusic([...cardTracks, track]);
                                  setBgMusicTitle('');
                                  setAudioFileName('');
                                  showToast('Audio file uploaded to card playlist!', 'success');
                                  applyQuotaMeta(data, true);
                                } else {
                                  applyQuotaMeta(data, false);
                                  showToast(data.error || `Audio upload failed (${res.status})`, 'error');
                                }
                              } catch (err) {
                                showToast('Error uploading audio file', 'error');
                              } finally {
                                setIsUploadingAudio(false);
                                inputEl.value = '';
                              }
                            }}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                    </div>

                    {/* Playlist Tracks Grid */}
                    {cardTracks.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {cardTracks.map((tr: any, trIdx: number) => (
                          <div key={tr.id || trIdx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.25)', padding: '0.5rem 0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}>
                              <span style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.6 }}>#{trIdx + 1}</span>
                              <span style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tr.title}</span>
                              <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', opacity: 0.85, background: 'rgba(255,255,255,0.12)', padding: '0.15rem 0.5rem', borderRadius: '10px', whiteSpace: 'nowrap', flexShrink: 0, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>
                                {tr.type === 'spotify' ? 'SPOTIFY' : tr.type === 'apple' ? 'APPLE MUSIC' : tr.type === 'audio' ? 'MP3' : tr.type}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                              <button
                                type="button"
                                disabled={trIdx === 0}
                                onClick={() => {
                                  const updated = [...cardTracks];
                                  const temp = updated[trIdx];
                                  updated[trIdx] = updated[trIdx - 1];
                                  updated[trIdx - 1] = temp;
                                  updateCardMusic(updated);
                                }}
                                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: '4px', padding: '0.2rem 0.4rem', cursor: trIdx === 0 ? 'default' : 'pointer', opacity: trIdx === 0 ? 0.3 : 1, flexShrink: 0 }}
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                disabled={trIdx === cardTracks.length - 1}
                                onClick={() => {
                                  const updated = [...cardTracks];
                                  const temp = updated[trIdx];
                                  updated[trIdx] = updated[trIdx + 1];
                                  updated[trIdx + 1] = temp;
                                  updateCardMusic(updated);
                                }}
                                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: '4px', padding: '0.2rem 0.4rem', cursor: trIdx === cardTracks.length - 1 ? 'default' : 'pointer', opacity: trIdx === cardTracks.length - 1 ? 0.3 : 1, flexShrink: 0 }}
                              >
                                ▼
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  updateCardMusic(cardTracks.filter((_: any, i: number) => i !== trIdx));
                                }}
                                style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid #ef4444', borderRadius: '4px', padding: '0.2rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <Trash2 size={14} style={{ flexShrink: 0 }} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ opacity: 0.6, fontSize: '0.85rem', margin: 0, textAlign: 'center' }}>No tracks in playlist yet. Add Spotify or Apple Music tracks above! 🎵</p>
                    )}
                  </div>
                </div>
              );
            }

            if (c.type === 'movies') {
              const cardMovies = c.favorite_movies || (cIdx === cardLayout.findIndex(item => item.type === 'movies') ? favoriteMovies : []);
              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span>🎬 Movies & TV Showcase ({cardNumLabel} - {cardMovies.length} items)</span>
                    <button
                      type="button"
                      onClick={() => setShowMoviesSearch(!showMoviesSearch)}
                      className="btn-primary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                    >
                      {showMoviesSearch ? 'Close Search' : 'Search Movies & TV Shows 🍿'}
                    </button>
                  </div>

                  {showMoviesSearch && (
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                        <input
                          type="text"
                          placeholder="Search movie or TV show title..."
                          value={moviesSearchQ}
                          onChange={e => setMoviesSearchQ(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleSearchMovies()}
                          style={{ flex: 1, minWidth: 0, padding: '0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem' }}
                        />
                        <button type="button" onClick={handleSearchMovies} className="btn-primary" style={{ padding: '0.55rem 1rem', fontSize: '0.85rem' }}>
                          Search
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', maxHeight: '240px', overflowY: 'auto' }}>
                        {moviesResults.map(m => (
                          <div key={m.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '8px', textAlign: 'center' }}>
                            <img src={m.posterUrl} alt="" style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '4px', marginBottom: '0.3rem' }} />
                            <div style={{ fontWeight: 700, fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</div>
                            <button
                              type="button"
                              onClick={() => {
                                updateCardMovies([...cardMovies, m]);
                                showToast(`Added "${m.title}" to this card!`, 'success');
                              }}
                              className="btn-primary"
                              style={{ width: '100%', padding: '0.2rem', fontSize: '0.72rem', marginTop: '0.4rem' }}
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {cardMovies.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 135px)', gap: '0.75rem' }}>
                      {cardMovies.map((m: any, mIdx: number) => (
                        <div key={m.id || mIdx} style={{ background: 'rgba(0,0,0,0.25)', padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', position: 'relative' }}>
                          <div style={{ position: 'absolute', top: '6px', right: '6px', display: 'flex', gap: '2px', zIndex: 2 }}>
                            <button
                              type="button"
                              disabled={mIdx === 0}
                              onClick={() => {
                                const updated = [...cardMovies];
                                const temp = updated[mIdx];
                                updated[mIdx] = updated[mIdx - 1];
                                updated[mIdx - 1] = temp;
                                updateCardMovies(updated);
                              }}
                              style={{ background: 'rgba(0,0,0,0.7)', color: mIdx === 0 ? 'rgba(255,255,255,0.3)' : '#fff', border: 'none', borderRadius: '4px', padding: '1px 5px', fontSize: '0.65rem', cursor: mIdx === 0 ? 'default' : 'pointer' }}
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              disabled={mIdx === cardMovies.length - 1}
                              onClick={() => {
                                const updated = [...cardMovies];
                                const temp = updated[mIdx];
                                updated[mIdx] = updated[mIdx + 1];
                                updated[mIdx + 1] = temp;
                                updateCardMovies(updated);
                              }}
                              style={{ background: 'rgba(0,0,0,0.7)', color: mIdx === cardMovies.length - 1 ? 'rgba(255,255,255,0.3)' : '#fff', border: 'none', borderRadius: '4px', padding: '1px 5px', fontSize: '0.65rem', cursor: mIdx === cardMovies.length - 1 ? 'default' : 'pointer' }}
                            >
                              ▼
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateCardMovies(cardMovies.filter((_: any, i: number) => i !== mIdx));
                              }}
                              style={{ background: 'rgba(239, 68, 68, 0.85)', color: '#fff', border: 'none', borderRadius: '4px', padding: '1px 5px', fontSize: '0.65rem', cursor: 'pointer' }}
                            >
                              ✕
                            </button>
                          </div>
                          <img src={m.posterUrl} alt="" style={{ width: '100%', height: '130px', objectFit: 'cover', borderRadius: '4px', marginBottom: '0.3rem' }} />
                          <div style={{ fontWeight: 700, fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</div>
                          <div style={{ marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={!!m.inProgress}
                                onChange={e => {
                                  const checked = e.target.checked;
                                  updateCardMovies(cardMovies.map((item: any, i: number) => i === mIdx ? { ...item, inProgress: checked, onMyList: checked ? false : item.onMyList } : item));
                                }}
                              />
                              <span>In Progress 🍿</span>
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={!!m.onMyList}
                                onChange={e => {
                                  const checked = e.target.checked;
                                  updateCardMovies(cardMovies.map((item: any, i: number) => i === mIdx ? { ...item, onMyList: checked, inProgress: checked ? false : item.inProgress } : item));
                                }}
                              />
                              <span>On My List 📌</span>
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.1rem' }}>
                              <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>Rating:</span>
                              <input
                                type="text"
                                placeholder="5.0"
                                value={m.rating !== undefined && m.rating !== null ? m.rating : ''}
                                onChange={e => {
                                  const val = e.target.value;
                                  updateCardMovies(cardMovies.map((item: any, i: number) => i === mIdx ? { ...item, rating: val } : item));
                                }}
                                style={{ width: '45px', padding: '0.1rem 0.3rem', fontSize: '0.72rem', borderRadius: '4px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#facc15', fontWeight: 700 }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ opacity: 0.6, fontSize: '0.85rem', margin: 0, textAlign: 'center' }}>No movies or TV shows added to this card yet. Search above! 🎬</p>
                  )}
                </div>
              );
            }

            if (c.type === 'books') {
              const cardBooks = c.favorite_books || (cIdx === cardLayout.findIndex(item => item.type === 'books') ? favoriteBooks : []);
              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span>📖 Reading Nook ({cardNumLabel} - {cardBooks.length} books)</span>
                    <button
                      type="button"
                      onClick={() => setShowBooksSearch(!showBooksSearch)}
                      className="btn-primary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                    >
                      {showBooksSearch ? 'Close Search' : 'Search Books 📚'}
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem', background: 'rgba(0,0,0,0.2)', padding: '0.85rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>StoryGraph Username / Handle</label>
                      <input
                        type="text"
                        placeholder="e.g. tylerhats"
                        value={storygraphUsername}
                        onChange={e => setStorygraphUsername(e.target.value)}
                        style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.3rem' }}>Import StoryGraph Library CSV</label>
                      <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}>
                        <FileText size={15} />
                        <span>{csvFileName || 'Choose StoryGraph CSV File...'}</span>
                        <input
                          type="file"
                          accept=".csv"
                          onChange={e => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setCsvFileName(f.name);
                              handleStoryGraphCsvUpload(f);
                            }
                            e.target.value = '';
                          }}
                          style={{ display: 'none' }}
                        />
                      </label>
                    </div>
                  </div>

                  {showBooksSearch && (
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                        <input
                          type="text"
                          placeholder="Search book title or author..."
                          value={booksSearchQ}
                          onChange={e => setBooksSearchQ(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleSearchBooks()}
                          style={{ flex: 1, minWidth: 0, padding: '0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem' }}
                        />
                        <button type="button" onClick={handleSearchBooks} className="btn-primary" style={{ padding: '0.55rem 1rem', fontSize: '0.85rem' }}>
                          Search
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', maxHeight: '240px', overflowY: 'auto' }}>
                        {booksResults.map(b => (
                          <div key={b.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '8px', textAlign: 'center' }}>
                            <img src={b.coverUrl} alt="" style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '4px', marginBottom: '0.3rem' }} />
                            <div style={{ fontWeight: 700, fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.title}</div>
                            <button
                              type="button"
                              onClick={() => {
                                updateCardBooks([...cardBooks, b]);
                                showToast(`Added "${b.title}" to this card!`, 'success');
                              }}
                              className="btn-primary"
                              style={{ width: '100%', padding: '0.2rem', fontSize: '0.72rem', marginTop: '0.4rem' }}
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {cardBooks.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 135px)', gap: '0.75rem' }}>
                      {cardBooks.map((b: any, bIdx: number) => (
                        <div key={b.id || bIdx} style={{ background: 'rgba(0,0,0,0.25)', padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', position: 'relative' }}>
                          <div style={{ position: 'absolute', top: '6px', right: '6px', display: 'flex', gap: '2px', zIndex: 2 }}>
                            <button
                              type="button"
                              disabled={bIdx === 0}
                              onClick={() => {
                                const updated = [...cardBooks];
                                const temp = updated[bIdx];
                                updated[bIdx] = updated[bIdx - 1];
                                updated[bIdx - 1] = temp;
                                updateCardBooks(updated);
                              }}
                              style={{ background: 'rgba(0,0,0,0.7)', color: bIdx === 0 ? 'rgba(255,255,255,0.3)' : '#fff', border: 'none', borderRadius: '4px', padding: '1px 5px', fontSize: '0.65rem', cursor: bIdx === 0 ? 'default' : 'pointer' }}
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              disabled={bIdx === cardBooks.length - 1}
                              onClick={() => {
                                const updated = [...cardBooks];
                                const temp = updated[bIdx];
                                updated[bIdx] = updated[bIdx + 1];
                                updated[bIdx + 1] = temp;
                                updateCardBooks(updated);
                              }}
                              style={{ background: 'rgba(0,0,0,0.7)', color: bIdx === cardBooks.length - 1 ? 'rgba(255,255,255,0.3)' : '#fff', border: 'none', borderRadius: '4px', padding: '1px 5px', fontSize: '0.65rem', cursor: bIdx === cardBooks.length - 1 ? 'default' : 'pointer' }}
                            >
                              ▼
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateCardBooks(cardBooks.filter((_: any, i: number) => i !== bIdx));
                              }}
                              style={{ background: 'rgba(239, 68, 68, 0.85)', color: '#fff', border: 'none', borderRadius: '4px', padding: '1px 5px', fontSize: '0.65rem', cursor: 'pointer' }}
                            >
                              ✕
                            </button>
                          </div>
                          <img src={b.coverUrl} alt="" style={{ width: '100%', height: '130px', objectFit: 'cover', borderRadius: '4px', marginBottom: '0.3rem' }} />
                          <div style={{ fontWeight: 700, fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.title}</div>
                          <div style={{ marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={!!b.inProgress}
                                onChange={e => {
                                  const checked = e.target.checked;
                                  updateCardBooks(cardBooks.map((item: any, i: number) => i === bIdx ? { ...item, inProgress: checked, onMyList: checked ? false : item.onMyList } : item));
                                }}
                              />
                              <span>In Progress 📖</span>
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={!!b.onMyList}
                                onChange={e => {
                                  const checked = e.target.checked;
                                  updateCardBooks(cardBooks.map((item: any, i: number) => i === bIdx ? { ...item, onMyList: checked, inProgress: checked ? false : item.inProgress } : item));
                                }}
                              />
                              <span>On My List 📌</span>
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.1rem' }}>
                              <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>Rating:</span>
                              <input
                                type="text"
                                placeholder="5.0"
                                value={b.rating !== undefined && b.rating !== null ? b.rating : ''}
                                onChange={e => {
                                  const val = e.target.value;
                                  updateCardBooks(cardBooks.map((item: any, i: number) => i === bIdx ? { ...item, rating: val } : item));
                                }}
                                style={{ width: '45px', padding: '0.1rem 0.3rem', fontSize: '0.72rem', borderRadius: '4px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#facc15', fontWeight: 700 }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ opacity: 0.6, fontSize: '0.85rem', margin: 0, textAlign: 'center' }}>No books added to this card yet. Search or import CSV above! 📖</p>
                  )}
                </div>
              );
            }

            if (c.type === 'hobbies') {
              const cardHobbies = c.hobbies || (cIdx === cardLayout.findIndex(item => item.type === 'hobbies') ? hobbies : []);
              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>🎯 Hobbies & Passions ({cardNumLabel} - {cardHobbies.length} items)</span>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                      onClick={() => {
                        const newHobby: HobbyItem = {
                          id: `h_${Date.now()}`,
                          name: 'New Hobby',
                          icon: '✨',
                          category: 'Interest',
                          description: 'Description of your passion'
                        };
                        updateCardHobbies([...cardHobbies, newHobby]);
                      }}
                    >
                      + Add Custom Hobby
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '0.85rem', marginTop: '1rem' }}>
                    {cardHobbies.map((h: any, hIdx: number) => (
                      <div key={h.id || hIdx} style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          {/* Up / Down Reorder buttons for Hobby */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', flexShrink: 0 }}>
                            <button
                              type="button"
                              disabled={hIdx === 0}
                              onClick={() => {
                                const updated = [...cardHobbies];
                                const temp = updated[hIdx];
                                updated[hIdx] = updated[hIdx - 1];
                                updated[hIdx - 1] = temp;
                                updateCardHobbies(updated);
                              }}
                              style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: hIdx === 0 ? 'rgba(255,255,255,0.2)' : '#fff', cursor: hIdx === 0 ? 'default' : 'pointer', padding: '1px 4px', borderRadius: '3px', fontSize: '0.65rem' }}
                              title="Move Hobby Up"
                            >
                              <ArrowUp size={11} />
                            </button>
                            <button
                              type="button"
                              disabled={hIdx === cardHobbies.length - 1}
                              onClick={() => {
                                const updated = [...cardHobbies];
                                const temp = updated[hIdx];
                                updated[hIdx] = updated[hIdx + 1];
                                updated[hIdx + 1] = temp;
                                updateCardHobbies(updated);
                              }}
                              style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: hIdx === cardHobbies.length - 1 ? 'rgba(255,255,255,0.2)' : '#fff', cursor: hIdx === cardHobbies.length - 1 ? 'default' : 'pointer', padding: '1px 4px', borderRadius: '3px', fontSize: '0.65rem' }}
                              title="Move Hobby Down"
                            >
                              <ArrowDown size={11} />
                            </button>
                          </div>

                          <input
                            type="text"
                            placeholder="Emoji"
                            value={h.icon || ''}
                            onChange={e => {
                              const val = e.target.value;
                              updateCardHobbies(cardHobbies.map((item: any, i: number) => i === hIdx ? { ...item, icon: val } : item));
                            }}
                            style={{ width: '42px', padding: '0.4rem 0.2rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.9rem', textAlign: 'center', flexShrink: 0 }}
                          />
                          <input
                            type="text"
                            placeholder="Hobby Name"
                            value={h.name}
                            onChange={e => {
                              const val = e.target.value;
                              updateCardHobbies(cardHobbies.map((item: any, i: number) => i === hIdx ? { ...item, name: val } : item));
                            }}
                            style={{ flex: 1, minWidth: 0, padding: '0.4rem 0.5rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem', fontWeight: 700 }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              updateCardHobbies(cardHobbies.filter((_: any, i: number) => i !== hIdx));
                            }}
                            style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '6px', color: '#ef4444', cursor: 'pointer', padding: '0.35rem 0.55rem', fontSize: '0.85rem', flexShrink: 0 }}
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          type="text"
                          placeholder="Category"
                          value={h.category || ''}
                          onChange={e => {
                            const val = e.target.value;
                            updateCardHobbies(cardHobbies.map((item: any, i: number) => i === hIdx ? { ...item, category: val } : item));
                          }}
                          style={{ width: '100%', padding: '0.35rem', borderRadius: '4px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.78rem' }}
                        />
                        <input
                          type="text"
                          placeholder="Description"
                          value={h.description || ''}
                          onChange={e => {
                            const val = e.target.value;
                            updateCardHobbies(cardHobbies.map((item: any, i: number) => i === hIdx ? { ...item, description: val } : item));
                          }}
                          style={{ width: '100%', padding: '0.35rem', borderRadius: '4px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.78rem' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (c.type === 'markdown' || c.type === 'html') {
              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {c.type === 'markdown' ? <FileText size={18} /> : <Code size={18} />}
                      <span>{cardNumLabel}</span>
                    </span>
                  </div>

                  {c.type === 'markdown' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, opacity: 0.8 }}>Markdown Text Content:</label>
                        <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}>
                          <Upload size={14} />
                          <span>Attach Photo...</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const inputEl = e.target;
                              const f = inputEl.files?.[0];
                              if (!f || !user) return;
                              const formData = new FormData();
                              formData.append('sticker', f);
                              try {
                                const res = await fetch('/api/nook/upload/sticker', {
                                  method: 'POST',
                                  credentials: 'same-origin',
                                  body: formData
                                });
                                const data = await res.json();
                                if (res.ok) {
                                  const imageMarkdown = `\n\n![${f.name}](${data.sticker_url})\n`;
                                  setCardLayout(prev =>
                                    prev.map((item, idx) =>
                                      idx === cIdx
                                        ? { ...item, content_markdown: (item.content_markdown || '') + imageMarkdown }
                                        : item
                                    )
                                  );
                                  showToast('Photo inserted into Markdown card!', 'success');
                                  applyQuotaMeta(data, true);
                                } else {
                                  applyQuotaMeta(data, false);
                                  showToast(data.error || 'Failed to upload image', 'error');
                                }
                              } catch (err) {
                                showToast('Error uploading image', 'error');
                              } finally {
                                inputEl.value = '';
                              }
                            }}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.2rem' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, opacity: 0.85 }}>Card Header Icon / Emoji:</label>
                        <input
                          type="text"
                          placeholder="e.g. 📄, ✨, 🚀, 💻"
                          value={c.icon || ''}
                          onChange={e => {
                            const updated = [...cardLayout];
                            updated[cIdx].icon = e.target.value;
                            setCardLayout(updated);
                          }}
                          style={{ width: '100px', padding: '0.35rem 0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem' }}
                        />
                      </div>
                      <textarea
                        rows={5}
                        value={c.content_markdown || ''}
                        onChange={e => {
                          const updated = [...cardLayout];
                          updated[cIdx].content_markdown = e.target.value;
                          setCardLayout(updated);
                        }}
                        placeholder="Write markdown content..."
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem', fontFamily: 'monospace' }}
                      />
                      <div style={{ background: 'rgba(0,0,0,0.25)', border: '1px dashed var(--border-color)', borderRadius: '8px', padding: '0.85rem' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.6, marginBottom: '0.4rem', textTransform: 'uppercase' }}>✨ Live Card Preview:</div>
                        <MarkdownRenderer content={c.content_markdown || ''} />
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, opacity: 0.85 }}>Card Header Icon / Emoji:</label>
                        <input
                          type="text"
                          placeholder="e.g. ⚡, 🎨, 🛠️, 💻"
                          value={c.icon || ''}
                          onChange={e => {
                            const updated = [...cardLayout];
                            updated[cIdx].icon = e.target.value;
                            setCardLayout(updated);
                          }}
                          style={{ width: '100px', padding: '0.35rem 0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem' }}
                        />
                      </div>
                      <label style={{ fontSize: '0.8rem', fontWeight: 600, opacity: 0.8 }}>Raw HTML Code Content:</label>
                      <textarea
                        rows={5}
                        value={c.content_html || ''}
                        onChange={e => {
                          const updated = [...cardLayout];
                          updated[cIdx].content_html = e.target.value;
                          setCardLayout(updated);
                        }}
                        placeholder="Input custom HTML markup..."
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.85rem', fontFamily: 'monospace' }}
                      />
                      <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px dashed var(--border-color)', borderRadius: '8px', padding: '0.85rem' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.6, marginBottom: '0.5rem' }}>HTML CARD PREVIEW:</div>
                        <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(c.content_html || '') }} />
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            if (c.type === 'media_gallery') {
              const items = c.media_items || [];
              const layoutOptions = getLayoutOptionsForCount(items.length || 1);
              const isGalleryUploading = galleryUploadingCardId === c.id;
              const isOverQuota = Boolean(userQuota?.overQuota);

              return (
                <div key={c.id} className="nook-panel">
                  <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Image size={18} />
                      <span>{cardNumLabel}</span>
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '0.18rem 0.5rem', borderRadius: '999px', background: 'rgba(14, 165, 233, 0.2)', color: '#7dd3fc' }}>
                        {items.length} / 5 items
                      </span>
                      {userQuota && userQuota.quotaMb > 0 && (
                        <a
                          href="/media"
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '0.18rem 0.55rem',
                            borderRadius: '999px',
                            textDecoration: 'none',
                            background: isOverQuota ? '#ef4444' : 'rgba(255,255,255,0.1)',
                            color: isOverQuota ? '#ffffff' : 'var(--text-main)'
                          }}
                          title="Open Personal Media Library"
                        >
                          {isOverQuota
                            ? `OVER QUOTA (${userQuota.percentUsed}%)`
                            : `${(userQuota.usedBytes / (1024 * 1024)).toFixed(1)} / ${userQuota.quotaMb} MB`}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Over-Quota / Hard-Cap Alert Banner */}
                  {(isOverQuota || galleryQuotaError) && (
                    <div style={{
                      marginBottom: '0.85rem',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      background: 'rgba(239, 68, 68, 0.18)',
                      border: '1px solid #ef4444',
                      color: '#fecaca',
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      flexWrap: 'wrap'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1, minWidth: '200px' }}>
                        <AlertTriangle size={16} color="#ef4444" style={{ flexShrink: 0 }} />
                        <span>
                          {galleryQuotaError ||
                            `Storage Warning: You are over your ${userQuota?.quotaMb} MB base quota (${userQuota?.percentUsed}% used, max hard cap ${userQuota?.hardCapMb} MB w/ +${userQuota?.overprovisionPct}%).`}
                        </span>
                      </div>
                      <a href="/media" className="btn-secondary" style={{ fontSize: '0.74rem', padding: '0.25rem 0.6rem', textDecoration: 'none' }}>
                        Manage Media Library →
                      </a>
                    </div>
                  )}

                  {/* Gallery Upload & Settings Controls */}
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <label
                        className="btn-primary"
                        style={{
                          cursor: items.length >= 5 || isGalleryUploading ? 'not-allowed' : 'pointer',
                          opacity: items.length >= 5 || isGalleryUploading ? 0.55 : 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.82rem',
                          padding: '0.45rem 0.85rem'
                        }}
                      >
                        <Upload size={15} />
                        <span>{isGalleryUploading ? 'Processing Upload...' : items.length >= 5 ? 'Gallery Full (5/5)' : '+ Upload Photo or Video'}</span>
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                          disabled={items.length >= 5 || isGalleryUploading}
                          onChange={(e) => {
                            const inputEl = e.target;
                            const file = inputEl.files?.[0];
                            inputEl.value = '';
                            if (!file) return;

                            if (userQuota && userQuota.hardCapBytes > 0 && userQuota.usedBytes + file.size > userQuota.hardCapBytes && file.type.startsWith('video/')) {
                              const errMsg = `Upload blocked: video (${(file.size / (1024 * 1024)).toFixed(2)} MB) would exceed your ${userQuota.quotaMb} MB cap (+${userQuota.overprovisionPct}% over-provisioning = ${userQuota.hardCapMb} MB max).`;
                              setGalleryQuotaError(errMsg);
                              showToast(errMsg, 'error');
                              return;
                            }

                            if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)) {
                              handleMediaGalleryUpload(cIdx, file, { mediaTypeHint: 'video' });
                              return;
                            }

                            if (userQuota && userQuota.hardCapBytes > 0 && userQuota.usedBytes >= userQuota.hardCapBytes) {
                              const errMsg = `Upload blocked: storage is full (${(userQuota.usedBytes / (1024 * 1024)).toFixed(2)} / ${userQuota.hardCapMb} MB max cap). Delete unused files in your Media Library first.`;
                              setGalleryQuotaError(errMsg);
                              showToast(errMsg, 'error');
                              return;
                            }

                            pendingGalleryOrigRef.current = file;
                            setCropModal({
                              isOpen: true,
                              file,
                              title: 'Crop Gallery Photo (1:1 Square Recommended)',
                              aspectRatio: 1,
                              target: 'media_gallery',
                              isRecrop: false,
                              allowAspectChoice: true,
                              allowSkipCrop: true,
                              cardIdx: cIdx
                            });
                          }}
                          style={{ display: 'none' }}
                        />
                      </label>

                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={items.length >= 5 || isGalleryUploading}
                        onClick={() => openMediaLibraryPicker(cIdx)}
                        style={{
                          cursor: items.length >= 5 || isGalleryUploading ? 'not-allowed' : 'pointer',
                          opacity: items.length >= 5 || isGalleryUploading ? 0.55 : 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.82rem',
                          padding: '0.45rem 0.8rem'
                        }}
                        title="Reuse an existing photo or video from your Personal Media Library without using extra storage"
                      >
                        <FolderOpen size={15} />
                        <span>Pick from Library</span>
                      </button>
                    </div>

                    {items.length > 0 && (
                      <div style={{ minWidth: '175px', flex: '1 1 175px' }}>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, opacity: 0.8, marginBottom: '0.2rem' }}>
                          Layout ({items.length} {items.length === 1 ? 'Item' : 'Items'})
                        </label>
                        <CustomSelect
                          value={c.gallery_layout || getDefaultLayoutForCount(items.length)}
                          onChange={(val) => {
                            setCardLayout(prev =>
                              prev.map((item, idx) => (idx === cIdx ? { ...item, gallery_layout: String(val) as MediaGalleryLayout } : item))
                            );
                          }}
                          options={layoutOptions}
                        />
                      </div>
                    )}

                    <div style={{ minWidth: '175px', flex: '1 1 175px' }}>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, opacity: 0.8, marginBottom: '0.2rem' }}>
                        Frame / Border Style
                      </label>
                      <CustomSelect
                        value={c.frame_style || 'theme'}
                        onChange={(val) => {
                          setCardLayout(prev =>
                            prev.map((item, idx) => (idx === cIdx ? { ...item, frame_style: String(val) as MediaFrameStyle } : item))
                          );
                        }}
                        options={MEDIA_FRAME_OPTIONS}
                      />
                    </div>

                    <div style={{ minWidth: '165px', flex: '1 1 165px' }}>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, opacity: 0.8, marginBottom: '0.2rem' }}>
                        Gallery Filter
                      </label>
                      <CustomSelect
                        value={c.filter_preset || 'none'}
                        onChange={(val) => {
                          setCardLayout(prev =>
                            prev.map((item, idx) => (idx === cIdx ? { ...item, filter_preset: String(val) as MediaFilterPreset } : item))
                          );
                        }}
                        options={MEDIA_FILTER_OPTIONS}
                      />
                    </div>

                    <div style={{ width: '95px' }}>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, opacity: 0.8, marginBottom: '0.2rem' }}>Header Icon</label>
                      <input
                        type="text"
                        placeholder="🖼️"
                        value={c.icon || ''}
                        onChange={e => {
                          const updated = [...cardLayout];
                          updated[cIdx].icon = e.target.value;
                          setCardLayout(updated);
                        }}
                        style={{ width: '100%', padding: '0.42rem 0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.84rem' }}
                      />
                    </div>
                  </div>

                  {/* Per-Item List Editor (Reorder, Re-Crop retaining original, Caption, Filter, Remove) */}
                  {items.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                      {items.map((item, itemIdx) => {
                        const effectiveItemFilter = resolveItemFilter(item.filter, c.filter_preset);
                        const itemFilterCss = getFilterCss(effectiveItemFilter);
                        return (
                        <div
                          key={item.id || itemIdx}
                          style={{
                            background: 'rgba(0,0,0,0.28)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '10px',
                            padding: '0.55rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem'
                          }}
                        >
                          <div style={{ height: '105px', borderRadius: '6px', overflow: 'hidden', background: 'rgba(0,0,0,0.35)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {item.media_type === 'video' ? (
                              <>
                                <video
                                  src={`${item.url}#t=0.001`}
                                  poster={item.poster_url || undefined}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', filter: itemFilterCss }}
                                />
                                <span style={{ position: 'absolute', top: '4px', left: '4px', background: 'rgba(15,23,42,0.8)', borderRadius: '4px', padding: '2px 5px', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                  <Film size={11} /> Video
                                </span>
                              </>
                            ) : (
                              <div
                                className="media-tile-filter-layer"
                                data-filter={effectiveItemFilter}
                                style={{ filter: itemFilterCss }}
                              >
                                <img src={item.url} alt={item.caption || 'Gallery item'} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                              </div>
                            )}
                          </div>

                          <input
                            type="text"
                            placeholder="Optional caption..."
                            maxLength={180}
                            value={item.caption || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCardLayout(prev =>
                                prev.map((card, idx) =>
                                  idx === cIdx
                                    ? {
                                        ...card,
                                        media_items: (card.media_items || []).map((mi, mIdx) =>
                                          mIdx === itemIdx ? { ...mi, caption: val } : mi
                                        )
                                      }
                                    : card
                                )
                              );
                            }}
                            style={{ width: '100%', padding: '0.32rem 0.5rem', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-color)', color: '#fff', fontSize: '0.76rem' }}
                          />

                          <select
                            value={item.filter || 'inherit'}
                            onChange={(e) => {
                              const val = e.target.value as MediaFilterPreset | 'inherit';
                              setCardLayout(prev =>
                                prev.map((card, idx) =>
                                  idx === cIdx
                                    ? {
                                        ...card,
                                        media_items: (card.media_items || []).map((mi, mIdx) =>
                                          mIdx === itemIdx ? { ...mi, filter: val } : mi
                                        )
                                      }
                                    : card
                                )
                              );
                            }}
                            style={{ width: '100%', padding: '0.28rem 0.4rem', borderRadius: '6px', background: 'rgba(15,23,42,0.85)', border: '1px solid var(--border-color)', color: '#e2e8f0', fontSize: '0.74rem' }}
                          >
                            <option value="inherit">Filter: Use Card Filter</option>
                            {MEDIA_FILTER_OPTIONS.map(f => (
                              <option key={f.value} value={f.value}>
                                {f.label}
                              </option>
                            ))}
                          </select>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.25rem' }}>
                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              <button
                                type="button"
                                disabled={itemIdx === 0}
                                className="btn-secondary"
                                onClick={() => {
                                  setCardLayout(prev =>
                                    prev.map((card, idx) => {
                                      if (idx !== cIdx) return card;
                                      const arr = [...(card.media_items || [])];
                                      [arr[itemIdx - 1], arr[itemIdx]] = [arr[itemIdx], arr[itemIdx - 1]];
                                      return { ...card, media_items: arr };
                                    })
                                  );
                                }}
                                style={{ padding: '0.22rem 0.38rem', fontSize: '0.72rem', opacity: itemIdx === 0 ? 0.4 : 1 }}
                                title="Move Earlier"
                              >
                                <ArrowLeft size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={itemIdx === items.length - 1}
                                className="btn-secondary"
                                onClick={() => {
                                  setCardLayout(prev =>
                                    prev.map((card, idx) => {
                                      if (idx !== cIdx) return card;
                                      const arr = [...(card.media_items || [])];
                                      [arr[itemIdx + 1], arr[itemIdx]] = [arr[itemIdx], arr[itemIdx + 1]];
                                      return { ...card, media_items: arr };
                                    })
                                  );
                                }}
                                style={{ padding: '0.22rem 0.38rem', fontSize: '0.72rem', opacity: itemIdx === items.length - 1 ? 0.4 : 1 }}
                                title="Move Later"
                              >
                                <ArrowRight size={12} />
                              </button>
                            </div>

                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              {item.media_type === 'image' && (
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  onClick={() => {
                                    const origUrl = item.original_url || item.url;
                                    setCropModal({
                                      isOpen: true,
                                      file: origUrl,
                                      title: 'Re-Crop Photo from Original',
                                      aspectRatio: item.aspect_ratio || 1,
                                      target: 'media_gallery',
                                      isRecrop: true,
                                      allowAspectChoice: true,
                                      allowSkipCrop: true,
                                      cardIdx: cIdx,
                                      itemIdx,
                                      existingOriginalUrl: origUrl
                                    });
                                  }}
                                  style={{ padding: '0.22rem 0.45rem', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                  title="Adjust crop using preserved original image"
                                >
                                  <Crop size={12} />
                                  <span>Re-Crop</span>
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => {
                                  setCardLayout(prev =>
                                    prev.map((card, idx) => {
                                      if (idx !== cIdx) return card;
                                      const nextItems = (card.media_items || []).filter((_, mIdx) => mIdx !== itemIdx);
                                      const validLayouts = getLayoutOptionsForCount(nextItems.length || 1);
                                      const nextLayout =
                                        card.gallery_layout && validLayouts.some(l => l.value === card.gallery_layout)
                                          ? card.gallery_layout
                                          : getDefaultLayoutForCount(nextItems.length || 1);
                                      return { ...card, media_items: nextItems, gallery_layout: nextLayout };
                                    })
                                  );
                                }}
                                style={{ padding: '0.22rem 0.4rem', color: '#f87171' }}
                                title="Remove from Gallery"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Live Gallery Card Preview */}
                  <div style={{ background: 'rgba(0,0,0,0.22)', border: '1px dashed var(--border-color)', borderRadius: '10px', padding: '0.75rem' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.65, marginBottom: '0.45rem', textTransform: 'uppercase' }}>
                      ✨ Live Media Gallery Preview
                    </div>
                    <MediaGalleryWidget
                      title=""
                      items={items}
                      layout={c.gallery_layout}
                      frameStyle={c.frame_style}
                      filterPreset={c.filter_preset}
                      isPreview
                    />
                  </div>
                </div>
              );
            }

            return null;
          })}

          {/* Visual Sticker Studio & Badges Layer */}
          <div className="nook-panel">
            <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Layers size={20} style={{ flexShrink: 0 }} />
                <span>Visual Sticker Studio & Custom Uploads</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleSave();
                  setShowStickerStudio(true);
                }}
                className="btn-primary"
                style={{ padding: '0.4rem 0.9rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Sparkles size={16} />
                <span>Open Visual Sticker Studio</span>
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1rem' }}>
              Click <strong>Open Visual Sticker Studio</strong> above to launch a live interactive editor where you can drag, scale, rotate, and assign sticker layers over your Nook layout!
            </p>

            {/* Custom Sticker Upload */}
            <div style={{ background: 'rgba(0,0,0,0.2)', padding: '0.85rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.2rem' }}>Upload Custom Sticker Image (PNG / GIF / SVG / WebP)</label>
                <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Uploaded custom stickers appear automatically in your Visual Sticker Studio.</span>
              </div>
              <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem', alignSelf: 'flex-start' }}>
                <Upload size={16} />
                <span>{stickerFileName || 'Choose Custom Sticker Image...'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setStickerFileName(f.name);
                      setCropModal({ isOpen: true, file: f, title: 'Crop Custom Sticker Image', aspectRatio: 1, target: 'sticker' });
                    }
                    e.target.value = '';
                  }}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {/* Preset Sticker Pickers */}
            <div style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.7, marginBottom: '0.5rem', textTransform: 'uppercase' }}>
              Preset Stickers Library:
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              {PRESET_STICKERS.map((st) => {
                const isEmoji = !st.url.startsWith('/') && !st.url.startsWith('http') && !st.url.startsWith('data:');
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleAddSticker(st.url)}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '10px',
                      padding: '0.5rem 0.75rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      color: 'var(--text-main)'
                    }}
                  >
                    {isEmoji ? (
                      <span style={{ fontSize: '1.4rem', display: 'inline-flex', alignItems: 'center' }}>{st.url}</span>
                    ) : (
                      <img src={st.url} alt={st.name} style={{ width: '24px', height: '24px', objectFit: 'contain' }} />
                    )}
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{st.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Canvas Stickers List */}
            {stickers.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>Active Canvas Stickers ({stickers.length}):</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {stickers.map((st: Sticker, idx: number) => {
                    const isEmoji = !st.sticker_url.startsWith('/') && !st.sticker_url.startsWith('http') && !st.sticker_url.startsWith('data:');
                    return (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.25)', padding: '0.5rem 0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          {isEmoji ? (
                            <span style={{ fontSize: '1.4rem', display: 'inline-flex', alignItems: 'center' }}>{st.sticker_url}</span>
                          ) : (
                            <img src={st.sticker_url} alt="" style={{ width: '24px', height: '24px', objectFit: 'contain' }} />
                          )}
                          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Sticker #{idx + 1}</span>
                          <span style={{ fontSize: '0.75rem', opacity: 0.7, background: 'rgba(255,255,255,0.1)', padding: '0.15rem 0.5rem', borderRadius: '10px' }}>
                            Layer: {st.layer === 'behind_cards' ? 'Behind Cards' : 'Above Cards'}
                          </span>
                          <span style={{ fontSize: '0.75rem', opacity: 0.78, background: st.anchor_type === 'card' ? 'rgba(99,102,241,0.22)' : 'rgba(255,255,255,0.08)', padding: '0.15rem 0.5rem', borderRadius: '10px' }}>
                            {st.anchor_type === 'card' && st.anchor_id ? `Pinned: ${st.anchor_id}` : 'Free Canvas'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <button
                            type="button"
                            onClick={() => handleToggleStickerLayer(idx)}
                            className="btn-secondary"
                            style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                          >
                            Toggle Layer
                          </button>
                          <Trash2 size={16} style={{ cursor: 'pointer', color: '#ef4444' }} onClick={() => handleRemoveSticker(idx)} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Custom CSS Editor */}
          <div className="nook-panel">
            <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Code size={20} />
                <span>Custom CSS Overrides</span>
              </div>
              <button
                type="button"
                onClick={handleValidateCss}
                disabled={isValidatingCss}
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Shield size={14} />
                <span>{isValidatingCss ? 'Validating...' : 'Validate CSS'}</span>
              </button>
            </div>
            <p style={{ fontSize: '0.8rem', opacity: 0.78, margin: '0 0 0.65rem 0' }}>
              Your rules are automatically AST-scoped under <code style={{ color: 'var(--accent-color)' }}>.nook-user-scope</code> so you can style your Nook freely without affecting global navigation or external URLs.
            </p>
            {cssWarnings.length > 0 && (
              <div style={{ marginBottom: '0.75rem', padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.14)', border: '1px solid rgba(245, 158, 11, 0.45)', fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#fbbf24', marginBottom: '0.25rem' }}>
                  <AlertTriangle size={14} />
                  <span>CSS Sandbox Notes ({cssWarnings.length})</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                  {cssWarnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <textarea
              rows={5}
              placeholder="/* Inject custom CSS rules for your Nook! */&#10;.nook-panel { border-color: #ff007f; }"
              value={customCss}
              onChange={e => setCustomCss(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                fontFamily: 'monospace',
                fontSize: '0.85rem',
                borderRadius: 'var(--border-radius-btn)',
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid var(--border-color)',
                color: '#22c55e'
              }}
            />
          </div>
        </div>
      </div>

      <ImageCropModal
        isOpen={cropModal.isOpen}
        imageFile={cropModal.file}
        title={cropModal.title}
        aspectRatio={cropModal.aspectRatio}
        allowAspectChoice={cropModal.allowAspectChoice}
        allowSkipCrop={cropModal.allowSkipCrop}
        onCropComplete={(croppedFile, meta) => {
          if (cropModal.target === 'avatar') {
            handleAvatarFileUpload(croppedFile, cropModal.isRecrop);
          } else if (cropModal.target === 'banner') {
            handleBannerFileUpload(croppedFile, cropModal.isRecrop);
          } else if (cropModal.target === 'sticker') {
            handleCustomStickerUpload(croppedFile);
          } else if (cropModal.target === 'media_gallery' && cropModal.cardIdx !== undefined) {
            handleMediaGalleryUpload(cropModal.cardIdx, croppedFile, {
              itemIdx: cropModal.itemIdx,
              existingOriginalUrl: cropModal.existingOriginalUrl,
              aspectRatio: meta?.aspectRatio,
              skippedCrop: meta?.skippedCrop,
              mediaTypeHint: 'image'
            });
          }
        }}
        onClose={() => {
          pendingAvatarOrigRef.current = null;
          pendingBannerOrigRef.current = null;
          pendingGalleryOrigRef.current = null;
          setCropModal({ ...cropModal, isOpen: false, file: null, allowAspectChoice: false, allowSkipCrop: false });
        }}
      />

      {/* Pick from Personal Media Library Modal */}
      {libraryPickerState.isOpen && libraryPickerState.cardIdx !== null && (() => {
        const targetCard = cardLayout[libraryPickerState.cardIdx];
        const currentCardItems = targetCard?.media_items || [];
        const existingUrls = new Set(currentCardItems.map(i => i.url));
        const filteredLib = libraryPickerState.items.filter(it => {
          if (libraryPickerState.tab === 'images') return it.mime_type?.startsWith('image/');
          if (libraryPickerState.tab === 'videos') return it.mime_type?.startsWith('video/');
          return true;
        });

        const closePicker = () =>
          setLibraryPickerState(prev => ({ ...prev, isOpen: false, cardIdx: null }));

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pick from Personal Media Library"
            onClick={closePicker}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.8)',
              backdropFilter: 'blur(6px)',
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem'
            }}
          >
            <div
              className="nook-panel"
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '780px',
                maxHeight: '86vh',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                padding: '1.25rem',
                overflow: 'hidden'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <FolderOpen size={20} color="var(--accent-color)" />
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>Pick from Media Library</h3>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '0.18rem 0.55rem', borderRadius: '999px', background: 'rgba(14, 165, 233, 0.2)', color: '#7dd3fc' }}>
                    {currentCardItems.length} / 5 items
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closePicker}
                  aria-label="Close Media Library Picker"
                  style={{ background: 'none', border: 'none', color: 'var(--text-main)', cursor: 'pointer', padding: '4px', opacity: 0.78 }}
                >
                  <X size={20} />
                </button>
              </div>

              {!libraryPickerState.disabled && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {[
                      { id: 'all', label: `All (${libraryPickerState.items.length})` },
                      { id: 'images', label: `Photos (${libraryPickerState.items.filter(f => f.mime_type?.startsWith('image/')).length})` },
                      { id: 'videos', label: `Videos (${libraryPickerState.items.filter(f => f.mime_type?.startsWith('video/')).length})` }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setLibraryPickerState(prev => ({ ...prev, tab: tab.id as any }))}
                        className={libraryPickerState.tab === tab.id ? 'btn-primary' : 'btn-secondary'}
                        style={{ fontSize: '0.78rem', padding: '0.3rem 0.75rem' }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => openMediaLibraryPicker(libraryPickerState.cardIdx!)}
                    className="btn-secondary"
                    style={{ fontSize: '0.76rem', padding: '0.32rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    title="Refresh Media Library"
                  >
                    <RefreshCw size={13} />
                    <span>Refresh</span>
                  </button>
                </div>
              )}

              <div style={{ flex: 1, overflowY: 'auto', minHeight: '220px', paddingRight: '0.2rem' }}>
                {libraryPickerState.loading ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', opacity: 0.75, fontSize: '0.88rem' }}>
                    Loading your Personal Media Library...
                  </div>
                ) : libraryPickerState.error ? (
                  <div style={{ textAlign: 'center', padding: '2.5rem 1rem', opacity: 0.85, fontSize: '0.88rem' }}>
                    <p style={{ margin: '0 0 0.75rem 0' }}>{libraryPickerState.error}</p>
                    {!libraryPickerState.disabled && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openMediaLibraryPicker(libraryPickerState.cardIdx!)}
                      >
                        Retry
                      </button>
                    )}
                  </div>
                ) : filteredLib.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', opacity: 0.72, fontSize: '0.86rem' }}>
                    No matching photos or videos found in your library yet. Use <strong>+ Upload Photo or Video</strong> or visit <a href="/media" style={{ color: 'var(--accent-color)' }}>/media</a> to upload media first.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.75rem' }}>
                    {filteredLib.map(it => {
                      const isVid = Boolean(it.mime_type?.startsWith('video/'));
                      const alreadyInCard = existingUrls.has(it.url);
                      const isCardFull = currentCardItems.length >= 5;
                      const sizeLabel =
                        it.size_bytes >= 1024 * 1024
                          ? `${(it.size_bytes / (1024 * 1024)).toFixed(2)} MB`
                          : `${Math.max(1, Math.round(it.size_bytes / 1024))} KB`;

                      return (
                        <div
                          key={it.id}
                          style={{
                            background: 'rgba(0,0,0,0.28)',
                            border: alreadyInCard ? '1px solid rgba(34, 197, 94, 0.7)' : '1px solid var(--border-color)',
                            borderRadius: '10px',
                            padding: '0.5rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem'
                          }}
                        >
                          <div style={{ height: '100px', borderRadius: '6px', overflow: 'hidden', background: 'rgba(0,0,0,0.4)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {isVid ? (
                              <>
                                <video
                                  src={`${it.url}#t=0.001`}
                                  poster={it.poster_url || undefined}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                                <span style={{ position: 'absolute', top: '4px', left: '4px', background: 'rgba(15,23,42,0.85)', borderRadius: '4px', padding: '2px 5px', fontSize: '0.66rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                  <Film size={10} /> Video
                                </span>
                              </>
                            ) : (
                              <img
                                src={it.url}
                                alt={it.original_name || it.filename}
                                loading="lazy"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            )}
                            {alreadyInCard && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: '4px',
                                  right: '4px',
                                  background: 'rgba(34, 197, 94, 0.9)',
                                  color: '#ffffff',
                                  borderRadius: '999px',
                                  padding: '1px 6px',
                                  fontSize: '0.65rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px'
                                }}
                              >
                                <Check size={10} /> In Gallery
                              </span>
                            )}
                          </div>

                          <div
                            style={{ fontSize: '0.75rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                            title={it.original_name || it.filename}
                          >
                            {it.original_name || it.filename}
                          </div>
                          <div style={{ fontSize: '0.68rem', opacity: 0.68 }}>
                            {it.kind} • {sizeLabel}
                          </div>

                          <button
                            type="button"
                            disabled={isCardFull}
                            onClick={() => handlePickLibraryItem(it)}
                            className={alreadyInCard ? 'btn-secondary' : 'btn-primary'}
                            style={{
                              width: '100%',
                              padding: '0.32rem 0.5rem',
                              fontSize: '0.75rem',
                              opacity: isCardFull ? 0.5 : 1,
                              cursor: isCardFull ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {isCardFull ? 'Gallery Full' : alreadyInCard ? '+ Add Again' : '+ Add to Gallery'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '0.45rem', borderTop: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.74rem', opacity: 0.72 }}>
                  Reusing files from your Personal Media Library does not consume additional storage quota.
                </span>
                <button type="button" onClick={closePicker} className="btn-primary" style={{ fontSize: '0.82rem', padding: '0.4rem 1rem' }}>
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
