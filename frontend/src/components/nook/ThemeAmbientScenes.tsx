import React from 'react';
import { AmbientSceneType } from '../../themes/types';

interface ThemeAmbientScenesProps {
  scene: AmbientSceneType;
  reducedMotion: boolean;
}

const FAIRY_COLORS = ['#fde68a', '#fca5a5', '#86efac', '#93c5fd', '#fcd34d'];

/** Sample quadratic curve point for exact strand-bulb placement */
function quadPoint(p0: number, p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

/** Generate perimeter fairy light bulbs mathematically seated on top/left/right wire curves */
const TOP_BULBS = [0, 1, 2, 3, 4].flatMap(swag => {
  const x0 = swag * 20;
  const x1 = swag * 20 + 10;
  const x2 = (swag + 1) * 20;
  return [0.22, 0.5, 0.78].map((t, idx) => ({
    leftPct: quadPoint(x0, x1, x2, t),
    topPx: quadPoint(2, 26, 2, t),
    color: FAIRY_COLORS[(swag * 3 + idx) % FAIRY_COLORS.length],
    delay: -((swag * 3 + idx) * 0.28)
  }));
});

const LEFT_BULBS = [0, 1, 2].flatMap(swag => {
  const y0 = swag * 30;
  const y1 = swag * 30 + 15;
  const y2 = (swag + 1) * 30;
  return [0.24, 0.5, 0.76].map((t, idx) => ({
    topPct: quadPoint(y0, y1, y2, t),
    leftPx: quadPoint(4, 24, 4, t),
    color: FAIRY_COLORS[(swag * 3 + idx + 1) % FAIRY_COLORS.length],
    delay: -((swag * 3 + idx) * 0.35 + 0.4)
  }));
});

const RIGHT_BULBS = [0, 1, 2].flatMap(swag => {
  const y0 = swag * 28;
  const y1 = swag * 28 + 14;
  const y2 = (swag + 1) * 28;
  return [0.24, 0.5, 0.76].map((t, idx) => ({
    topPct: quadPoint(y0, y1, y2, t),
    rightPx: quadPoint(4, 24, 4, t),
    color: FAIRY_COLORS[(swag * 3 + idx + 2) % FAIRY_COLORS.length],
    delay: -((swag * 3 + idx) * 0.32 + 0.7)
  }));
});

export const ThemeAmbientScenes: React.FC<ThemeAmbientScenesProps> = ({ scene, reducedMotion }) => {
  if (reducedMotion) return null;

  if (scene === 'win9x-desktop') {
    const win9xIcons = [
      { icon: '💻', top: '15%', left: '4%', opacity: 0.16, size: '2rem', anim: 'win9xIconFloat 8s ease-in-out infinite' },
      { icon: '🗑️', top: '45%', right: '5%', opacity: 0.16, size: '2rem', anim: 'win9xIconFloat 10s ease-in-out infinite 2s' },
      { icon: '🌐', bottom: '20%', left: '6%', opacity: 0.16, size: '2rem', anim: 'win9xIconFloat 9s ease-in-out infinite 4s' },
      { icon: '☎️', top: '75%', right: '8%', opacity: 0.16, size: '2rem', anim: 'win9xIconFloat 11s ease-in-out infinite 1s' }
    ];
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {win9xIcons.map((item, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: item.top,
              bottom: item.bottom,
              left: item.left,
              right: item.right,
              opacity: item.opacity,
              fontSize: item.size,
              animation: item.anim
            }}
          >
            {item.icon}
          </div>
        ))}
      </div>
    );
  }

  if (scene === 'christmas-fairy-lights') {
    return (
      <div style={{ position: 'fixed', top: '64px', left: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        {/* Top Scalloped Pine Wire Strand */}
        <svg width="100%" height="34" viewBox="0 0 1000 34" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
          <path
            d="M0,2 Q100,26 200,2 Q300,26 400,2 Q500,26 600,2 Q700,26 800,2 Q900,26 1000,2"
            fill="none"
            stroke="rgba(22, 101, 52, 0.78)"
            strokeWidth="2.2"
          />
        </svg>
        {TOP_BULBS.map((b, idx) => (
          <span
            key={`tb-${idx}`}
            style={{
              position: 'absolute',
              top: `${b.topPx}px`,
              left: `${b.leftPct}%`,
              width: '9px',
              height: '9px',
              marginLeft: '-4.5px',
              marginTop: '-4.5px',
              borderRadius: '50%',
              background: b.color,
              boxShadow: `0 0 8px 2px ${b.color}, 0 0 18px 4px ${b.color}88`,
              animation: `bulbGlowPulse ${2.2 + (idx % 3) * 0.45}s ease-in-out infinite`,
              animationDelay: `${b.delay}s`
            }}
          />
        ))}

        {/* Left Side Cascade Strand */}
        <svg width="32" height="90%" viewBox="0 0 32 900" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
          <path
            d="M4,0 Q24,150 4,300 Q24,450 4,600 Q24,750 4,900"
            fill="none"
            stroke="rgba(22, 101, 52, 0.7)"
            strokeWidth="2"
          />
        </svg>
        {LEFT_BULBS.map((b, idx) => (
          <span
            key={`lb-${idx}`}
            style={{
              position: 'absolute',
              top: `${b.topPct}%`,
              left: `${b.leftPx}px`,
              width: '8px',
              height: '8px',
              marginLeft: '-4px',
              marginTop: '-4px',
              borderRadius: '50%',
              background: b.color,
              boxShadow: `0 0 8px 2px ${b.color}, 0 0 16px 3px ${b.color}88`,
              animation: `bulbGlowPulse ${2.4 + (idx % 3) * 0.5}s ease-in-out infinite`,
              animationDelay: `${b.delay}s`
            }}
          />
        ))}

        {/* Right Side Cascade Strand */}
        <svg width="32" height="84%" viewBox="0 0 32 840" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, right: 0 }}>
          <path
            d="M28,0 Q8,140 28,280 Q8,420 28,560 Q8,700 28,840"
            fill="none"
            stroke="rgba(22, 101, 52, 0.7)"
            strokeWidth="2"
          />
        </svg>
        {RIGHT_BULBS.map((b, idx) => (
          <span
            key={`rb-${idx}`}
            style={{
              position: 'absolute',
              top: `${b.topPct}%`,
              right: `${b.rightPx}px`,
              width: '8px',
              height: '8px',
              marginRight: '-4px',
              marginTop: '-4px',
              borderRadius: '50%',
              background: b.color,
              boxShadow: `0 0 8px 2px ${b.color}, 0 0 16px 3px ${b.color}88`,
              animation: `bulbGlowPulse ${2.3 + (idx % 3) * 0.5}s ease-in-out infinite`,
              animationDelay: `${b.delay}s`
            }}
          />
        ))}
      </div>
    );
  }

  if (scene === 'greenhouse-sunbeams') {
    return (
      <div style={{ position: 'fixed', top: '64px', left: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        {/* Sun-dappled Top-Left Conservatory Frond Silhouettes */}
        <svg width="210" height="210" viewBox="0 0 210 210" style={{ position: 'absolute', top: '-18px', left: '-18px', opacity: 0.24 }}>
          <path d="M12,8 C55,28 84,72 86,125 C50,104 26,64 12,8 Z" fill="#34d399" />
          <path d="M10,12 C72,18 128,44 156,88 C108,82 54,58 10,12 Z" fill="#6ee7b7" />
          <path d="M8,16 C28,74 36,136 18,186 C6,138 2,74 8,16 Z" fill="#10b981" />
        </svg>
      </div>
    );
  }

  if (scene === 'hanukkah-menorah') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <svg width="180" height="82" viewBox="0 0 180 82" style={{ position: 'absolute', bottom: '12px', left: '18px', opacity: 0.4 }}>
          <line x1="90" y1="22" x2="90" y2="74" stroke="#facc15" strokeWidth="4" />
          <rect x="64" y="72" width="52" height="6" rx="3" fill="#facc15" />
          {[-56, -42, -28, -14, 14, 28, 42, 56].map((dx, i) => (
            <g key={i}>
              <path d={`M90,54 Q${90 + dx * 0.65},62 ${90 + dx},32`} fill="none" stroke="#facc15" strokeWidth="2.2" />
              <ellipse
                cx={90 + dx}
                cy="25"
                rx="3"
                ry="6"
                fill="#fbbf24"
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center bottom',
                  animation: `flameFlicker ${1.2 + (i % 3) * 0.25}s ease-in-out infinite`
                }}
              />
            </g>
          ))}
          <ellipse
            cx="90"
            cy="15"
            rx="3.8"
            ry="7.5"
            fill="#fde047"
            style={{ transformBox: 'fill-box', transformOrigin: 'center bottom', animation: 'flameFlicker 1.1s ease-in-out infinite' }}
          />
        </svg>
      </div>
    );
  }

  if (scene === 'lunar-lanterns') {
    const lanterns = ['6%', '18%', '82%', '94%'];
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        {lanterns.map((leftPos, idx) => (
          <svg
            key={idx}
            width="42"
            height="68"
            viewBox="0 0 44 72"
            style={{
              position: 'absolute',
              top: '62px',
              left: leftPos,
              marginLeft: '-21px',
              opacity: 0.5,
              transformOrigin: 'top center',
              animation: `lanternSway ${3.8 + idx * 0.45}s ease-in-out infinite`,
              animationDelay: `-${idx * 0.9}s`
            }}
          >
            <line x1="22" y1="0" x2="22" y2="12" stroke="#fbbf24" strokeWidth="2" />
            <rect x="16" y="10" width="12" height="4" rx="2" fill="#fbbf24" />
            <ellipse cx="22" cy="30" rx="14" ry="18" fill="#dc2626" stroke="#fbbf24" strokeWidth="2" />
            <ellipse cx="22" cy="30" rx="7" ry="17" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
            <rect x="16" y="46" width="12" height="4" rx="2" fill="#fbbf24" />
            <line x1="20" y1="50" x2="18" y2="66" stroke="#fbbf24" strokeWidth="1.6" />
            <line x1="24" y1="50" x2="26" y2="66" stroke="#fbbf24" strokeWidth="1.6" />
          </svg>
        ))}
      </div>
    );
  }

  if (scene === 'cloud-dream-sky') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        {[...Array(7)].map((_, i) => {
          const width = 62 + (i % 4) * 20;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: `${10 + i * 12}%`,
                left: '-200px',
                opacity: 0.9,
                filter: 'drop-shadow(0 8px 18px rgba(2, 132, 199, 0.35))',
                animation: `cloudFloatRight ${22 + (i % 4) * 7}s linear infinite`,
                animationDelay: `-${i * 3.1}s`
              }}
            >
              <svg width={width} height={width * 0.55} viewBox="0 0 100 55" fill="none">
                <path
                  d="M18 42 C8 42 3 32 12 25 C8 15 22 8 35 15 C42 6 62 6 68 15 C78 7 92 14 88 25 C96 32 92 42 80 42 Z"
                  fill="#ffffff"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                />
                <path d="M26 22 C32 16 42 16 48 22" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
                <path d="M52 19 C60 14 70 15 74 21" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          );
        })}
      </div>
    );
  }

  if (scene === 'abyss-bioluminescence') {
    const jellies = [
      { left: '7%', size: 42, speed: '13s', delay: '-1s', glow: '#00f5d4' },
      { left: '88%', size: 36, speed: '15s', delay: '-5.5s', glow: '#a855f7' },
      { left: '22%', size: 32, speed: '17s', delay: '-8s', glow: '#38bdf8' }
    ];
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        {jellies.map((j, idx) => (
          <svg
            key={idx}
            width={j.size}
            height={j.size * 1.4}
            viewBox="0 0 50 70"
            style={{
              position: 'absolute',
              bottom: '-14%',
              left: j.left,
              filter: `drop-shadow(0 0 10px ${j.glow})`,
              animation: `jellyFloat ${j.speed} linear infinite`,
              animationDelay: j.delay
            }}
          >
            <path d="M8 28 C8 10, 42 10, 42 28 Z" fill={`${j.glow}44`} stroke={j.glow} strokeWidth="2" />
            <path d="M15 28 Q12 45 18 62 M25 28 Q27 46 23 66 M35 28 Q38 45 32 62" stroke={j.glow} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        ))}
      </div>
    );
  }

  if (scene === 'frutiger-aero-aquarium') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <svg
          width="54"
          height="32"
          viewBox="0 0 54 32"
          style={{ position: 'absolute', top: '18%', left: '-80px', opacity: 0.42, animation: 'aeroFishSwim 26s linear infinite -4s' }}
        >
          <path d="M8,16 C16,4 32,4 40,16 C32,28 16,28 8,16 Z" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
          <polygon points="8,16 1,8 1,24" fill="#fb923c" />
          <circle cx="33" cy="13" r="2" fill="#0f172a" />
        </svg>
      </div>
    );
  }

  if (scene === 'crt-matrix-terminal') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            height: '68px',
            background: 'linear-gradient(180deg, transparent 0%, rgba(51, 255, 102, 0.1) 50%, transparent 100%)',
            animation: 'crtScanSweep 6.5s linear infinite'
          }}
        />
        <div style={{ position: 'absolute', top: '76px', right: '18px', fontFamily: 'monospace', fontSize: '0.72rem', color: '#33ff66', opacity: 0.48, letterSpacing: '0.08em' }}>
          [NOOK_OS // CRT_OK <span style={{ animation: 'pixelPulse 1.1s steps(2, start) infinite' }}>_</span>]
        </div>
      </div>
    );
  }

  if (scene === 'vhs-mallwave') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            height: '44px',
            background: 'linear-gradient(180deg, transparent, rgba(72, 229, 194, 0.14), rgba(255, 117, 151, 0.12), transparent)',
            animation: 'vhsTrackingBar 11s ease-in-out infinite'
          }}
        />
        <div style={{ position: 'absolute', top: '76px', left: '18px', fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700, color: '#48e5c2', opacity: 0.52, letterSpacing: '0.08em' }}>
          PLAY ▶ SP
        </div>
        <div style={{ position: 'absolute', bottom: '18px', left: '18px', fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 700, color: '#ff7597', opacity: 0.52 }}>
          <span style={{ animation: 'pixelPulse 1.8s infinite' }}>●</span> VHS HI-FI
        </div>
      </div>
    );
  }

  if (scene === 'synthwave-horizon') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            top: '9%',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '210px',
            height: '210px',
            borderRadius: '50%',
            background:
              'repeating-linear-gradient(180deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 14px, rgba(13,2,33,0.45) 14px, rgba(13,2,33,0.45) 18px), linear-gradient(180deg, rgba(251,146,60,0.34) 0%, rgba(236,72,153,0.22) 68%, transparent 100%)',
            boxShadow: '0 0 60px rgba(236, 72, 153, 0.24)'
          }}
        />
      </div>
    );
  }

  if (scene === 'obsidian-deco') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <svg
          width="220"
          height="220"
          viewBox="0 0 200 200"
          style={{ position: 'absolute', top: '-40px', right: '-60px', opacity: 0.16, animation: 'decoSpinSlow 70s linear infinite' }}
        >
          <circle cx="100" cy="100" r="88" stroke="#d4af37" strokeWidth="1.5" fill="none" strokeDasharray="6 6" />
          <polygon points="100,12 124,76 188,100 124,124 100,188 76,124 12,100 76,76" stroke="#d4af37" strokeWidth="1.5" fill="none" />
          <polygon points="100,32 118,82 168,100 118,118 100,168 82,118 32,100 82,82" stroke="#f7e6b2" strokeWidth="1" fill="none" />
        </svg>
        <div style={{ position: 'absolute', bottom: '-90px', left: '-90px', width: '210px', height: '210px', border: '1px solid rgba(212,175,55,0.18)', transform: 'rotate(45deg)' }} />
      </div>
    );
  }

  if (scene === 'halloween-moonlit') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            top: '76px',
            right: '7%',
            width: '86px',
            height: '86px',
            borderRadius: '50%',
            background: 'radial-gradient(circle at 38% 38%, rgba(254, 215, 170, 0.36), rgba(249, 115, 22, 0.16) 65%, transparent)',
            boxShadow: '0 0 42px rgba(249, 115, 22, 0.25)'
          }}
        />
      </div>
    );
  }

  if (scene === 'magical-girl-prism') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <svg
          width="170"
          height="170"
          viewBox="0 0 160 160"
          style={{ position: 'absolute', top: '76px', right: '4%', opacity: 0.2, animation: 'decoSpinSlow 42s linear infinite' }}
        >
          <circle cx="80" cy="80" r="68" fill="none" stroke="#f472b6" strokeWidth="1.6" strokeDasharray="5 5" />
          <polygon points="80,14 96,64 146,80 96,96 80,146 64,96 14,80 64,64" fill="none" stroke="#facc15" strokeWidth="1.8" />
        </svg>
      </div>
    );
  }

  if (scene === 'bakery-patisserie') {
    return (
      <div style={{ position: 'fixed', top: '64px', left: 0, right: 0, height: '14px', pointerEvents: 'none', zIndex: 2, opacity: 0.42, background: 'repeating-linear-gradient(90deg, rgba(251,113,133,0.45) 0 28px, rgba(255,255,255,0.5) 28px 56px)', maskImage: 'linear-gradient(to bottom, black, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, black, transparent)' }} />
    );
  }

  if (scene === 'cat-cafe-cozy') {
    return (
      <div style={{ position: 'fixed', top: '64px', left: '3%', pointerEvents: 'none', zIndex: 2, opacity: 0.55, transformOrigin: 'top center', animation: 'lanternSway 4.8s ease-in-out infinite' }}>
        <svg width="28" height="62" viewBox="0 0 28 62">
          <line x1="14" y1="0" x2="14" y2="38" stroke="#f472b6" strokeWidth="1.6" />
          <circle cx="14" cy="46" r="10" fill="#fda4af" stroke="#f43f5e" strokeWidth="1.5" />
          <path d="M7,43 Q14,47 21,43 M7,49 Q14,45 21,49" fill="none" stroke="#fff1f2" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  if (scene === 'coffee-roastery') {
    return (
      <div style={{ position: 'fixed', bottom: '18px', left: '24px', display: 'flex', gap: '10px', opacity: 0.36, pointerEvents: 'none', zIndex: 2 }}>
        {[0, 0.6, 1.2].map((delay, i) => (
          <div
            key={i}
            style={{
              width: '12px',
              height: '38px',
              borderRadius: '999px',
              background: 'linear-gradient(180deg, rgba(251, 191, 36, 0.45), transparent)',
              filter: 'blur(3px)',
              animation: 'steamRise 3.2s ease-out infinite',
              animationDelay: `-${delay}s`
            }}
          />
        ))}
      </div>
    );
  }

  if (scene === 'deep-space-warp') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <svg width="130" height="90" viewBox="0 0 130 90" style={{ position: 'absolute', top: '86px', right: '6%', opacity: 0.28 }}>
          <circle cx="65" cy="45" r="22" fill="#6366f1" />
          <ellipse cx="65" cy="45" rx="52" ry="12" transform="rotate(-18 65 45)" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
        </svg>
        <div
          style={{
            position: 'absolute',
            top: '14%',
            left: '78%',
            width: '72px',
            height: '2px',
            background: 'linear-gradient(90deg, #ffffff, transparent)',
            boxShadow: '0 0 8px #38bdf8',
            animation: 'shootingStar 7.5s linear infinite'
          }}
        />
      </div>
    );
  }

  if (scene === 'pixel-arcade-invaders') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
        <svg width="44" height="32" viewBox="0 0 11 8" style={{ position: 'absolute', top: '84px', left: '3%', opacity: 0.28, animation: 'pixelPulse 2.2s steps(2, start) infinite' }}>
          <path d="M2,0 h1 v1 h-1 z M8,0 h1 v1 h-1 z M3,1 h1 v1 h-1 z M7,1 h1 v1 h-1 z M2,2 h7 v1 h-7 z M1,3 h2 v1 h-2 z M4,3 h3 v1 h-3 z M8,3 h2 v1 h-2 z M0,4 h11 v1 h-11 z M0,5 h1 v2 h-1 z M2,5 h7 v1 h-7 z M10,5 h1 v2 h-1 z M2,6 h1 v1 h-1 z M8,6 h1 v1 h-1 z M3,7 h2 v1 h-2 z M6,7 h2 v1 h-2 z" fill="#00ffcc" />
        </svg>
        <svg width="38" height="28" viewBox="0 0 11 8" style={{ position: 'absolute', bottom: '12%', left: '4%', opacity: 0.26, animation: 'pixelPulse 2.6s steps(2, start) infinite 0.8s' }}>
          <path d="M2,0 h1 v1 h-1 z M8,0 h1 v1 h-1 z M3,1 h1 v1 h-1 z M7,1 h1 v1 h-1 z M2,2 h7 v1 h-7 z M1,3 h2 v1 h-2 z M4,3 h3 v1 h-3 z M8,3 h2 v1 h-2 z M0,4 h11 v1 h-11 z M0,5 h1 v2 h-1 z M2,5 h7 v1 h-7 z M10,5 h1 v2 h-1 z M2,6 h1 v1 h-1 z M8,6 h1 v1 h-1 z M3,7 h2 v1 h-2 z M6,7 h2 v1 h-2 z" fill="#ff007f" />
        </svg>
      </div>
    );
  }

  return null;
};
