import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Image as ImageIcon, Maximize2, X } from 'lucide-react';

export type MediaFrameStyle =
  | 'none'
  | 'theme'
  | 'polaroid'
  | 'filmstrip'
  | 'glass-glow'
  | 'scrapbook-tape'
  | 'minimal';

export type MediaFilterPreset =
  | 'none'
  | 'warm'
  | 'vintage'
  | 'bw'
  | 'cool'
  | 'dreamy'
  | 'vivid';

export type MediaGalleryLayout =
  | 'single-square'
  | 'single-wide'
  | 'single-portrait'
  | 'duo-side-by-side'
  | 'duo-stacked'
  | 'duo-feature-split'
  | 'trio-hero-top'
  | 'trio-hero-left'
  | 'trio-strip'
  | 'quad-grid'
  | 'quad-hero-top'
  | 'quad-mosaic'
  | 'penta-2-3'
  | 'penta-hero-grid'
  | 'penta-filmstrip';

export interface MediaGalleryItem {
  id: string;
  media_type: 'image' | 'video';
  url: string;
  original_url?: string;
  poster_url?: string;
  caption?: string;
  filter?: MediaFilterPreset | 'inherit';
  aspect_ratio?: number;
}

export const MEDIA_FRAME_OPTIONS: Array<{ value: MediaFrameStyle; label: string }> = [
  { value: 'theme', label: '🎨 Theme-Styled Frame (Default)' },
  { value: 'polaroid', label: '📸 Polaroid Snapshot Matte' },
  { value: 'filmstrip', label: '🎞️ 35mm Cinema Filmstrip' },
  { value: 'glass-glow', label: '💎 Frosted Glass & Halo' },
  { value: 'scrapbook-tape', label: '📌 Scrapbook Masking Tape' },
  { value: 'minimal', label: '▫️ Clean Hairline Border' },
  { value: 'none', label: '✨ No Frame (Flush Edges)' }
];

export const MEDIA_FILTER_OPTIONS: Array<{ value: MediaFilterPreset; label: string }> = [
  { value: 'none', label: 'Natural (No Filter)' },
  { value: 'warm', label: 'Golden Warmth' },
  { value: 'vintage', label: 'Vintage Retro' },
  { value: 'bw', label: 'Noir Monochrome' },
  { value: 'cool', label: 'Cool Crisp' },
  { value: 'dreamy', label: 'Dreamy Soft Glow' },
  { value: 'vivid', label: 'Vivid Pop' }
];

export function resolveItemFilter(
  itemFilter?: MediaFilterPreset | 'inherit',
  galleryFilter?: MediaFilterPreset
): MediaFilterPreset {
  if (itemFilter && itemFilter !== 'inherit') {
    return itemFilter;
  }
  return galleryFilter || 'none';
}

export function getFilterCss(preset?: MediaFilterPreset | 'inherit'): string {
  switch (preset) {
    case 'warm':
      return 'sepia(0.35) saturate(1.4) brightness(1.06) contrast(1.04)';
    case 'vintage':
      return 'sepia(0.65) contrast(1.15) brightness(0.9) saturate(0.75)';
    case 'bw':
      return 'grayscale(1) contrast(1.2)';
    case 'cool':
      return 'saturate(0.76) contrast(1.14) brightness(1.06) hue-rotate(-14deg)';
    case 'dreamy':
      return 'brightness(1.12) contrast(0.86) saturate(1.28) sepia(0.08)';
    case 'vivid':
      return 'saturate(1.75) contrast(1.16) brightness(1.03)';
    default:
      return 'none';
  }
}

const LAYOUTS_BY_COUNT: Record<number, Array<{ value: MediaGalleryLayout; label: string }>> = {
  1: [
    { value: 'single-square', label: '1:1 Square Spotlight' },
    { value: 'single-wide', label: '16:9 Cinema Frame' },
    { value: 'single-portrait', label: 'Natural Portrait / Original' }
  ],
  2: [
    { value: 'duo-side-by-side', label: 'Side-by-Side Split' },
    { value: 'duo-feature-split', label: '2:1 Featured Left Split' },
    { value: 'duo-stacked', label: 'Stacked Vertical Pair' }
  ],
  3: [
    { value: 'trio-hero-top', label: 'Hero Top + 2 Below' },
    { value: 'trio-hero-left', label: 'Hero Left + 2 Stacked' },
    { value: 'trio-strip', label: '3-Column Horizontal Strip' }
  ],
  4: [
    { value: 'quad-grid', label: '2×2 Classic Square Grid' },
    { value: 'quad-hero-top', label: 'Wide Hero + 3 Thumbnails' },
    { value: 'quad-mosaic', label: 'Editorial Mosaic Grid' }
  ],
  5: [
    { value: 'penta-2-3', label: '2 Top + 3 Bottom Collage' },
    { value: 'penta-hero-grid', label: 'Wide Hero + 4 Squares' },
    { value: 'penta-filmstrip', label: 'Large Showcase + 4 Filmstrip' }
  ]
};

export function getLayoutOptionsForCount(count: number): Array<{ value: MediaGalleryLayout; label: string }> {
  const clamped = Math.max(1, Math.min(5, count || 1));
  return LAYOUTS_BY_COUNT[clamped] || LAYOUTS_BY_COUNT[1];
}

export function getDefaultLayoutForCount(count: number): MediaGalleryLayout {
  return getLayoutOptionsForCount(count)[0].value;
}

interface MediaGalleryWidgetProps {
  title?: string;
  icon?: string;
  items: MediaGalleryItem[];
  layout?: MediaGalleryLayout;
  frameStyle?: MediaFrameStyle;
  filterPreset?: MediaFilterPreset;
  isPreview?: boolean;
}

export const MediaGalleryWidget: React.FC<MediaGalleryWidgetProps> = ({
  title = 'Media Gallery',
  icon,
  items,
  layout,
  frameStyle = 'theme',
  filterPreset = 'none',
  isPreview = false
}) => {
  const safeItems = Array.isArray(items) ? items.slice(0, 5) : [];
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIdx(curr => (curr === null ? null : (curr + 1) % safeItems.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx(curr => (curr === null ? null : (curr - 1 + safeItems.length) % safeItems.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, safeItems.length]);

  const validOptions = getLayoutOptionsForCount(safeItems.length);
  const effectiveLayout =
    layout && validOptions.some(o => o.value === layout)
      ? layout
      : getDefaultLayoutForCount(safeItems.length);

  if (safeItems.length === 0) {
    if (!isPreview) return null;
    return (
      <div className="nook-panel">
        <div className="nook-panel-header">
          {icon ? <span style={{ fontSize: '1.1rem', marginRight: '0.2rem' }}>{icon}</span> : <ImageIcon size={20} />}
          <span>{title}</span>
        </div>
        <div style={{ padding: '1.4rem', textAlign: 'center', opacity: 0.65, fontSize: '0.85rem' }}>
          Upload 1–5 photos or videos above to preview your gallery layout and frame style.
        </div>
      </div>
    );
  }

  const activeLightboxItem = lightboxIdx !== null ? safeItems[lightboxIdx] : null;
  const activeLightboxFilter = activeLightboxItem ? resolveItemFilter(activeLightboxItem.filter, filterPreset) : 'none';
  const activeLightboxFilterCss = getFilterCss(activeLightboxFilter);

  return (
    <div className="nook-panel">
      {title && (
        <div className="nook-panel-header">
          {icon ? <span style={{ fontSize: '1.1rem', marginRight: '0.2rem' }}>{icon}</span> : <ImageIcon size={20} />}
          <span>{title}</span>
        </div>
      )}

      <div className={`media-gallery-grid layout-${effectiveLayout}`}>
        {safeItems.map((item, idx) => {
          const effectiveFilter = resolveItemFilter(item.filter, filterPreset);
          const filterCss = getFilterCss(effectiveFilter);
          const isVideo = item.media_type === 'video';

          return (
            <div key={item.id || idx} className={`media-gallery-tile media-frame-${frameStyle}`}>
              <div className="media-tile-media-wrap">
                {isVideo ? (
                  <>
                    <video
                      src={`${item.url}#t=0.001`}
                      poster={item.poster_url || undefined}
                      controls
                      playsInline
                      preload="metadata"
                      style={{ filter: filterCss }}
                    />
                    <span className="media-tile-badge" title="Video Clip">
                      <Film size={12} />
                    </span>
                    <button
                      type="button"
                      className="media-tile-expand"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxIdx(idx);
                      }}
                      title="Expand Video"
                      aria-label="Expand Video"
                    >
                      <Maximize2 size={13} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="media-tile-img-btn"
                    onClick={() => setLightboxIdx(idx)}
                    title={item.caption || 'View full media'}
                    aria-label={item.caption || `View gallery photo ${idx + 1}`}
                  >
                    <span className="media-tile-filter-layer" data-filter={effectiveFilter} style={{ filter: filterCss }}>
                      <img
                        src={item.url}
                        alt={item.caption || `Gallery item ${idx + 1}`}
                        loading="lazy"
                      />
                    </span>
                  </button>
                )}
              </div>
              {item.caption && (
                <div className="media-tile-caption" title={item.caption}>
                  {item.caption}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Fullscreen Lightbox Viewer */}
      {activeLightboxItem && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIdx(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.9)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close lightbox"
            style={{
              position: 'fixed',
              top: '1.25rem',
              right: '1.25rem',
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#ffffff',
              borderRadius: '999px',
              width: '40px',
              height: '40px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={20} />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '92vw',
              maxHeight: '82vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem'
            }}
          >
            {safeItems.length > 1 && (
              <button
                type="button"
                aria-label="Previous item"
                onClick={() => setLightboxIdx((lightboxIdx - 1 + safeItems.length) % safeItems.length)}
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  color: '#fff',
                  borderRadius: '999px',
                  width: '40px',
                  height: '40px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <ChevronLeft size={20} />
              </button>
            )}

            <div className={`media-frame-${frameStyle}`} style={{ maxWidth: '82vw', maxHeight: '78vh', overflow: 'hidden' }}>
              {activeLightboxItem.media_type === 'video' ? (
                <video
                  src={activeLightboxItem.url}
                  poster={activeLightboxItem.poster_url || undefined}
                  controls
                  autoPlay
                  playsInline
                  style={{
                    maxWidth: '78vw',
                    maxHeight: '72vh',
                    display: 'block',
                    borderRadius: '6px',
                    filter: activeLightboxFilterCss
                  }}
                />
              ) : (
                <div
                  className="media-tile-filter-layer media-lightbox-filter-wrap"
                  data-filter={activeLightboxFilter}
                  style={{ filter: activeLightboxFilterCss }}
                >
                  <img
                    src={activeLightboxItem.url}
                    alt={activeLightboxItem.caption || 'Full resolution media'}
                    style={{
                      maxWidth: '78vw',
                      maxHeight: '72vh',
                      objectFit: 'contain',
                      display: 'block'
                    }}
                  />
                </div>
              )}
            </div>

            {safeItems.length > 1 && (
              <button
                type="button"
                aria-label="Next item"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % safeItems.length)}
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  color: '#fff',
                  borderRadius: '999px',
                  width: '40px',
                  height: '40px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <ChevronRight size={20} />
              </button>
            )}
          </div>

          <div style={{ marginTop: '0.85rem', textAlign: 'center', color: '#f8fafc', fontSize: '0.9rem' }}>
            {activeLightboxItem.caption && (
              <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{activeLightboxItem.caption}</div>
            )}
            <div style={{ fontSize: '0.76rem', opacity: 0.68 }}>
              {lightboxIdx + 1} / {safeItems.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
