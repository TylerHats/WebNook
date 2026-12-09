import React, { useEffect, useRef } from 'react';
import { ThemeCursorConfig } from '../../themes/types';
import { drawWin9xArrow, getThemeCursorCss, getThemePointerCursorCss } from '../../themes/cursors';

interface ThemeCursorTrailProps {
  cursor: ThemeCursorConfig;
  reducedMotion: boolean;
}

interface TrailPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rotation: number;
}

export const ThemeCursorTrail: React.FC<ThemeCursorTrailProps> = ({ cursor, reducedMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const isFinePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;

    if (!isFinePointer || reducedMotion) {
      document.documentElement.style.removeProperty('--theme-cursor');
      document.documentElement.style.removeProperty('--theme-cursor-pointer');
      document.body.classList.remove('webnook-custom-cursor-active');
      return;
    }

    const normalCss = getThemeCursorCss(cursor.preset);
    const pointerCss = getThemePointerCursorCss(cursor.preset);
    if (cursor.preset !== 'default') {
      document.documentElement.style.setProperty('--theme-cursor', normalCss);
      document.documentElement.style.setProperty('--theme-cursor-pointer', pointerCss);
      document.body.classList.add('webnook-custom-cursor-active');
    }

    return () => {
      document.documentElement.style.removeProperty('--theme-cursor');
      document.documentElement.style.removeProperty('--theme-cursor-pointer');
      document.body.classList.remove('webnook-custom-cursor-active');
    };
  }, [cursor.preset, reducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const isFinePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer || reducedMotion || cursor.trail === 'none') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const points: TrailPoint[] = [];
    let rafId: number | null = null;
    let lastX = -100;
    let lastY = -100;
    let lastSpawnAt = 0;

    const densityCap =
      cursor.trailDensity === 'high' ? 38 : cursor.trailDensity === 'low' ? 16 : 26;

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncCanvasSize();

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(syncCanvasSize, 120);
    };

    const drawFourPointStar = (x: number, y: number, r: number, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI / 2) * i;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        ctx.lineTo(Math.cos(angle + Math.PI / 4) * (r * 0.36), Math.sin(angle + Math.PI / 4) * (r * 0.36));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      rafId = null;
      if (document.hidden) {
        points.length = 0;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        return;
      }

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (cursor.trail === 'neon-ribbon' && points.length > 1) {
        for (let i = 1; i < points.length; i++) {
          const p0 = points[i - 1];
          const p1 = points[i];
          const alpha = Math.max(0, p1.life / p1.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.strokeStyle = p1.color;
          ctx.lineWidth = Math.max(1, p1.size * alpha);
          ctx.lineCap = 'round';
          ctx.shadowBlur = 8;
          ctx.shadowColor = p1.color;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i];
        p.life -= 1;
        if (p.life <= 0) {
          points.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        const alpha = p.life / p.maxLife;

        if (cursor.trail === 'win9x-ghosts') {
          drawWin9xArrow(ctx, p.x, p.y, alpha * 0.78);
        } else if (cursor.trail === 'sparkle-dust') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          drawFourPointStar(p.x, p.y, p.size * (0.65 + alpha * 0.5), p.rotation + (1 - alpha) * 1.4);
          ctx.restore();
        } else if (cursor.trail === 'pixel-blocks') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.85;
          const sz = Math.max(3, Math.round(p.size));
          ctx.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, sz, sz);
          ctx.restore();
        } else if (cursor.trail === 'water-ripples') {
          ctx.save();
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha * 0.7;
          ctx.lineWidth = 1.4;
          const rad = (1 - alpha) * p.size * 2.8 + 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (cursor.trail === 'neon-ribbon') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.45 * alpha, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (cursor.trail === 'ember-sparks') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.shadowBlur = 6;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1, p.size * alpha), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (cursor.trail === 'ink-dots') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.65;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1, p.size * (0.4 + alpha * 0.6)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (cursor.trail === 'botanical-motes') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.78;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.8, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (cursor.trail === 'soft-halo') {
          ctx.save();
          ctx.globalAlpha = alpha * 0.45;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.4);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (points.length > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (document.hidden) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.hypot(dx, dy);

      if (cursor.trail === 'win9x-ghosts') {
        if (now - lastSpawnAt < 26 || dist < 9) return;
        lastSpawnAt = now;
        lastX = e.clientX;
        lastY = e.clientY;
        points.push({
          x: e.clientX,
          y: e.clientY,
          vx: 0,
          vy: 0,
          life: 16,
          maxLife: 16,
          size: 16,
          color: cursor.trailColor,
          rotation: 0
        });
        if (points.length > 14) points.shift();
      } else {
        if (now - lastSpawnAt < 18 && dist < 8) return;
        lastSpawnAt = now;
        lastX = e.clientX;
        lastY = e.clientY;

        const useSecondary = cursor.trailSecondaryColor && Math.random() > 0.55;
        const chosenColor = useSecondary ? cursor.trailSecondaryColor! : cursor.trailColor;
        const isUpward = cursor.trail === 'ember-sparks' || cursor.trail === 'botanical-motes';
        const isStaticRing = cursor.trail === 'water-ripples' || cursor.trail === 'neon-ribbon';

        points.push({
          x: e.clientX + (isStaticRing ? 0 : (Math.random() - 0.5) * 6),
          y: e.clientY + (isStaticRing ? 0 : (Math.random() - 0.5) * 6),
          vx: isStaticRing ? 0 : (Math.random() - 0.5) * 0.65,
          vy: isStaticRing ? 0 : isUpward ? -0.35 - Math.random() * 0.65 : 0.25 + Math.random() * 0.45,
          life: cursor.trail === 'neon-ribbon' ? 20 : 28,
          maxLife: cursor.trail === 'neon-ribbon' ? 20 : 28,
          size:
            cursor.trail === 'water-ripples'
              ? 6.5
              : cursor.trail === 'soft-halo'
                ? 8
                : cursor.trail === 'pixel-blocks'
                  ? 5.5
                  : 3.2 + Math.random() * 2.5,
          color: chosenColor,
          rotation: Math.random() * Math.PI * 2
        });
        if (points.length > densityCap) points.shift();
      }

      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      if (resizeTimer) clearTimeout(resizeTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [cursor, reducedMotion]);

  if (reducedMotion || cursor.trail === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 998
      }}
    />
  );
};
