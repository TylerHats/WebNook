import React, { useEffect, useRef } from 'react';
import { AmbientSceneType } from '../../themes/types';

interface ThemeAmbientCanvasProps {
  scene: AmbientSceneType;
  reducedMotion: boolean;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
  color: string;
  secondary?: string;
  rot: number;
  vRot: number;
  kind?: string;
}

interface PulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

/**
 * Computes normalized [0..1] illumination for a point relative to light rays
 * fanning cleanly from the top-left conservatory window (0, 0).
 */
function computeTopLeftBeamIntensity(
  px: number,
  py: number,
  w: number,
  h: number,
  t: number
): number {
  if (px <= 0 || py <= 0) return 0.9;
  const maxDist = Math.hypot(w, h) * 0.95;
  const dist = Math.hypot(px, py);
  if (dist > maxDist) return 0;

  const angle = Math.atan2(py, px);
  const rays = [
    { center: 0.42 + Math.sin(t * 0.25) * 0.018, halfWidth: 0.14 },
    { center: 0.68 + Math.cos(t * 0.21) * 0.02, halfWidth: 0.17 },
    { center: 0.98 + Math.sin(t * 0.18 + 1.2) * 0.015, halfWidth: 0.13 }
  ];

  let best = 0;
  for (const ray of rays) {
    const diff = Math.abs(angle - ray.center);
    if (diff < ray.halfWidth) {
      const angularFalloff = Math.cos((diff / ray.halfWidth) * (Math.PI / 2));
      const distanceFalloff = Math.max(0.15, 1 - (dist / maxDist) * 0.85);
      best = Math.max(best, angularFalloff * distanceFalloff);
    }
  }
  return Math.min(1, best);
}

export const ThemeAmbientCanvas: React.FC<ThemeAmbientCanvasProps> = ({ scene, reducedMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (reducedMotion || scene === 'win9x-desktop') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const makeParticles = (): AmbientParticle[] => {
      const rand = (min: number, max: number) => min + Math.random() * (max - min);
      const count =
        scene === 'greenhouse-sunbeams'
          ? 74
          : scene === 'deep-space-warp'
            ? 85
            : scene === 'cyberpunk-rain'
              ? 68
              : scene === 'winter-aurora' || scene === 'christmas-fairy-lights'
                ? 54
                : scene === 'velvet-celestial'
                  ? 34
                  : scene === 'crt-matrix-terminal'
                    ? 28
                    : 38;

      const list: AmbientParticle[] = [];
      for (let i = 0; i < count; i++) {
        let color = '#ffffff';
        let secondary: string | undefined;
        let r = rand(1.5, 4);
        let vx = rand(-0.2, 0.2);
        let vy = rand(0.2, 0.6);

        switch (scene) {
          case 'greenhouse-sunbeams':
            color = i % 9 === 0 ? '#6ee7b7' : '#fef9c3';
            r = i % 9 === 0 ? rand(2.2, 3.6) : rand(1.1, 2.7);
            vx = rand(0.08, 0.34);
            vy = rand(-0.16, 0.22);
            break;
          case 'christmas-fairy-lights':
          case 'winter-aurora':
            color = i % 3 === 0 ? '#bae6fd' : '#ffffff';
            r = rand(1.8, 4.6);
            vx = rand(-0.25, 0.28);
            vy = rand(0.35, 1.05);
            break;
          case 'spring-blossom':
            color = i % 4 === 0 ? '#fbcfe8' : i % 3 === 0 ? '#f472b6' : '#f9a8d4';
            r = rand(4, 7.5);
            vx = rand(0.35, 0.9);
            vy = rand(0.45, 1.1);
            break;
          case 'autumn-breeze':
            color = ['#ea580c', '#dc2626', '#f59e0b', '#d97706'][i % 4];
            r = rand(5, 9);
            vx = rand(0.45, 1.15);
            vy = rand(0.55, 1.25);
            break;
          case 'cyberpunk-rain':
            color = i % 5 === 0 ? '#ff007f' : '#00f3ff';
            r = rand(14, 34);
            vx = -1.6;
            vy = rand(6.5, 10.5);
            break;
          case 'deep-space-warp':
            color = ['#ffffff', '#c7d2fe', '#38bdf8'][i % 3];
            r = rand(0.9, 2.4);
            vx = rand(-0.08, 0.08);
            vy = rand(-0.05, 0.14);
            break;
          case 'synthwave-horizon':
            color = i % 2 === 0 ? '#ff2a85' : '#00f5d4';
            r = rand(1, 2.4);
            vx = 0;
            vy = 0;
            break;
          case 'abyss-bioluminescence':
            color = ['#00f5d4', '#38bdf8', '#a855f7'][i % 3];
            r = rand(1.6, 4.2);
            vx = rand(-0.22, 0.22);
            vy = rand(-0.48, -0.14);
            break;
          case 'frutiger-aero-aquarium':
          case 'liquid-glass-caustics':
            color = scene === 'frutiger-aero-aquarium' ? '#7dd3fc' : i % 2 === 0 ? '#38bdf8' : '#c084fc';
            r = rand(5, 17);
            vx = rand(-0.2, 0.2);
            vy = rand(-0.75, -0.28);
            break;
          case 'summer-tide':
            color = i % 3 === 0 ? '#fde047' : '#38bdf8';
            r = rand(14, 38);
            vx = rand(0.25, 0.55);
            vy = rand(-0.15, 0.15);
            break;
          case 'crt-matrix-terminal':
            color = '#33ff66';
            r = rand(11, 14);
            vx = 0;
            vy = rand(0.75, 1.55);
            break;
          case 'valentines-bokeh':
            color = ['#fb7185', '#fda4af', '#f43f5e'][i % 3];
            r = rand(5, 11);
            vx = rand(-0.18, 0.18);
            vy = rand(-0.65, -0.25);
            break;
          case 'lunar-lanterns':
          case 'fireworks-sky':
          case 'hanukkah-menorah':
            color =
              scene === 'hanukkah-menorah'
                ? i % 2 === 0
                  ? '#facc15'
                  : '#38bdf8'
                : scene === 'lunar-lanterns'
                  ? i % 3 === 0
                    ? '#dc2626'
                    : '#fbbf24'
                  : ['#facc15', '#ec4899', '#38bdf8', '#a78bfa'][i % 4];
            r = rand(1.5, 4);
            vx = rand(-0.18, 0.18);
            vy = rand(-0.55, -0.18);
            break;
          case 'coffee-roastery':
            color = 'rgba(251, 191, 36, 0.35)';
            r = rand(14, 30);
            vx = rand(-0.12, 0.12);
            vy = rand(-0.55, -0.22);
            break;
          case 'bakery-patisserie':
          case 'cat-cafe-cozy':
            color = scene === 'bakery-patisserie' ? (i % 2 === 0 ? '#fb7185' : '#fde68a') : (i % 2 === 0 ? '#f472b6' : '#fb923c');
            r = rand(2.5, 6);
            vx = rand(-0.2, 0.2);
            vy = rand(-0.42, -0.12);
            break;
          case 'material-shapes':
            color = ['#d0bcff', '#ffb4ab', '#a8c7fa', '#c2e7ff'][i % 4];
            r = rand(10, 22);
            vx = rand(-0.18, 0.18);
            vy = rand(-0.18, 0.18);
            break;
          case 'glassmorphism-prisms':
            color = i % 2 === 0 ? '#818cf8' : '#38bdf8';
            r = rand(12, 26);
            vx = rand(-0.15, 0.15);
            vy = rand(-0.15, 0.15);
            break;
          case 'velvet-celestial':
            color = i % 3 === 0 ? '#fde68a' : '#c084fc';
            r = rand(1.6, 3.2);
            vx = rand(-0.14, 0.14);
            vy = rand(-0.14, 0.14);
            break;
          case 'obsidian-deco':
            color = i % 3 === 0 ? '#fef3c7' : '#d4af37';
            r = rand(1.5, 3.6);
            vx = rand(-0.1, 0.1);
            vy = rand(-0.32, -0.08);
            break;
          case 'nordic-editorial':
            color = '#c2410c';
            secondary = '#d6cbb8';
            r = rand(1.4, 3);
            vx = rand(0.06, 0.22);
            vy = rand(-0.08, 0.12);
            break;
          case 'halloween-moonlit':
            color = i % 2 === 0 ? '#f97316' : '#a855f7';
            r = rand(2.2, 4.5);
            vx = rand(-0.25, 0.25);
            vy = rand(-0.22, 0.14);
            break;
          case 'pixel-arcade-invaders':
            color = ['#00ffcc', '#ff007f', '#facc15'][i % 3];
            r = 4;
            vx = 0;
            vy = rand(-0.25, -0.05);
            break;
          default:
            color = '#e0f2fe';
            r = rand(1.5, 3.8);
            vx = rand(-0.15, 0.15);
            vy = rand(-0.25, 0.2);
            break;
        }

        list.push({
          x: rand(0, width),
          y: rand(0, height),
          vx,
          vy,
          r,
          phase: rand(0, Math.PI * 2),
          speed: rand(0.5, 1.5),
          alpha: rand(0.25, 0.72),
          color,
          secondary,
          rot: rand(0, Math.PI * 2),
          vRot: rand(-0.025, 0.025),
          kind: i % 3 === 0 ? 'a' : i % 3 === 1 ? 'b' : 'c'
        });
      }
      return list;
    };

    const particles = makeParticles();
    const pulses: PulseRing[] = [];
    let gridOffset = 0;
    let rafId = 0;
    let frameTime = 0;

    const hexChars = '0123456789ABCDEF';
    let lastPulseAt = 0;

    const wrapParticle = (p: AmbientParticle) => {
      if (p.x < -40) p.x = width + 30;
      else if (p.x > width + 40) p.x = -30;
      if (p.y < -40) p.y = height + 30;
      else if (p.y > height + 40) p.y = -30;
    };

    const drawHeart = (x: number, y: number, size: number) => {
      ctx.beginPath();
      const topY = y - size * 0.35;
      ctx.moveTo(x, y + size * 0.4);
      ctx.bezierCurveTo(x - size * 0.7, y, x - size * 0.7, topY - size * 0.45, x, topY);
      ctx.bezierCurveTo(x + size * 0.7, topY - size * 0.45, x + size * 0.7, y, x, y + size * 0.4);
      ctx.fill();
    };

    const drawStar4 = (x: number, y: number, size: number, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i;
        ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * size * 0.3, Math.sin(a + Math.PI / 4) * size * 0.3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawLoop = (now: number) => {
      rafId = requestAnimationFrame(drawLoop);
      if (document.hidden) return;

      frameTime = now * 0.001;
      ctx.clearRect(0, 0, width, height);

      /* -------- SCENE SPECIAL BACKDROP LAYERS -------- */
      if (scene === 'greenhouse-sunbeams') {
        const maxLen = Math.hypot(width, height) * 0.96;
        const shafts = [
          { a1: 0.28 + Math.sin(frameTime * 0.25) * 0.015, a2: 0.56 + Math.sin(frameTime * 0.25) * 0.015, op: 0.095 },
          { a1: 0.52 + Math.cos(frameTime * 0.21) * 0.018, a2: 0.84 + Math.cos(frameTime * 0.21) * 0.018, op: 0.11 },
          { a1: 0.85 + Math.sin(frameTime * 0.18 + 1.2) * 0.015, a2: 1.12 + Math.sin(frameTime * 0.18 + 1.2) * 0.015, op: 0.075 }
        ];
        for (const s of shafts) {
          const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, maxLen);
          grad.addColorStop(0, `rgba(254, 249, 195, ${s.op * 1.35})`);
          grad.addColorStop(0.45, `rgba(253, 230, 138, ${s.op * 0.72})`);
          grad.addColorStop(1, 'rgba(110, 231, 183, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(s.a1) * maxLen, Math.sin(s.a1) * maxLen);
          ctx.lineTo(Math.cos(s.a2) * maxLen, Math.sin(s.a2) * maxLen);
          ctx.closePath();
          ctx.fill();
        }
      } else if (scene === 'synthwave-horizon') {
        const horizonY = height * 0.6;
        gridOffset = (gridOffset + 0.65) % 44;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 42, 133, 0.22)';
        ctx.lineWidth = 1;
        const centerX = width * 0.5;
        for (let i = -14; i <= 14; i++) {
          ctx.beginPath();
          ctx.moveTo(centerX + i * 24, horizonY);
          ctx.lineTo(centerX + i * 165, height);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(0, 245, 212, 0.2)';
        for (let d = 0; d < 12; d++) {
          const progress = Math.pow((d * 44 + gridOffset) / (12 * 44), 1.85);
          const yLine = horizonY + progress * (height - horizonY);
          ctx.beginPath();
          ctx.moveTo(0, yLine);
          ctx.lineTo(width, yLine);
          ctx.stroke();
        }
        ctx.restore();
      } else if (scene === 'winter-aurora' || scene === 'win11-mica-waves') {
        const isWin11 = scene === 'win11-mica-waves';
        const bands = isWin11
          ? ['rgba(56, 189, 248, 0.08)', 'rgba(99, 102, 241, 0.07)']
          : ['rgba(52, 211, 153, 0.14)', 'rgba(56, 189, 248, 0.14)', 'rgba(167, 139, 250, 0.09)'];
        bands.forEach((col, bIdx) => {
          ctx.save();
          ctx.beginPath();
          const baseY = isWin11 ? height * (0.72 + bIdx * 0.08) : 95 + bIdx * 36;
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= width; x += 48) {
            const yOff =
              Math.sin(x * 0.004 + frameTime * (0.45 + bIdx * 0.12) + bIdx) * (isWin11 ? 26 : 32) +
              Math.cos(x * 0.009 - frameTime * 0.35) * 14;
            ctx.lineTo(x, baseY + yOff);
          }
          ctx.lineTo(width, baseY + 140);
          ctx.lineTo(0, baseY + 140);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
          ctx.restore();
        });
      } else if (scene === 'summer-tide') {
        ctx.save();
        for (let layer = 0; layer < 2; layer++) {
          ctx.beginPath();
          const baseWaveY = height - 48 - layer * 16;
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 32) {
            const wy = baseWaveY + Math.sin(x * 0.009 + frameTime * (1.2 + layer * 0.35) + layer * 2) * 11;
            ctx.lineTo(x, wy);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fillStyle = layer === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(14, 165, 233, 0.1)';
          ctx.fill();
        }
        ctx.restore();
      } else if (scene === 'discord-pulse') {
        const barCount = 26;
        const gap = 8;
        const totalW = barCount * gap;
        const startX = (width - totalW) / 2;
        ctx.save();
        for (let b = 0; b < barCount; b++) {
          const barH = 10 + Math.abs(Math.sin(frameTime * 2.8 + b * 0.45)) * 28;
          ctx.fillStyle = b % 5 === 0 ? 'rgba(34, 197, 94, 0.28)' : 'rgba(88, 101, 242, 0.28)';
          ctx.fillRect(startX + b * gap, height - barH - 8, 4, barH);
        }
        ctx.restore();
      } else if (scene === 'velvet-celestial') {
        ctx.save();
        const ribbonColors = ['rgba(168, 85, 247, 0.1)', 'rgba(236, 72, 153, 0.065)'];
        ribbonColors.forEach((col, rIdx) => {
          ctx.beginPath();
          const midY = height * (0.28 + rIdx * 0.36);
          ctx.moveTo(0, midY);
          for (let x = 0; x <= width; x += 56) {
            const wy = midY + Math.sin(x * 0.003 + frameTime * (0.38 + rIdx * 0.12) + rIdx) * 34;
            ctx.lineTo(x, wy);
          }
          ctx.lineTo(width, midY + 110);
          ctx.lineTo(0, midY + 110);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
        });
        ctx.restore();
      } else if (scene === 'coffee-roastery') {
        ctx.save();
        const beamLen = Math.hypot(width, height) * 0.72;
        const beamGrad = ctx.createRadialGradient(40, 72, 8, 40, 72, beamLen);
        beamGrad.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
        beamGrad.addColorStop(0.55, 'rgba(217, 119, 6, 0.06)');
        beamGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(20, 64);
        ctx.lineTo(20 + Math.cos(0.45) * beamLen, 64 + Math.sin(0.45) * beamLen);
        ctx.lineTo(20 + Math.cos(0.76) * beamLen, 64 + Math.sin(0.76) * beamLen);
        ctx.closePath();
        ctx.fill();

        for (let s = 0; s < 3; s++) {
          const drift = (frameTime * 16 + s * 28) % 85;
          const sx = 54 + Math.sin(frameTime * 1.4 + s * 2) * 8 + s * 4;
          const sy = height - 74 - drift;
          const fade = Math.max(0, 1 - drift / 85) * 0.14;
          ctx.fillStyle = `rgba(253, 230, 138, ${fade})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 6 + drift * 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (scene === 'christmas-fairy-lights') {
        ctx.save();
        const hearthPulse = 0.08 + Math.sin(frameTime * 1.4) * 0.025;
        const hearthGrad = ctx.createRadialGradient(width * 0.5, height, 10, width * 0.5, height, width * 0.55);
        hearthGrad.addColorStop(0, `rgba(220, 38, 38, ${hearthPulse})`);
        hearthGrad.addColorStop(0.55, `rgba(245, 158, 11, ${hearthPulse * 0.55})`);
        hearthGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = hearthGrad;
        ctx.fillRect(0, height - 220, width, 220);

        for (let t = 0; t < 4; t++) {
          const gx = width - 150 + t * 28;
          const gy = height - 220 + ((t * 47) % 140);
          const alpha = Math.max(0.1, Math.sin(frameTime * 2.2 + t * 1.7) * 0.45);
          ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
          ctx.beginPath();
          ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (scene === 'cyberpunk-rain' || scene === 'fireworks-sky') {
        ctx.save();
        const isFireworks = scene === 'fireworks-sky';
        const beams = [
          { baseX: width * 0.2, angle: -0.35 + Math.sin(frameTime * 0.35) * 0.18, color: isFireworks ? 'rgba(250, 204, 21, 0.07)' : 'rgba(0, 243, 255, 0.075)' },
          { baseX: width * 0.8, angle: 0.32 + Math.cos(frameTime * 0.3) * 0.18, color: isFireworks ? 'rgba(167, 139, 250, 0.07)' : 'rgba(255, 0, 127, 0.07)' }
        ];
        beams.forEach((b) => {
          const topX = b.baseX + Math.sin(b.angle) * height * 0.9;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(b.baseX - 18, height);
          ctx.lineTo(b.baseX + 18, height);
          ctx.lineTo(topX + 115, 0);
          ctx.lineTo(topX - 115, 0);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
      } else if (scene === 'abyss-bioluminescence') {
        ctx.save();
        for (let r = 0; r < 3; r++) {
          const startX = width * (0.2 + r * 0.28) + Math.sin(frameTime * 0.35 + r) * 35;
          const grad = ctx.createLinearGradient(startX, 0, startX + 70, height * 0.72);
          grad.addColorStop(0, 'rgba(0, 245, 212, 0.08)');
          grad.addColorStop(1, 'rgba(0, 245, 212, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(startX - 30, 0);
          ctx.lineTo(startX + 40, 0);
          ctx.lineTo(startX + 140, height * 0.78);
          ctx.lineTo(startX - 10, height * 0.78);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        if (now - lastPulseAt > 3600) {
          lastPulseAt = now;
          pulses.push({
            x: width * (0.15 + Math.random() * 0.7),
            y: height * (0.2 + Math.random() * 0.6),
            r: 8,
            maxR: 130,
            alpha: 0.42,
            color: '#00f5d4'
          });
        }
      } else if (scene === 'glassmorphism-prisms' || scene === 'liquid-glass-caustics' || scene === 'material-shapes') {
        ctx.save();
        const col =
          scene === 'liquid-glass-caustics'
            ? 'rgba(56, 189, 248, 0.075)'
            : scene === 'material-shapes'
              ? 'rgba(208, 188, 255, 0.075)'
              : 'rgba(129, 140, 248, 0.075)';
        ctx.beginPath();
        const mid = height * 0.55;
        ctx.moveTo(0, mid);
        for (let x = 0; x <= width; x += 64) {
          ctx.lineTo(x, mid + Math.sin(x * 0.0035 + frameTime * 0.42) * 34);
        }
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.restore();
      } else if (scene === 'crt-matrix-terminal') {
        ctx.save();
        ctx.strokeStyle = 'rgba(51, 255, 102, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const oscY = height - 38;
        for (let x = 0; x <= width; x += 14) {
          const amp = Math.sin(x * 0.025 + frameTime * 3.4) * 9 + Math.cos(x * 0.06 - frameTime * 2.1) * 4;
          if (x === 0) ctx.moveTo(x, oscY + amp);
          else ctx.lineTo(x, oscY + amp);
        }
        ctx.stroke();
        ctx.restore();
      } else if (scene === 'valentines-bokeh' || scene === 'autumn-breeze' || scene === 'spring-blossom') {
        ctx.save();
        const glowColor =
          scene === 'valentines-bokeh'
            ? 'rgba(244, 63, 94, 0.1)'
            : scene === 'autumn-breeze'
              ? 'rgba(234, 88, 12, 0.1)'
              : 'rgba(244, 114, 182, 0.1)';
        const horizonGlow = ctx.createRadialGradient(width * 0.5, height, 10, width * 0.5, height, width * 0.52);
        horizonGlow.addColorStop(0, glowColor);
        horizonGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, height - 200, width, 200);
        ctx.restore();
      }

      /* -------- EXPANDING PULSE RINGS -------- */
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pl = pulses[i];
        pl.r += 1.4;
        pl.alpha *= 0.975;
        if (pl.r >= pl.maxR || pl.alpha < 0.02) {
          pulses.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = pl.color;
        ctx.globalAlpha = pl.alpha;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      /* -------- CONSTELLATION LINES FOR VELVET -------- */
      if (scene === 'velvet-celestial') {
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.16)';
        ctx.lineWidth = 0.8;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const d = Math.hypot(particles[i].x - particles[j].x, particles[i].y - particles[j].y);
            if (d < 130) {
              ctx.globalAlpha = (1 - d / 130) * 0.25;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      /* -------- PARTICLE FOREGROUND PASS -------- */
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Organic air-current motion
        if (scene === 'greenhouse-sunbeams') {
          p.x += p.vx + Math.sin(frameTime * 0.8 + p.phase) * 0.18;
          p.y += p.vy + Math.cos(frameTime * 0.65 + p.phase) * 0.22;
        } else if (scene === 'spring-blossom' || scene === 'autumn-breeze') {
          p.x += p.vx + Math.sin(frameTime * 1.4 + p.phase) * 0.55;
          p.y += p.vy;
          p.rot += p.vRot;
        } else {
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vRot;
        }
        wrapParticle(p);

        if (scene === 'greenhouse-sunbeams') {
          const beamLit = computeTopLeftBeamIntensity(p.x, p.y, width, height, frameTime);
          const isFirefly = p.color === '#6ee7b7';
          const shimmer = 0.72 + Math.sin(frameTime * 2.2 + p.phase) * 0.28;
          const alpha = isFirefly
            ? Math.min(0.88, 0.22 + Math.sin(frameTime * 2 + p.phase) * 0.35 + beamLit * 0.3)
            : (0.09 + beamLit * 0.72) * shimmer;
          const drawRadius = isFirefly ? p.r : p.r * (0.85 + beamLit * 0.85);

          ctx.save();
          ctx.globalAlpha = Math.max(0.05, alpha);
          if (beamLit > 0.22 || isFirefly) {
            ctx.shadowBlur = isFirefly ? 12 : 8 + beamLit * 10;
            ctx.shadowColor = isFirefly ? '#6ee7b7' : '#fef08a';
          }
          ctx.fillStyle = beamLit > 0.2 && !isFirefly ? '#fef9c3' : p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, drawRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (scene === 'cyberpunk-rain') {
          ctx.save();
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = 0.26;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 2.2, p.y + p.r);
          ctx.stroke();
          ctx.restore();
        } else if (scene === 'crt-matrix-terminal') {
          ctx.save();
          ctx.fillStyle = '#33ff66';
          ctx.globalAlpha = 0.22 + Math.sin(frameTime * 2 + p.phase) * 0.1;
          ctx.font = `${Math.round(p.r)}px monospace`;
          const charIdx = Math.floor((frameTime * 3 + i) % hexChars.length);
          ctx.fillText(hexChars[charIdx], p.x, p.y);
          ctx.restore();
        } else if (scene === 'frutiger-aero-aquarium' || scene === 'liquid-glass-caustics') {
          ctx.save();
          ctx.globalAlpha = p.alpha * 0.65;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = p.alpha * 0.7;
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.32, p.y - p.r * 0.32, Math.max(1.5, p.r * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (scene === 'spring-blossom') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (scene === 'autumn-breeze') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.62;
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.lineTo(p.r * 0.65, -p.r * 0.1);
          ctx.lineTo(p.r * 0.3, p.r * 0.85);
          ctx.lineTo(-p.r * 0.3, p.r * 0.85);
          ctx.lineTo(-p.r * 0.65, -p.r * 0.1);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (scene === 'valentines-bokeh') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.34 + Math.sin(frameTime + p.phase) * 0.14;
          drawHeart(p.x, p.y, p.r);
          ctx.restore();
        } else if (scene === 'glassmorphism-prisms' || scene === 'material-shapes') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = 0.24;
          ctx.lineWidth = 1.4;
          if (scene === 'glassmorphism-prisms') {
            ctx.beginPath();
            ctx.moveTo(0, -p.r);
            ctx.lineTo(p.r * 0.86, p.r * 0.5);
            ctx.lineTo(-p.r * 0.86, p.r * 0.5);
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.roundRect(-p.r * 0.65, -p.r * 0.65, p.r * 1.3, p.r * 1.3, p.r * 0.38);
            ctx.stroke();
          }
          ctx.restore();
        } else if (scene === 'magical-girl-prism' || scene === 'pastel-y2k' || scene === 'deep-space-warp' || scene === 'synthwave-horizon') {
          const twinkle = 0.35 + Math.abs(Math.sin(frameTime * 1.8 + p.phase)) * 0.65;
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = twinkle * 0.72;
          if (scene === 'magical-girl-prism' || (scene === 'pastel-y2k' && p.kind === 'a')) {
            drawStar4(p.x, p.y, p.r * 1.4, p.rot);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (scene === 'pixel-arcade-invaders') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.3 + Math.abs(Math.sin(frameTime * 2.4 + p.phase)) * 0.35;
          ctx.fillRect(Math.round(p.x / 6) * 6, Math.round(p.y / 6) * 6, 4, 4);
          ctx.restore();
        } else if (scene === 'christmas-fairy-lights' || scene === 'winter-aurora') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * 0.55;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (scene === 'coffee-roastery') {
          ctx.save();
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          grad.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * (0.6 + Math.sin(frameTime * 1.5 + p.phase) * 0.35);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    };

    rafId = requestAnimationFrame(drawLoop);
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [scene, reducedMotion]);

  if (reducedMotion || scene === 'win9x-desktop') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 1
      }}
    />
  );
};
