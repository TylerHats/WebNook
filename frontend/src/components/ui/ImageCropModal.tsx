import React, { useState, useEffect, useRef } from 'react';
import { Crop, ZoomIn, ZoomOut, Check, X, Maximize2 } from 'lucide-react';

interface ImageCropModalProps {
  isOpen: boolean;
  imageFile: File | string | null;
  title?: string;
  aspectRatio?: number; // 1 for square (avatar/gallery recommended), 3 for banner (3:1), 1 for sticker
  allowAspectChoice?: boolean;
  allowSkipCrop?: boolean;
  onCropComplete: (croppedFile: File, meta?: { aspectRatio: number; skippedCrop?: boolean }) => void;
  onClose: () => void;
}

const ASPECT_OPTIONS: Array<{ key: string; label: string; value: number | 'original' }> = [
  { key: 'square', label: '1:1 Square (Recommended)', value: 1 },
  { key: 'landscape', label: '4:3 Landscape', value: 4 / 3 },
  { key: 'wide', label: '16:9 Wide', value: 16 / 9 },
  { key: 'portrait', label: '4:5 Portrait', value: 0.8 },
  { key: 'original', label: 'Original Ratio', value: 'original' }
];

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  imageFile,
  title = 'Crop Image',
  aspectRatio = 1,
  allowAspectChoice = false,
  allowSkipCrop = false,
  onCropComplete,
  onClose
}) => {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedRatio, setSelectedRatio] = useState<number | 'original'>(aspectRatio || 1);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const effectiveRatio =
    selectedRatio === 'original'
      ? Math.max(0.2, naturalSize.w / Math.max(1, naturalSize.h))
      : selectedRatio || aspectRatio || 1;

  useEffect(() => {
    setSelectedRatio(aspectRatio || 1);
  }, [aspectRatio, isOpen]);

  useEffect(() => {
    if (imageFile) {
      const url = typeof imageFile === 'string' ? imageFile : URL.createObjectURL(imageFile);
      setImgSrc(url);
      setZoom(1);
      setPan({ x: 0, y: 0 });

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      img.onload = () => {
        imgRef.current = img;
        setNaturalSize({ w: img.width || 1, h: img.height || 1 });
        drawCanvas(
          img,
          1,
          0,
          0,
          selectedRatio === 'original'
            ? Math.max(0.2, (img.width || 1) / Math.max(1, img.height || 1))
            : selectedRatio || aspectRatio || 1
        );
      };

      return () => {
        if (typeof imageFile !== 'string') {
          URL.revokeObjectURL(url);
        }
      };
    } else {
      setImgSrc(null);
      imgRef.current = null;
      return () => {};
    }
  }, [imageFile]);

  const drawCanvas = (
    img: HTMLImageElement,
    currentZoom: number,
    panX: number,
    panY: number,
    ratioVal: number
  ) => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    const baseScale = Math.min(canvasWidth / img.width, canvasHeight / img.height) * 0.8;
    const scale = baseScale * currentZoom;

    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = (canvasWidth - drawW) / 2 + panX;
    const drawY = (canvasHeight - drawH) / 2 + panY;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const safeRatio = ratioVal || 1;
    let cropW = canvasWidth * 0.75;
    let cropH = cropW / safeRatio;

    if (cropH > canvasHeight * 0.75) {
      cropH = canvasHeight * 0.75;
      cropW = cropH * safeRatio;
    }

    const cropX = (canvasWidth - cropW) / 2;
    const cropY = (canvasHeight - cropH) / 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.rect(0, 0, canvasWidth, canvasHeight);
    ctx.rect(cropX, cropY, cropW, cropH);
    ctx.fill('evenodd');

    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00f3ff';
    ctx.shadowBlur = 8;
    ctx.strokeRect(cropX, cropY, cropW, cropH);
    ctx.shadowBlur = 0;
  };

  useEffect(() => {
    if (imgRef.current) {
      drawCanvas(imgRef.current, zoom, pan.x, pan.y, effectiveRatio);
    }
  }, [zoom, pan, effectiveRatio, imgSrc]);

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {}
  };

  const handleCropSave = () => {
    const img = imgRef.current;
    if (!img || !imageFile) return;

    const canvasWidth = 400;
    const canvasHeight = 300;
    const ratioVal = effectiveRatio || 1;

    let cropW = canvasWidth * 0.75;
    let cropH = cropW / ratioVal;

    if (cropH > canvasHeight * 0.75) {
      cropH = canvasHeight * 0.75;
      cropW = cropH * ratioVal;
    }

    const cropX = (canvasWidth - cropW) / 2;
    const cropY = (canvasHeight - cropH) / 2;

    const baseScale = Math.min(canvasWidth / img.width, canvasHeight / img.height) * 0.8;
    const scale = baseScale * zoom;

    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = (canvasWidth - drawW) / 2 + pan.x;
    const drawY = (canvasHeight - drawH) / 2 + pan.y;

    const outputCanvas = document.createElement('canvas');
    const outW = ratioVal >= 2 ? 1200 : ratioVal >= 1 ? 800 : Math.round(800 * ratioVal);
    const outH = Math.max(100, Math.round(outW / ratioVal));
    outputCanvas.width = outW;
    outputCanvas.height = outH;

    const outCtx = outputCanvas.getContext('2d');
    if (!outCtx) return;

    const outRatio = outW / cropW;
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.drawImage(
      img,
      (drawX - cropX) * outRatio,
      (drawY - cropY) * outRatio,
      drawW * outRatio,
      drawH * outRatio
    );

    outputCanvas.toBlob((blob) => {
      if (!blob) return;
      const fileName = typeof imageFile === 'string' ? 'cropped-image.png' : imageFile.name || 'cropped-image.png';
      const croppedFile = new File([blob], fileName, {
        type: 'image/png'
      });
      onCropComplete(croppedFile, { aspectRatio: ratioVal, skippedCrop: false });
      onClose();
    }, 'image/png');
  };

  const handleUseOriginal = () => {
    const img = imgRef.current;
    if (!imageFile) return;
    const naturalRatio = img ? Math.max(0.2, img.width / Math.max(1, img.height)) : 1;

    if (typeof imageFile !== 'string') {
      onCropComplete(imageFile, { aspectRatio: naturalRatio, skippedCrop: true });
      onClose();
      return;
    }

    if (!img) return;
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const outW = Math.max(1, Math.round(img.width * scale));
    const outH = Math.max(1, Math.round(img.height * scale));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;
    outCtx.drawImage(img, 0, 0, outW, outH);
    outCanvas.toBlob((blob) => {
      if (!blob) return;
      const fullFile = new File([blob], 'full-original.png', { type: 'image/png' });
      onCropComplete(fullFile, { aspectRatio: naturalRatio, skippedCrop: true });
      onClose();
    }, 'image/png');
  };

  if (!isOpen || !imageFile) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.85)',
      backdropFilter: 'blur(8px)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem'
    }}>
      <div style={{
        background: '#1e293b',
        border: '1px solid var(--border-color, #334155)',
        borderRadius: '16px',
        padding: '1.5rem',
        maxWidth: '480px',
        width: '100%',
        boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
        color: '#f8fafc'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Crop size={20} color="var(--accent-color, #38bdf8)" />
            <span>{title}</span>
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}>
            <X size={20} />
          </button>
        </div>

        <p style={{ fontSize: '0.8rem', opacity: 0.72, marginBottom: '0.7rem', marginTop: 0 }}>
          {allowSkipCrop
            ? 'Square crop (1:1) is recommended for clean grids, or pick any aspect / skip cropping.'
            : 'Touch/drag the image to adjust position and use the slider to zoom in or out before saving.'}
        </p>

        {allowAspectChoice && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.75rem' }}>
            {ASPECT_OPTIONS.map(opt => {
              const isSelected =
                opt.value === 'original'
                  ? selectedRatio === 'original'
                  : typeof selectedRatio === 'number' && Math.abs(selectedRatio - opt.value) < 0.02;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setSelectedRatio(opt.value);
                    setPan({ x: 0, y: 0 });
                    setZoom(1);
                  }}
                  style={{
                    padding: '0.28rem 0.55rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    borderRadius: '999px',
                    border: isSelected ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.2)',
                    background: isSelected ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.06)',
                    color: isSelected ? '#e0f2fe' : '#cbd5e1',
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Interactive Canvas Viewport with Pointer Support (Mouse + Touch) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            width: '100%',
            aspectRatio: '4 / 3',
            maxHeight: '300px',
            borderRadius: '10px',
            overflow: 'hidden',
            cursor: isDragging ? 'grabbing' : 'grab',
            marginBottom: '1rem',
            border: '1px solid rgba(255,255,255,0.1)',
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none'
          }}
        >
          <canvas
            ref={canvasRef}
            width={400}
            height={300}
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* Zoom Slider Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.15rem' }}>
          <ZoomOut size={16} opacity={0.6} />
          <input
            type="range"
            min="0.5"
            max="3"
            step="0.05"
            value={zoom}
            onChange={e => setZoom(parseFloat(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent-color, #38bdf8)' }}
          />
          <ZoomIn size={16} opacity={0.6} />
          <span style={{ fontSize: '0.8rem', minWidth: '40px', textAlign: 'right', fontWeight: 600 }}>{Math.round(zoom * 100)}%</span>
        </div>

        {/* Modal Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ padding: '0.48rem 0.9rem', fontSize: '0.82rem' }}>
            Cancel
          </button>
          {allowSkipCrop && (
            <button
              type="button"
              onClick={handleUseOriginal}
              className="btn-secondary"
              style={{ padding: '0.48rem 0.9rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Maximize2 size={14} />
              <span>Use Full Original (No Crop)</span>
            </button>
          )}
          <button type="button" onClick={handleCropSave} className="btn-primary" style={{ padding: '0.48rem 1.15rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Check size={16} />
            <span>Apply Crop & Save</span>
          </button>
        </div>
      </div>
    </div>
  );
};
