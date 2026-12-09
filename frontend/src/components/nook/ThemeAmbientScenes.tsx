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

const SCENE_LAYER_STYLE: React.CSSProperties = {
  position: 'fixed',
  top: '64px',
  left: 0,
  right: 0,
  bottom: 0,
  pointerEvents: 'none',
  zIndex: 2,
  overflow: 'hidden'
};

export const ThemeAmbientScenes: React.FC<ThemeAmbientScenesProps> = ({ scene, reducedMotion }) => {
  const anim = (value: string) => (reducedMotion ? 'none' : value);

  if (scene === 'win9x-desktop') {
    if (reducedMotion) return null;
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
    const ornaments = [
      { cx: 112, cy: 132, color: '#ef4444', delay: '0s' },
      { cx: 148, cy: 170, color: '#fbbf24', delay: '-0.7s' },
      { cx: 92, cy: 196, color: '#34d399', delay: '-1.3s' },
      { cx: 132, cy: 230, color: '#f87171', delay: '-0.4s' },
      { cx: 80, cy: 256, color: '#fde68a', delay: '-1.1s' },
      { cx: 158, cy: 266, color: '#38bdf8', delay: '-1.7s' },
      { cx: 108, cy: 294, color: '#ef4444', delay: '-0.9s' }
    ];
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Soft rolling bottom snowbanks */}
        <svg width="100%" height="96" viewBox="0 0 1200 96" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.2 }}>
          <path d="M0,58 Q260,18 540,56 T1200,44 L1200,96 L0,96 Z" fill="#a7f3d0" opacity="0.45" />
          <path d="M0,72 Q360,36 760,68 T1200,62 L1200,96 L0,96 Z" fill="#ecfdf5" opacity="0.7" />
        </svg>

        {/* Distant smaller snowy pine silhouette on lower-left */}
        <svg width="150" height="220" viewBox="0 0 150 220" style={{ position: 'absolute', bottom: '8px', left: '1%', opacity: 0.2 }}>
          <rect x="68" y="182" width="14" height="32" fill="#022c22" />
          <polygon points="75,24 38,88 112,88" fill="#064e3b" />
          <polygon points="75,64 26,138 124,138" fill="#064e3b" />
          <polygon points="75,110 14,190 136,190" fill="#047857" opacity="0.7" />
        </svg>

        {/* Layered evergreen Christmas tree silhouette on lower-right with star topper & twinkling ornaments */}
        <svg width="240" height="340" viewBox="0 0 240 340" style={{ position: 'absolute', bottom: 0, right: '1.5%', opacity: 0.28 }}>
          <defs>
            <radialGradient id="xmasStarHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="120" cy="34" r="24" fill="url(#xmasStarHalo)" />
          <polygon points="120,16 125,29 139,29 128,37 132,50 120,42 108,50 112,37 101,29 115,29" fill="#fde047" />
          <rect x="108" y="294" width="24" height="44" fill="#1c1917" />
          <polygon points="120,46 72,120 168,120" fill="#065f46" />
          <polygon points="120,92 54,186 186,186" fill="#065f46" />
          <polygon points="120,148 36,248 204,248" fill="#064e3b" />
          <polygon points="120,196 20,304 220,304" fill="#064e3b" />
          <path d="M84,128 Q120,146 156,128 M64,198 Q120,222 178,198 M46,264 Q120,288 194,264" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="3 5" opacity="0.55" />
          {ornaments.map((o, i) => (
            <circle
              key={i}
              cx={o.cx}
              cy={o.cy}
              r="4.2"
              fill={o.color}
              style={{ animation: anim(`bulbGlowPulse ${2 + (i % 3) * 0.5}s ease-in-out infinite`), animationDelay: o.delay }}
            />
          ))}
        </svg>

        {/* Top Scalloped Pine Wire Strand */}
        <svg width="100%" height="34" viewBox="0 0 1000 34" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
          <path d="M0,2 Q100,26 200,2 Q300,26 400,2 Q500,26 600,2 Q700,26 800,2 Q900,26 1000,2" fill="none" stroke="rgba(22, 101, 52, 0.78)" strokeWidth="2.2" />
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
              animation: anim(`bulbGlowPulse ${2.2 + (idx % 3) * 0.45}s ease-in-out infinite`),
              animationDelay: `${b.delay}s`
            }}
          />
        ))}

        {/* Left & Right Side Strands */}
        <svg width="32" height="90%" viewBox="0 0 32 900" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
          <path d="M4,0 Q24,150 4,300 Q24,450 4,600 Q24,750 4,900" fill="none" stroke="rgba(22, 101, 52, 0.7)" strokeWidth="2" />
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
              animation: anim(`bulbGlowPulse ${2.4 + (idx % 3) * 0.5}s ease-in-out infinite`),
              animationDelay: `${b.delay}s`
            }}
          />
        ))}
        <svg width="32" height="84%" viewBox="0 0 32 840" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, right: 0 }}>
          <path d="M28,0 Q8,140 28,280 Q8,420 28,560 Q8,700 28,840" fill="none" stroke="rgba(22, 101, 52, 0.7)" strokeWidth="2" />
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
              animation: anim(`bulbGlowPulse ${2.3 + (idx % 3) * 0.5}s ease-in-out infinite`),
              animationDelay: `${b.delay}s`
            }}
          />
        ))}
      </div>
    );
  }

  if (scene === 'velvet-celestial') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Left Draped Velvet Stage Curtain */}
        <svg width="160" height="100%" viewBox="0 0 160 800" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0, opacity: 0.28, animation: anim('curtainBreathe 9s ease-in-out infinite') }}>
          <defs>
            <linearGradient id="velvetCurtainL" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b0764" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#7e22ce" stopOpacity="0.55" />
              <stop offset="75%" stopColor="#581c87" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#581c87" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0,0 L135,0 Q82,220 48,360 Q92,580 120,800 L0,800 Z" fill="url(#velvetCurtainL)" />
          <path d="M24,0 Q18,220 38,360 Q18,580 42,800 M58,0 Q42,220 46,360 Q58,580 78,800" fill="none" stroke="#d8b4fe" strokeWidth="1" opacity="0.35" />
          <path d="M0,352 Q36,368 58,358" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.7" />
          <circle cx="58" cy="360" r="4" fill="#fde047" opacity="0.8" />
        </svg>

        {/* Right Draped Velvet Stage Curtain */}
        <svg width="160" height="100%" viewBox="0 0 160 800" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, right: 0, opacity: 0.28, animation: anim('curtainBreathe 9s ease-in-out infinite -4s') }}>
          <defs>
            <linearGradient id="velvetCurtainR" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#3b0764" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#7e22ce" stopOpacity="0.55" />
              <stop offset="75%" stopColor="#581c87" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#581c87" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M160,0 L25,0 Q78,220 112,360 Q68,580 40,800 L160,800 Z" fill="url(#velvetCurtainR)" />
          <path d="M136,0 Q142,220 122,360 Q142,580 118,800 M102,0 Q118,220 114,360 Q102,580 82,800" fill="none" stroke="#d8b4fe" strokeWidth="1" opacity="0.35" />
          <path d="M160,352 Q124,368 102,358" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.7" />
          <circle cx="102" cy="360" r="4" fill="#fde047" opacity="0.8" />
        </svg>

        {/* Upper-Right Golden Crescent Astrolabe Watermark */}
        <svg width="210" height="210" viewBox="0 0 210 210" style={{ position: 'absolute', top: '14px', right: '6%', opacity: 0.22 }}>
          <g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: anim('decoSpinSlow 90s linear infinite') }}>
            <circle cx="105" cy="105" r="88" fill="none" stroke="#fde68a" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx="105" cy="105" r="72" fill="none" stroke="#c084fc" strokeWidth="1.2" />
            <polygon points="105,12 110,32 105,28 100,32" fill="#fde68a" />
            <polygon points="105,198 110,178 105,182 100,178" fill="#fde68a" />
          </g>
          <path d="M116,58 A42,42 0 1,0 144,126 A34,34 0 1,1 116,58 Z" fill="#fde68a" opacity="0.85" />
          <polygon points="148,74 152,83 161,85 153,90 154,99 147,93 139,96 143,88 138,81 146,82" fill="#fde68a" />
        </svg>

        {/* Bottom-Left Celestial Arc Framing */}
        <svg width="200" height="140" viewBox="0 0 200 140" style={{ position: 'absolute', bottom: '10px', left: '5%', opacity: 0.18 }}>
          <path d="M12,126 Q88,68 184,96" fill="none" stroke="#c084fc" strokeWidth="1.2" strokeDasharray="3 4" />
          <circle cx="38" cy="104" r="3" fill="#fde68a" />
          <circle cx="106" cy="84" r="2.5" fill="#e9d5ff" />
          <circle cx="164" cy="92" r="3.5" fill="#fde68a" />
        </svg>
      </div>
    );
  }

  if (scene === 'coffee-roastery') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Cozy Arched Café Windowpane Silhouette (Top-Left) */}
        <svg width="210" height="260" viewBox="0 0 210 260" style={{ position: 'absolute', top: '14px', left: '1.5%', opacity: 0.16 }}>
          <path d="M18,248 L18,96 A84,84 0 0,1 186,96 L186,248 Z" fill="rgba(217, 119, 6, 0.18)" stroke="#f59e0b" strokeWidth="3" />
          <line x1="102" y1="12" x2="102" y2="248" stroke="#f59e0b" strokeWidth="2.5" />
          <line x1="18" y1="112" x2="186" y2="112" stroke="#f59e0b" strokeWidth="2.5" />
          <line x1="18" y1="182" x2="186" y2="182" stroke="#f59e0b" strokeWidth="2.5" />
        </svg>

        {/* Three Hanging Edison Café Pendant Lamps Below Navbar */}
        {[
          { left: '16%', cord: 46 },
          { left: '50%', cord: 32 },
          { left: '84%', cord: 54 }
        ].map((lamp, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: 0,
              left: lamp.left,
              transform: 'translateX(-50%)',
              opacity: 0.3,
              transformOrigin: 'top center',
              animation: anim(`lanternSway ${5.2 + idx * 0.7}s ease-in-out infinite`),
              animationDelay: `-${idx * 1.1}s`
            }}
          >
            <svg width="56" height={lamp.cord + 56} viewBox={`0 0 56 ${lamp.cord + 56}`}>
              <defs>
                <radialGradient id={`edisonGlow${idx}`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
                </radialGradient>
              </defs>
              <line x1="28" y1="0" x2="28" y2={lamp.cord} stroke="#78350f" strokeWidth="2" />
              <path d={`M14,${lamp.cord + 12} L42,${lamp.cord + 12} L34,${lamp.cord} L22,${lamp.cord} Z`} fill="#92400e" stroke="#f59e0b" strokeWidth="1" />
              <circle cx="28" cy={lamp.cord + 22} r="22" fill={`url(#edisonGlow${idx})`} />
              <ellipse cx="28" cy={lamp.cord + 19} rx="6" ry="9" fill="#fde68a" />
            </svg>
          </div>
        ))}

        {/* Stylized Espresso Cup & Saucer at Bottom-Left Seated Under Steam */}
        <svg width="96" height="62" viewBox="0 0 96 62" style={{ position: 'absolute', bottom: '8px', left: '10px', opacity: 0.34 }}>
          <ellipse cx="44" cy="52" rx="38" ry="6" fill="#92400e" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M22,18 L66,18 L60,46 Q44,54 28,46 Z" fill="#451a03" stroke="#fbbf24" strokeWidth="1.8" />
          <path d="M64,23 C78,21 78,39 62,38" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
          <ellipse cx="44" cy="18" rx="22" ry="4" fill="#d97706" />
        </svg>

        {/* Rising Café Steam Curls Directly Above the Cup */}
        <div style={{ position: 'absolute', bottom: '62px', left: '34px', display: 'flex', gap: '10px', opacity: 0.36 }}>
          {[0, 0.6, 1.2].map((delay, i) => (
            <div
              key={i}
              style={{
                width: '12px',
                height: '38px',
                borderRadius: '999px',
                background: 'linear-gradient(180deg, rgba(251, 191, 36, 0.48), transparent)',
                filter: 'blur(3px)',
                animation: anim('steamRise 3.2s ease-out infinite'),
                animationDelay: `-${delay}s`
              }}
            />
          ))}
        </div>

        {/* Lower-Right Roasted Bean & Espresso Cup-Ring Watermark */}
        <svg width="140" height="120" viewBox="0 0 140 120" style={{ position: 'absolute', bottom: '18px', right: '3%', opacity: 0.16 }}>
          <circle cx="84" cy="68" r="34" fill="none" stroke="#d97706" strokeWidth="2.5" strokeDasharray="36 6 18 4" />
          <circle cx="88" cy="70" r="28" fill="none" stroke="#b45309" strokeWidth="1.4" opacity="0.7" />
          <ellipse cx="32" cy="84" rx="11" ry="7" transform="rotate(-24 32 84)" fill="#92400e" />
          <path d="M23,86 Q32,81 41,82" stroke="#1a1412" strokeWidth="1.5" fill="none" />
        </svg>
      </div>
    );
  }

  if (scene === 'greenhouse-sunbeams') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Faint Arched Victorian Conservatory Window Mullions (Top-Left) */}
        <svg width="290" height="270" viewBox="0 0 290 270" style={{ position: 'absolute', top: 0, left: 0, opacity: 0.14 }}>
          <path d="M0,18 L248,18 C210,120 132,208 0,256" fill="none" stroke="#6ee7b7" strokeWidth="2" />
          <line x1="0" y1="0" x2="255" y2="148" stroke="#6ee7b7" strokeWidth="1.5" />
          <line x1="0" y1="0" x2="148" y2="255" stroke="#6ee7b7" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="140" fill="none" stroke="#a7f3d0" strokeWidth="1.4" />
          <circle cx="0" cy="0" r="220" fill="none" stroke="#a7f3d0" strokeWidth="1.2" />
        </svg>

        {/* Sun-dappled Top-Left Conservatory Frond Silhouettes */}
        <svg width="210" height="210" viewBox="0 0 210 210" style={{ position: 'absolute', top: '-18px', left: '-18px', opacity: 0.24 }}>
          <path d="M12,8 C55,28 84,72 86,125 C50,104 26,64 12,8 Z" fill="#34d399" />
          <path d="M10,12 C72,18 128,44 156,88 C108,82 54,58 10,12 Z" fill="#6ee7b7" />
          <path d="M8,16 C28,74 36,136 18,186 C6,138 2,74 8,16 Z" fill="#10b981" />
        </svg>

        {/* Bottom Corner Monstera & Fern Silhouettes */}
        <svg width="190" height="150" viewBox="0 0 190 150" style={{ position: 'absolute', bottom: '-12px', left: '-10px', opacity: 0.2 }}>
          <path d="M12,146 C18,92 52,58 98,42 C82,92 54,126 12,146 Z" fill="#10b981" />
          <path d="M22,148 C58,108 112,92 168,106 C118,138 68,148 22,148 Z" fill="#059669" />
        </svg>
        <svg width="190" height="150" viewBox="0 0 190 150" style={{ position: 'absolute', bottom: '-12px', right: '-10px', opacity: 0.2 }}>
          <path d="M178,146 C172,92 138,58 92,42 C108,92 136,126 178,146 Z" fill="#10b981" />
          <path d="M168,148 C132,108 78,92 22,106 C72,138 122,148 168,148 Z" fill="#059669" />
        </svg>
      </div>
    );
  }

  if (scene === 'hanukkah-menorah') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Faint Upper-Right Stained-Glass Star of David Rosette */}
        <svg width="190" height="190" viewBox="0 0 190 190" style={{ position: 'absolute', top: '20px', right: '4%', opacity: 0.16 }}>
          <g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: anim('decoSpinSlow 110s linear infinite') }}>
            <circle cx="95" cy="95" r="82" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 5" />
            <polygon points="95,22 158,132 32,132" fill="none" stroke="#facc15" strokeWidth="2" />
            <polygon points="95,168 158,58 32,58" fill="none" stroke="#38bdf8" strokeWidth="2" />
          </g>
        </svg>

        {/* Warm Candlelight Radial Glow + Flickering 9-Branch Menorah */}
        <div
          style={{
            position: 'absolute',
            bottom: '-24px',
            left: '-14px',
            width: '260px',
            height: '150px',
            background: 'radial-gradient(circle at 108px 75px, rgba(250, 204, 21, 0.24), transparent 68%)'
          }}
        />
        <svg width="180" height="82" viewBox="0 0 180 82" style={{ position: 'absolute', bottom: '12px', left: '18px', opacity: 0.42 }}>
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
                  animation: anim(`flameFlicker ${1.2 + (i % 3) * 0.25}s ease-in-out infinite`)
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
            style={{ transformBox: 'fill-box', transformOrigin: 'center bottom', animation: anim('flameFlicker 1.1s ease-in-out infinite') }}
          />
        </svg>
      </div>
    );
  }

  if (scene === 'lunar-lanterns') {
    const lanterns = ['6%', '18%', '82%', '94%'];
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Golden Full Moon & Cloud Scrolls */}
        <div
          style={{
            position: 'absolute',
            top: '28px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '150px',
            height: '150px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(251, 191, 36, 0.24), rgba(220, 38, 38, 0.08) 65%, transparent)',
            opacity: 0.75
          }}
        />
        <svg width="100%" height="120" viewBox="0 0 1200 120" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.28 }}>
          {/* Curved Pagoda Eaves Left & Right */}
          <path d="M0,120 L0,64 Q42,68 92,38 Q128,58 190,62 L210,74 L175,78 L175,120 Z" fill="#450a0a" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M1200,120 L1200,64 Q1158,68 1108,38 Q1072,58 1010,62 L990,74 L1025,78 L1025,120 Z" fill="#450a0a" stroke="#fbbf24" strokeWidth="1.5" />
          {/* Auspicious Cloud-Scroll Line Art */}
          <path d="M310,96 C332,76 364,82 374,98 C394,88 424,96 420,108" fill="none" stroke="#f59e0b" strokeWidth="1.6" opacity="0.6" />
          <path d="M770,104 C792,84 824,88 834,102 C856,92 882,98 878,110" fill="none" stroke="#f59e0b" strokeWidth="1.6" opacity="0.6" />
        </svg>

        {lanterns.map((leftPos, idx) => (
          <svg
            key={idx}
            width="42"
            height="68"
            viewBox="0 0 44 72"
            style={{
              position: 'absolute',
              top: '-2px',
              left: leftPos,
              marginLeft: '-21px',
              opacity: 0.52,
              transformOrigin: 'top center',
              animation: anim(`lanternSway ${3.8 + idx * 0.45}s ease-in-out infinite`),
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
      <div style={SCENE_LAYER_STYLE}>
        {/* Peeking Upper-Left Sun Halo */}
        <div
          style={{
            position: 'absolute',
            top: '-30px',
            left: '-30px',
            width: '210px',
            height: '210px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(254, 240, 138, 0.52) 15%, rgba(255,255,255,0.22) 48%, transparent 72%)'
          }}
        />
        {/* Pastel Rainbow Arch */}
        <svg width="78%" height="260" viewBox="0 0 800 260" preserveAspectRatio="xMidYMin slice" style={{ position: 'absolute', top: '6px', left: '50%', transform: 'translateX(-50%)', opacity: 0.28 }}>
          <path d="M40,250 A360,230 0 0,1 760,250" fill="none" stroke="#fda4af" strokeWidth="12" />
          <path d="M56,250 A344,218 0 0,1 744,250" fill="none" stroke="#fde68a" strokeWidth="12" />
          <path d="M72,250 A328,206 0 0,1 728,250" fill="none" stroke="#a7f3d0" strokeWidth="12" />
          <path d="M88,250 A312,194 0 0,1 712,250" fill="none" stroke="#bae6fd" strokeWidth="12" />
        </svg>

        {/* Puffy Bottom Cloud Bank */}
        <svg width="100%" height="94" viewBox="0 0 1200 94" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.26 }}>
          <path d="M0,94 L0,62 C60,32 140,34 190,62 C250,24 360,26 420,58 C490,22 610,24 670,60 C740,26 840,28 900,60 C970,28 1100,30 1200,58 L1200,94 Z" fill="#ffffff" />
        </svg>

        {!reducedMotion &&
          [...Array(7)].map((_, i) => {
            const width = 62 + (i % 4) * 20;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: `${8 + i * 11}%`,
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
      <div style={SCENE_LAYER_STYLE}>
        {/* Deep-Sea Kelp Fronds & Coral Reef Silhouettes Along Bottom Seabed */}
        <svg width="100%" height="140" viewBox="0 0 1200 140" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.3 }}>
          <path d="M0,140 L0,104 Q160,82 320,112 T680,106 T1040,98 L1200,110 L1200,140 Z" fill="#042f2e" />
          <path d="M44,140 C34,94 64,66 48,26 C62,56 76,92 64,140 Z" fill="#0d9488" style={{ transformOrigin: '54px 140px', animation: anim('palmSway 7s ease-in-out infinite') }} />
          <path d="M88,140 C76,102 104,76 90,40 C106,68 118,100 104,140 Z" fill="#14b8a6" style={{ transformOrigin: '96px 140px', animation: anim('palmSway 6.2s ease-in-out infinite -2s') }} />
          <path d="M1110,140 C1098,94 1126,64 1112,24 C1130,60 1142,96 1128,140 Z" fill="#0d9488" style={{ transformOrigin: '1120px 140px', animation: anim('palmSway 6.8s ease-in-out infinite -1s') }} />
          <circle cx="152" cy="108" r="4" fill="#00f5d4" opacity="0.85" />
          <circle cx="1064" cy="102" r="4.5" fill="#a855f7" opacity="0.85" />
          <circle cx="980" cy="116" r="3" fill="#38bdf8" opacity="0.8" />
        </svg>

        {!reducedMotion &&
          jellies.map((j, idx) => (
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
      <div style={SCENE_LAYER_STYLE}>
        {/* Sky Sun-Lens Flare */}
        <div
          style={{
            position: 'absolute',
            top: '-36px',
            right: '8%',
            width: '220px',
            height: '220px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255, 255, 255, 0.45), rgba(125, 211, 252, 0.22) 45%, transparent 72%)'
          }}
        />
        {/* Sweeping Translucent Aero Glass Ribbons */}
        <svg width="100%" height="260" viewBox="0 0 1200 260" preserveAspectRatio="none" style={{ position: 'absolute', top: '12%', left: 0, opacity: 0.22 }}>
          <path d="M0,190 Q380,60 760,150 T1200,80" fill="none" stroke="#ffffff" strokeWidth="18" opacity="0.24" />
          <path d="M0,218 Q420,90 820,175 T1200,115" fill="none" stroke="#bae6fd" strokeWidth="8" opacity="0.35" />
        </svg>

        {/* Sunlit Rolling Emerald Frutiger Hills */}
        <svg width="100%" height="120" viewBox="0 0 1200 120" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.3 }}>
          <path d="M0,120 L0,62 Q280,12 620,66 T1200,48 L1200,120 Z" fill="#10b981" />
          <path d="M0,120 L0,84 Q340,36 780,78 T1200,70 L1200,120 Z" fill="#22c55e" opacity="0.7" />
        </svg>

        {!reducedMotion && (
          <>
            <svg width="54" height="32" viewBox="0 0 54 32" style={{ position: 'absolute', top: '18%', left: '-80px', opacity: 0.44, animation: 'aeroFishSwim 26s linear infinite -4s' }}>
              <path d="M8,16 C16,4 32,4 40,16 C32,28 16,28 8,16 Z" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
              <polygon points="8,16 1,8 1,24" fill="#fb923c" />
              <circle cx="33" cy="13" r="2" fill="#0f172a" />
            </svg>
            <svg width="38" height="22" viewBox="0 0 54 32" style={{ position: 'absolute', top: '54%', left: '-80px', opacity: 0.36, animation: 'aeroFishSwim 32s linear infinite -16s' }}>
              <path d="M8,16 C16,4 32,4 40,16 C32,28 16,28 8,16 Z" fill="#fbbf24" stroke="#ffffff" strokeWidth="1.5" />
              <polygon points="8,16 1,8 1,24" fill="#f97316" />
              <circle cx="33" cy="13" r="2" fill="#0f172a" />
            </svg>
          </>
        )}
      </div>
    );
  }

  if (scene === 'crt-matrix-terminal') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {!reducedMotion && (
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
        )}
        {/* Phosphor Corner Bezel Brackets */}
        <div style={{ position: 'absolute', top: '12px', left: '14px', width: '24px', height: '24px', borderTop: '2px solid rgba(51,255,102,0.34)', borderLeft: '2px solid rgba(51,255,102,0.34)' }} />
        <div style={{ position: 'absolute', bottom: '14px', right: '14px', width: '24px', height: '24px', borderBottom: '2px solid rgba(51,255,102,0.34)', borderRight: '2px solid rgba(51,255,102,0.34)' }} />

        {/* Wireframe Terminal Radar Reticle */}
        <svg width="120" height="120" viewBox="0 0 120 120" style={{ position: 'absolute', bottom: '20px', left: '18px', opacity: 0.16 }}>
          <g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: anim('decoSpinSlow 45s linear infinite') }}>
            <circle cx="60" cy="60" r="48" fill="none" stroke="#33ff66" strokeWidth="1.2" strokeDasharray="4 4" />
            <ellipse cx="60" cy="60" rx="48" ry="20" fill="none" stroke="#33ff66" strokeWidth="1" />
            <ellipse cx="60" cy="60" rx="20" ry="48" fill="none" stroke="#33ff66" strokeWidth="1" />
            <line x1="60" y1="8" x2="60" y2="112" stroke="#33ff66" strokeWidth="0.9" />
            <line x1="8" y1="60" x2="112" y2="60" stroke="#33ff66" strokeWidth="0.9" />
          </g>
        </svg>

        <div style={{ position: 'absolute', top: '12px', right: '18px', fontFamily: 'monospace', fontSize: '0.72rem', color: '#33ff66', opacity: 0.48, letterSpacing: '0.08em' }}>
          [NOOK_OS // CRT_OK <span style={{ animation: anim('pixelPulse 1.1s steps(2, start) infinite') }}>_</span>]
        </div>
      </div>
    );
  }

  if (scene === 'vhs-mallwave') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {!reducedMotion && (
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
        )}
        {/* Roman Marble Column Silhouettes (Outer Margins) */}
        <svg width="70" height="220" viewBox="0 0 70 220" style={{ position: 'absolute', bottom: '18px', left: '1.5%', opacity: 0.2 }}>
          <rect x="8" y="8" width="54" height="10" rx="2" fill="#c4b5fd" />
          <rect x="16" y="18" width="38" height="184" fill="none" stroke="#c4b5fd" strokeWidth="2" />
          <line x1="25" y1="22" x2="25" y2="198" stroke="#c4b5fd" strokeWidth="1.2" />
          <line x1="35" y1="22" x2="35" y2="198" stroke="#c4b5fd" strokeWidth="1.2" />
          <line x1="45" y1="22" x2="45" y2="198" stroke="#c4b5fd" strokeWidth="1.2" />
          <rect x="8" y="202" width="54" height="10" rx="2" fill="#c4b5fd" />
        </svg>
        <svg width="110" height="150" viewBox="0 0 110 150" style={{ position: 'absolute', top: '26px', right: '2%', opacity: 0.22 }}>
          <path d="M58,145 Q64,88 52,44" stroke="#48e5c2" strokeWidth="3.5" fill="none" />
          <path d="M52,44 Q24,32 8,54 M52,44 Q26,18 14,22 M52,44 Q80,26 102,44 M52,44 Q78,52 94,72" stroke="#48e5c2" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </svg>

        {/* Checkered Vaporwave Horizon Floor */}
        <svg width="100%" height="84" viewBox="0 0 1200 84" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.18 }}>
          <line x1="0" y1="12" x2="1200" y2="12" stroke="#48e5c2" strokeWidth="1.2" />
          <line x1="0" y1="30" x2="1200" y2="30" stroke="#ff7597" strokeWidth="1" />
          <line x1="0" y1="54" x2="1200" y2="54" stroke="#48e5c2" strokeWidth="1.2" />
          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(n => (
            <line key={n} x1={600 + n * 58} y1="12" x2={600 + n * 165} y2="84" stroke="#c4b5fd" strokeWidth="1" />
          ))}
        </svg>

        <div style={{ position: 'absolute', top: '12px', left: '18px', fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700, color: '#48e5c2', opacity: 0.52, letterSpacing: '0.08em' }}>
          PLAY ▶ SP
        </div>
        <div style={{ position: 'absolute', bottom: '18px', left: '18px', fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 700, color: '#ff7597', opacity: 0.52 }}>
          <span style={{ animation: anim('pixelPulse 1.8s infinite') }}>●</span> VHS HI-FI
        </div>
      </div>
    );
  }

  if (scene === 'synthwave-horizon') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        <div
          style={{
            position: 'absolute',
            top: '5%',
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
        {/* Jagged Wireframe Mountain Peaks Seated on the Horizon */}
        <svg
          width="100%"
          height="130"
          viewBox="0 0 1200 130"
          preserveAspectRatio="none"
          style={{ position: 'absolute', top: 'calc(60% - 128px)', left: 0, opacity: 0.34 }}
        >
          <polygon
            points="0,130 95,46 185,96 290,26 410,104 510,58 615,112 715,44 835,98 945,24 1065,92 1145,52 1200,130"
            fill="rgba(19, 4, 48, 0.65)"
            stroke="#00f5d4"
            strokeWidth="1.6"
          />
          <polyline
            points="95,46 145,130 290,26 355,130 715,44 785,130 945,24 1015,130"
            fill="none"
            stroke="#ff2a85"
            strokeWidth="1.1"
            opacity="0.7"
          />
        </svg>
      </div>
    );
  }

  if (scene === 'obsidian-deco') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Great Gatsby Sunburst Rays */}
        <svg width="100%" height="240" viewBox="0 0 1200 240" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0, opacity: 0.14 }}>
          {[-75, -58, -42, -26, -12, 0, 12, 26, 42, 58, 75].map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={idx}
                x1="600"
                y1="0"
                x2={600 + Math.sin(rad) * 760}
                y2={Math.cos(rad) * 280}
                stroke="#d4af37"
                strokeWidth="1.2"
              />
            );
          })}
        </svg>

        {/* Rotating Deco Star */}
        <svg
          width="220"
          height="220"
          viewBox="0 0 200 200"
          style={{ position: 'absolute', top: '-40px', right: '-60px', opacity: 0.18, animation: anim('decoSpinSlow 70s linear infinite') }}
        >
          <circle cx="100" cy="100" r="88" stroke="#d4af37" strokeWidth="1.5" fill="none" strokeDasharray="6 6" />
          <polygon points="100,12 124,76 188,100 124,124 100,188 76,124 12,100 76,76" stroke="#d4af37" strokeWidth="1.5" fill="none" />
          <polygon points="100,32 118,82 168,100 118,118 100,168 82,118 32,100 82,82" stroke="#f7e6b2" strokeWidth="1" fill="none" />
        </svg>

        {/* Stepped Geometric Skyscraper Corner Arches */}
        <svg width="160" height="160" viewBox="0 0 160 160" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.22 }}>
          <path d="M10,160 L10,48 L36,48 L36,78 L66,78 L66,110 L102,110 L102,160" fill="none" stroke="#d4af37" strokeWidth="1.5" />
          <path d="M22,160 L22,68 L48,68 L48,96 L82,96 L82,160" fill="none" stroke="#f7e6b2" strokeWidth="1" />
        </svg>
        <svg width="160" height="160" viewBox="0 0 160 160" style={{ position: 'absolute', bottom: 0, right: 0, opacity: 0.22 }}>
          <path d="M150,160 L150,48 L124,48 L124,78 L94,78 L94,110 L58,110 L58,160" fill="none" stroke="#d4af37" strokeWidth="1.5" />
          <path d="M138,160 L138,68 L112,68 L112,96 L78,96 L78,160" fill="none" stroke="#f7e6b2" strokeWidth="1" />
        </svg>
      </div>
    );
  }

  if (scene === 'halloween-moonlit') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Harvest Moon + Silhouetted Bats */}
        <div
          style={{
            position: 'absolute',
            top: '20px',
            right: '7%',
            width: '92px',
            height: '92px',
            borderRadius: '50%',
            background: 'radial-gradient(circle at 38% 38%, rgba(254, 215, 170, 0.42), rgba(249, 115, 22, 0.18) 65%, transparent)',
            boxShadow: '0 0 48px rgba(249, 115, 22, 0.26)'
          }}
        />
        <svg width="130" height="75" viewBox="0 0 130 75" style={{ position: 'absolute', top: '28px', right: '11%', opacity: 0.34 }}>
          <path d="M22,26 Q32,14 40,24 Q48,14 58,26 Q44,24 40,31 Q36,24 22,26 Z" fill="#1e0836" />
          <path d="M84,48 Q91,39 97,46 Q103,39 110,48 Q100,46 97,52 Q94,46 84,48 Z" fill="#1e0836" />
        </svg>

        {/* Haunted Hilltop Silhouette with Crooked Victorian Manor & Dead Tree */}
        <svg width="100%" height="145" viewBox="0 0 1200 145" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.32 }}>
          <path d="M0,145 L0,112 Q240,74 490,112 Q820,86 1200,108 L1200,145 Z" fill="#140424" />
          {/* Crooked Manor (Lower-Left) */}
          <path d="M88,112 L88,68 L78,68 L108,42 L134,68 L124,68 L124,112 Z" fill="#140424" />
          <path d="M124,112 L124,52 L144,22 L162,52 L162,112 Z" fill="#140424" />
          <rect x="139" y="54" width="10" height="14" rx="2" fill="#f97316" opacity="0.85" />
          <rect x="100" y="76" width="9" height="12" fill="#fde047" opacity="0.7" />
          {/* Gnarled Dead Tree (Lower-Right) */}
          <path d="M1070,120 L1076,66 L1046,38 M1076,78 L1106,46 M1072,92 L1038,76" fill="none" stroke="#140424" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (scene === 'magical-girl-prism') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Flowing Pastel Silk Ribbon Sweeps */}
        <svg width="100%" height="260" viewBox="0 0 1200 260" preserveAspectRatio="none" style={{ position: 'absolute', top: '28%', left: 0, opacity: 0.16 }}>
          <path d="M0,140 C280,20 560,240 1200,80" fill="none" stroke="#f472b6" strokeWidth="8" />
          <path d="M0,175 C320,60 640,255 1200,120" fill="none" stroke="#facc15" strokeWidth="4" />
        </svg>

        {/* Crescent-Moon Celestial Rune Magic Circle */}
        <svg width="210" height="210" viewBox="0 0 200 200" style={{ position: 'absolute', top: '16px', right: '4%', opacity: 0.2 }}>
          <g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: anim('decoSpinSlow 42s linear infinite') }}>
            <circle cx="100" cy="100" r="82" fill="none" stroke="#f472b6" strokeWidth="1.6" strokeDasharray="5 5" />
            <circle cx="100" cy="100" r="64" fill="none" stroke="#c084fc" strokeWidth="1.2" />
            <polygon points="100,20 118,82 180,100 118,118 100,180 82,118 20,100 82,82" fill="none" stroke="#facc15" strokeWidth="1.8" />
          </g>
          <path d="M110,66 A28,28 0 1,0 126,118 A22,22 0 1,1 110,66 Z" fill="#facc15" opacity="0.7" />
        </svg>
      </div>
    );
  }

  if (scene === 'bakery-patisserie') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Scalloped Pastel Café Awning */}
        <svg width="100%" height="36" viewBox="0 0 1200 36" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0, opacity: 0.38 }}>
          {Array.from({ length: 20 }, (_, i) => (
            <path
              key={i}
              d={`M${i * 60},0 L${(i + 1) * 60},0 L${(i + 1) * 60},22 Q${i * 60 + 30},36 ${i * 60},22 Z`}
              fill={i % 2 === 0 ? '#fb7185' : '#fff1f2'}
            />
          ))}
        </svg>
        {/* Lace Doily Corner Medallions */}
        <svg width="140" height="140" viewBox="0 0 140 140" style={{ position: 'absolute', bottom: '-32px', left: '-32px', opacity: 0.22 }}>
          <circle cx="70" cy="70" r="56" fill="none" stroke="#fb7185" strokeWidth="2" strokeDasharray="4 5" />
          <circle cx="70" cy="70" r="42" fill="none" stroke="#f43f5e" strokeWidth="1.2" strokeDasharray="2 4" />
        </svg>
        {/* Steaming Bakery Teacup Silhouette (Bottom-Right) */}
        <svg width="96" height="84" viewBox="0 0 96 84" style={{ position: 'absolute', bottom: '12px', right: '2.5%', opacity: 0.24 }}>
          <ellipse cx="44" cy="72" rx="34" ry="5" fill="#fb7185" />
          <path d="M22,40 L66,40 Q62,70 44,70 Q26,70 22,40 Z" fill="#fda4af" stroke="#e11d48" strokeWidth="1.6" />
          <path d="M64,45 C76,44 76,60 61,59" fill="none" stroke="#e11d48" strokeWidth="2" />
          <path d="M36,32 Q32,22 38,14 M50,30 Q46,20 52,12" fill="none" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (scene === 'cat-cafe-cozy') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Swaying Yarn Ball */}
        <div style={{ position: 'absolute', top: '0', left: '3%', opacity: 0.55, transformOrigin: 'top center', animation: anim('lanternSway 4.8s ease-in-out infinite') }}>
          <svg width="28" height="62" viewBox="0 0 28 62">
            <line x1="14" y1="0" x2="14" y2="38" stroke="#f472b6" strokeWidth="1.6" />
            <circle cx="14" cy="46" r="10" fill="#fda4af" stroke="#f43f5e" strokeWidth="1.5" />
            <path d="M7,43 Q14,47 21,43 M7,49 Q14,45 21,49" fill="none" stroke="#fff1f2" strokeWidth="1.2" />
          </svg>
        </div>

        {/* Sunny Windowsill & Curled Sleeping Cat Silhouette (Bottom-Left) */}
        <svg width="160" height="96" viewBox="0 0 160 96" style={{ position: 'absolute', bottom: 0, left: '12px', opacity: 0.28 }}>
          <rect x="4" y="76" width="148" height="12" rx="4" fill="#b45309" opacity="0.55" />
          <path d="M36,76 C30,48 56,34 86,38 C108,42 122,58 118,76 Z" fill="#9a3412" />
          <circle cx="52" cy="52" r="14" fill="#9a3412" />
          <polygon points="41,44 45,28 54,40" fill="#9a3412" />
          <polygon points="54,40 62,28 64,44" fill="#9a3412" />
          <path
            d="M114,72 Q138,72 142,56"
            fill="none"
            stroke="#9a3412"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ transformOrigin: '114px 72px', animation: anim('catTailSway 3.8s ease-in-out infinite') }}
          />
        </svg>

        {/* Faint Climbing Paw-Print Trail (Right Margin) */}
        <svg width="48" height="220" viewBox="0 0 48 220" style={{ position: 'absolute', bottom: '12%', right: '1.5%', opacity: 0.16 }}>
          {[
            { x: 18, y: 184, r: -14 },
            { x: 30, y: 132, r: 8 },
            { x: 16, y: 80, r: -10 },
            { x: 28, y: 28, r: 12 }
          ].map((p, idx) => (
            <g key={idx} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`} fill="#f43f5e">
              <ellipse cx="0" cy="4" rx="5.5" ry="4.5" />
              <circle cx="-6" cy="-3" r="2.1" />
              <circle cx="-2" cy="-6" r="2.1" />
              <circle cx="3" cy="-6" r="2.1" />
              <circle cx="6.5" cy="-2.5" r="2.1" />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (scene === 'deep-space-warp') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Layered Violet/Cyan Nebula Clouds */}
        <div style={{ position: 'absolute', top: '8%', left: '-6%', width: '420px', height: '260px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(99, 102, 241, 0.16), transparent 68%)', filter: 'blur(26px)' }} />
        <div style={{ position: 'absolute', bottom: '8%', right: '12%', width: '360px', height: '240px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(56, 189, 248, 0.14), transparent 70%)', filter: 'blur(24px)' }} />

        {/* Grand Ringed Gas Planet Horizon (Upper-Right) */}
        <svg width="240" height="170" viewBox="0 0 240 170" style={{ position: 'absolute', top: '14px', right: '2%', opacity: 0.3 }}>
          <defs>
            <radialGradient id="planetGrad" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="60%" stopColor="#312e81" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <ellipse cx="120" cy="85" rx="96" ry="22" transform="rotate(-18 120 85)" fill="none" stroke="#38bdf8" strokeWidth="3.5" opacity="0.65" />
          <circle cx="120" cy="85" r="44" fill="url(#planetGrad)" />
          <path d="M32,114 A96,22 -18 0,0 208,56" fill="none" stroke="#7dd3fc" strokeWidth="3" />
        </svg>

        {/* Distant Orbital Ring Station Silhouette (Bottom-Left) */}
        <svg width="110" height="80" viewBox="0 0 110 80" style={{ position: 'absolute', bottom: '14%', left: '4%', opacity: 0.2 }}>
          <circle cx="55" cy="40" r="24" fill="none" stroke="#93c5fd" strokeWidth="2" />
          <line x1="24" y1="40" x2="86" y2="40" stroke="#93c5fd" strokeWidth="1.5" />
          <circle cx="55" cy="40" r="6" fill="#38bdf8" />
        </svg>

        {!reducedMotion && (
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
        )}
      </div>
    );
  }

  if (scene === 'pixel-arcade-invaders') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Faint Retro HI-SCORE Arcade HUD Watermark */}
        <div style={{ position: 'absolute', top: '12px', right: '18px', fontFamily: 'monospace', fontSize: '0.72rem', fontWeight: 700, color: '#facc15', opacity: 0.34, letterSpacing: '0.1em' }}>
          1UP 004200 &nbsp; HI-SCORE 999990
        </div>

        {/* 8-Bit Stepped Pixel Horizon */}
        <svg width="100%" height="90" viewBox="0 0 1200 90" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.3 }}>
          <path
            d="M0,90 L0,60 L60,60 L60,40 L120,40 L120,25 L160,25 L160,50 L240,50 L240,70 L320,70 L320,45 L390,45 L390,65 L480,65 L480,75 L740,75 L740,55 L820,55 L820,30 L880,30 L880,55 L960,55 L960,38 L1040,38 L1040,62 L1120,62 L1120,44 L1200,44 L1200,90 Z"
            fill="#070214"
            stroke="#ff007f"
            strokeWidth="2"
          />
        </svg>

        <svg width="44" height="32" viewBox="0 0 11 8" style={{ position: 'absolute', top: '20px', left: '3%', opacity: 0.3, animation: anim('pixelPulse 2.2s steps(2, start) infinite') }}>
          <path d="M2,0 h1 v1 h-1 z M8,0 h1 v1 h-1 z M3,1 h1 v1 h-1 z M7,1 h1 v1 h-1 z M2,2 h7 v1 h-7 z M1,3 h2 v1 h-2 z M4,3 h3 v1 h-3 z M8,3 h2 v1 h-2 z M0,4 h11 v1 h-11 z M0,5 h1 v2 h-1 z M2,5 h7 v1 h-7 z M10,5 h1 v2 h-1 z M2,6 h1 v1 h-1 z M8,6 h1 v1 h-1 z M3,7 h2 v1 h-2 z M6,7 h2 v1 h-2 z" fill="#00ffcc" />
        </svg>
        <svg width="38" height="28" viewBox="0 0 11 8" style={{ position: 'absolute', bottom: '12%', left: '4%', opacity: 0.28, animation: anim('pixelPulse 2.6s steps(2, start) infinite 0.8s') }}>
          <path d="M2,0 h1 v1 h-1 z M8,0 h1 v1 h-1 z M3,1 h1 v1 h-1 z M7,1 h1 v1 h-1 z M2,2 h7 v1 h-7 z M1,3 h2 v1 h-2 z M4,3 h3 v1 h-3 z M8,3 h2 v1 h-2 z M0,4 h11 v1 h-11 z M0,5 h1 v2 h-1 z M2,5 h7 v1 h-7 z M10,5 h1 v2 h-1 z M2,6 h1 v1 h-1 z M8,6 h1 v1 h-1 z M3,7 h2 v1 h-2 z M6,7 h2 v1 h-2 z" fill="#ff007f" />
        </svg>
      </div>
    );
  }

  /* -------- NEW SCENIC BACKGROUNDS FOR ALL REMAINING 19 THEMES -------- */

  if (scene === 'autumn-breeze') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Maple Branch Reaching in From Upper-Right */}
        <svg width="210" height="170" viewBox="0 0 210 170" style={{ position: 'absolute', top: '-4px', right: '-8px', opacity: 0.22, transformOrigin: 'top right', animation: anim('palmSway 7s ease-in-out infinite') }}>
          <path d="M206,12 Q142,44 68,84 M148,42 L126,18 M112,62 L84,48" fill="none" stroke="#9a3412" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="62,84 52,72 60,64 70,74" fill="#ea580c" />
          <polygon points="124,18 112,8 124,2 134,12" fill="#f59e0b" />
          <polygon points="82,48 68,40 76,30 88,38" fill="#dc2626" />
        </svg>
        {/* Layered Rolling Autumn Hills & Woodland Horizon */}
        <svg width="100%" height="125" viewBox="0 0 1200 125" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.26 }}>
          <path d="M0,125 L0,78 Q260,34 560,74 T1200,58 L1200,125 Z" fill="#7c2d12" />
          <path d="M0,125 L0,94 Q380,58 760,92 T1200,82 L1200,125 Z" fill="#431407" />
          {[56, 92, 134, 1080, 1124, 1160].map((tx, i) => (
            <polygon key={i} points={`${tx},92 ${tx - 14},120 ${tx + 14},120`} fill="#2a0d04" />
          ))}
        </svg>
      </div>
    );
  }

  if (scene === 'spring-blossom') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Cherry Blossom (Sakura) Branches Top-Left & Top-Right */}
        <svg width="240" height="170" viewBox="0 0 240 170" style={{ position: 'absolute', top: '-4px', left: '-6px', opacity: 0.28, transformOrigin: 'top left', animation: anim('palmSway 7.5s ease-in-out infinite') }}>
          <path d="M0,24 Q74,56 178,76 M94,54 L126,30 M132,68 L162,102" fill="none" stroke="#9d174d" strokeWidth="3.5" strokeLinecap="round" />
          {[{ x: 64, y: 48 }, { x: 126, y: 30 }, { x: 178, y: 76 }, { x: 162, y: 102 }].map((b, i) => (
            <g key={i}>
              <circle cx={b.x} cy={b.y} r="7" fill="#fbcfe8" />
              <circle cx={b.x - 5} cy={b.y - 4} r="5" fill="#f9a8d4" />
              <circle cx={b.x + 5} cy={b.y - 3} r="5" fill="#f472b6" />
              <circle cx={b.x} cy={b.y} r="2.2" fill="#fde047" />
            </g>
          ))}
        </svg>
        <svg width="210" height="150" viewBox="0 0 210 150" style={{ position: 'absolute', top: '-4px', right: '-6px', opacity: 0.24, transformOrigin: 'top right', animation: anim('palmSway 8s ease-in-out infinite -3s') }}>
          <path d="M210,18 Q138,48 56,64 M120,48 L96,24" fill="none" stroke="#9d174d" strokeWidth="3" strokeLinecap="round" />
          <circle cx="56" cy="64" r="8" fill="#fbcfe8" />
          <circle cx="96" cy="24" r="6.5" fill="#f9a8d4" />
          <circle cx="144" cy="44" r="6" fill="#f472b6" />
        </svg>
        {/* Soft Pastel Meadow Hills */}
        <svg width="100%" height="96" viewBox="0 0 1200 96" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.2 }}>
          <path d="M0,96 L0,56 Q340,22 720,60 T1200,48 L1200,96 Z" fill="#f9a8d4" />
        </svg>
      </div>
    );
  }

  if (scene === 'summer-tide') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Warm Tropical Sun & Concentric Halo */}
        <div
          style={{
            position: 'absolute',
            top: '20px',
            right: '8%',
            width: '124px',
            height: '124px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(253, 224, 71, 0.42), rgba(251, 146, 60, 0.16) 62%, transparent)'
          }}
        />
        {/* Tropical Palm Frond Silhouettes Top-Left & Top-Right */}
        <svg width="200" height="190" viewBox="0 0 200 190" style={{ position: 'absolute', top: '-8px', left: '-10px', opacity: 0.28, transformOrigin: 'top left', animation: anim('palmSway 6.5s ease-in-out infinite') }}>
          <path d="M6,10 C62,18 118,44 160,84 C106,76 54,54 6,10 Z" fill="#0d9488" />
          <path d="M6,12 C48,46 82,92 86,148 C48,122 22,74 6,12 Z" fill="#0f766e" />
          <path d="M12,6 C78,4 140,14 186,38 C132,46 72,38 12,6 Z" fill="#14b8a6" />
        </svg>
        <svg width="190" height="180" viewBox="0 0 190 180" style={{ position: 'absolute', top: '-8px', right: '-10px', opacity: 0.26, transformOrigin: 'top right', animation: anim('palmSway 7.2s ease-in-out infinite -2s') }}>
          <path d="M184,10 C128,18 76,44 36,84 C88,76 138,54 184,10 Z" fill="#0d9488" />
          <path d="M184,12 C142,46 110,92 104,144 C142,118 168,72 184,12 Z" fill="#0f766e" />
        </svg>
        {/* Distant Island Cove Horizon */}
        <svg width="100%" height="96" viewBox="0 0 1200 96" preserveAspectRatio="none" style={{ position: 'absolute', bottom: '32px', left: 0, opacity: 0.2 }}>
          <path d="M0,96 Q120,42 260,96 M940,96 Q1080,38 1200,82 L1200,96 Z" fill="#064e3b" />
        </svg>
      </div>
    );
  }

  if (scene === 'winter-aurora') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Upper-Corner Snowflake Filigree Medallions */}
        <svg width="140" height="140" viewBox="0 0 140 140" style={{ position: 'absolute', top: '14px', left: '2%', opacity: 0.16, animation: anim('decoSpinSlow 85s linear infinite') }}>
          <circle cx="70" cy="70" r="54" fill="none" stroke="#bae6fd" strokeWidth="1" strokeDasharray="3 5" />
          {[0, 60, 120].map(deg => (
            <line key={deg} x1="70" y1="16" x2="70" y2="124" transform={`rotate(${deg} 70 70)`} stroke="#e0f2fe" strokeWidth="1.4" />
          ))}
        </svg>
        <svg width="110" height="110" viewBox="0 0 140 140" style={{ position: 'absolute', top: '18px', right: '3%', opacity: 0.14, animation: anim('decoSpinSlow 95s linear infinite reverse') }}>
          {[0, 60, 120].map(deg => (
            <line key={deg} x1="70" y1="20" x2="70" y2="120" transform={`rotate(${deg} 70 70)`} stroke="#bae6fd" strokeWidth="1.4" />
          ))}
        </svg>
        {/* Snow-Capped Alpine Peaks & Evergreen Pine Treeline */}
        <svg width="100%" height="145" viewBox="0 0 1200 145" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.3 }}>
          <polygon points="0,145 140,42 290,114 440,36 620,118 790,46 960,112 1100,38 1200,92 1200,145" fill="#0f294a" />
          <polygon points="140,42 110,68 142,60 172,72" fill="#e0f2fe" opacity="0.6" />
          <polygon points="440,36 408,64 442,56 474,68" fill="#e0f2fe" opacity="0.6" />
          <polygon points="1100,38 1068,66 1100,58 1134,70" fill="#e0f2fe" opacity="0.6" />
          <path d="M0,145 L0,116 L18,96 L34,116 L54,94 L72,118 L1200,118 L1200,145 Z" fill="#081a33" />
        </svg>
      </div>
    );
  }

  if (scene === 'fireworks-sky') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Midnight City Skyline Silhouette + Glowing Windows & Suspension Bridge */}
        <svg width="100%" height="120" viewBox="0 0 1200 120" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.34 }}>
          <path d="M480,104 L510,56 L516,104 M720,104 L744,56 L750,104" stroke="#1e293b" strokeWidth="4" fill="none" />
          <path d="M400,102 Q513,56 628,96 Q744,56 850,102" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.55" />
          <path
            d="M0,120 L0,64 L48,64 L48,32 L98,32 L98,74 L144,74 L144,18 L194,18 L194,80 L254,80 L254,48 L306,48 L306,86 L410,86 L410,98 L850,98 L850,42 L910,42 L910,72 L960,72 L960,22 L1018,22 L1018,64 L1076,64 L1076,38 L1132,38 L1132,72 L1200,72 L1200,120 Z"
            fill="#020617"
          />
          {[
            [62, 46, '#facc15'],
            [78, 58, '#38bdf8'],
            [160, 32, '#facc15'],
            [176, 48, '#facc15'],
            [868, 56, '#38bdf8'],
            [978, 36, '#facc15'],
            [996, 52, '#ec4899'],
            [1092, 50, '#facc15']
          ].map(([wx, wy, wc], i) => (
            <rect key={i} x={wx as number} y={wy as number} width="5" height="6" fill={wc as string} opacity="0.85" />
          ))}
        </svg>
      </div>
    );
  }

  if (scene === 'cyberpunk-rain') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Sprawling Megacity Skyline Silhouette */}
        <svg width="100%" height="135" viewBox="0 0 1200 135" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.34 }}>
          <path
            d="M0,135 L0,72 L52,72 L52,24 L108,24 L108,68 L156,68 L156,14 L214,14 L214,82 L292,82 L292,48 L348,48 L348,96 L840,96 L840,54 L902,54 L902,16 L958,16 L958,70 L1012,70 L1012,34 L1074,34 L1074,78 L1132,78 L1132,44 L1200,44 L1200,135 Z"
            fill="#06020d"
          />
          <line x1="185" y1="14" x2="185" y2="0" stroke="#00f3ff" strokeWidth="2" />
          <line x1="930" y1="16" x2="930" y2="2" stroke="#ff007f" strokeWidth="2" />
          <rect x="66" y="42" width="6" height="32" fill="#00f3ff" opacity="0.7" />
          <rect x="1030" y="48" width="8" height="24" fill="#ff007f" opacity="0.7" />
          <rect x="920" y="34" width="20" height="4" fill="#00f3ff" opacity="0.8" />
        </svg>
      </div>
    );
  }

  if (scene === 'valentines-bokeh') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Soft Candlelit Ruby Halo Glow */}
        <div style={{ position: 'absolute', bottom: '-40px', left: '50%', transform: 'translateX(-50%)', width: '540px', height: '160px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(244, 63, 94, 0.2), transparent 70%)', animation: anim('curtainBreathe 7s ease-in-out infinite') }} />
        {/* Climbing Rose-Vine Margin Silhouettes */}
        <svg width="120" height="260" viewBox="0 0 120 260" style={{ position: 'absolute', top: '8%', left: 0, opacity: 0.22 }}>
          <path d="M12,0 Q42,68 18,136 Q48,196 14,256" fill="none" stroke="#fb7185" strokeWidth="2" />
          <circle cx="32" cy="54" r="8" fill="#f43f5e" />
          <circle cx="34" cy="176" r="9" fill="#fb7185" />
          <path d="M22,94 Q40,86 38,104 Z" fill="#fda4af" />
        </svg>
        <svg width="120" height="260" viewBox="0 0 120 260" style={{ position: 'absolute', bottom: '6%', right: 0, opacity: 0.22 }}>
          <path d="M108,260 Q78,192 102,124 Q72,64 106,4" fill="none" stroke="#fb7185" strokeWidth="2" />
          <circle cx="88" cy="204" r="8.5" fill="#f43f5e" />
          <circle cx="86" cy="84" r="8" fill="#fb7185" />
        </svg>
      </div>
    );
  }

  if (scene === 'glassmorphism-prisms') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Iridescent Blurred Glow Orbs Behind Glass Panels */}
        <div style={{ position: 'absolute', top: '-40px', left: '4%', width: '280px', height: '280px', borderRadius: '50%', background: 'rgba(129, 140, 248, 0.22)', filter: 'blur(55px)', animation: anim('curtainBreathe 8s ease-in-out infinite') }} />
        <div style={{ position: 'absolute', bottom: '-50px', right: '6%', width: '310px', height: '310px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.18)', filter: 'blur(58px)', animation: anim('curtainBreathe 9s ease-in-out infinite -4s') }} />
        {/* Isometric Glass Prism Wireframes */}
        <svg width="180" height="180" viewBox="0 0 180 180" style={{ position: 'absolute', top: '24px', right: '3%', opacity: 0.22 }}>
          <polygon points="90,14 156,52 156,128 90,166 24,128 24,52" fill="none" stroke="#818cf8" strokeWidth="1.5" />
          <polyline points="24,52 90,90 156,52 M90,90 90,166" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
        </svg>
        <svg width="150" height="150" viewBox="0 0 150 150" style={{ position: 'absolute', bottom: '18px', left: '3%', opacity: 0.18 }}>
          <polygon points="75,18 134,118 16,118" fill="none" stroke="#a78bfa" strokeWidth="1.4" />
          <line x1="75" y1="18" x2="75" y2="118" stroke="#38bdf8" strokeWidth="1" />
        </svg>
      </div>
    );
  }

  if (scene === 'nordic-editorial') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Editorial Registration Crop Marks & Hairline Frame */}
        <div style={{ position: 'absolute', inset: '22px', border: '1px solid rgba(194, 65, 12, 0.14)' }} />
        <div style={{ position: 'absolute', top: '14px', left: '14px', width: '16px', height: '16px', borderTop: '1.5px solid rgba(194,65,12,0.3)', borderLeft: '1.5px solid rgba(194,65,12,0.3)' }} />
        <div style={{ position: 'absolute', bottom: '14px', right: '14px', width: '16px', height: '16px', borderBottom: '1.5px solid rgba(194,65,12,0.3)', borderRight: '1.5px solid rgba(194,65,12,0.3)' }} />
        {/* Delicate Botanical Eucalyptus Stem Illustration (Right Margin) */}
        <svg width="140" height="240" viewBox="0 0 140 240" style={{ position: 'absolute', bottom: '14px', right: '2%', opacity: 0.18 }}>
          <path d="M68,234 Q58,136 86,24" fill="none" stroke="#c2410c" strokeWidth="1.8" />
          <ellipse cx="48" cy="182" rx="14" ry="8" transform="rotate(-24 48 182)" fill="none" stroke="#78716c" strokeWidth="1.4" />
          <ellipse cx="88" cy="154" rx="14" ry="8" transform="rotate(22 88 154)" fill="none" stroke="#78716c" strokeWidth="1.4" />
          <ellipse cx="52" cy="116" rx="13" ry="7.5" transform="rotate(-28 52 116)" fill="none" stroke="#c2410c" strokeWidth="1.4" />
          <ellipse cx="94" cy="86" rx="12" ry="7" transform="rotate(24 94 86)" fill="none" stroke="#78716c" strokeWidth="1.4" />
          <ellipse cx="64" cy="54" rx="10" ry="6" transform="rotate(-18 64 54)" fill="none" stroke="#c2410c" strokeWidth="1.4" />
        </svg>
      </div>
    );
  }

  if (scene === 'discord-pulse') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Faint Esports Hex-Mesh Grid Corner Watermark */}
        <svg width="200" height="180" viewBox="0 0 200 180" style={{ position: 'absolute', top: '12px', left: '1.5%', opacity: 0.15 }}>
          <polygon points="36,18 64,18 78,42 64,66 36,66 22,42" fill="none" stroke="#5865f2" strokeWidth="1.5" />
          <polygon points="78,42 106,42 120,66 106,90 78,90 64,66" fill="none" stroke="#22c55e" strokeWidth="1.4" />
          <polygon points="36,66 64,66 78,90 64,114 36,114 22,90" fill="none" stroke="#5865f2" strokeWidth="1.2" />
        </svg>
        {/* Subtle Headset Line Silhouette (Upper-Right) */}
        <svg width="110" height="110" viewBox="0 0 110 110" style={{ position: 'absolute', top: '20px', right: '2%', opacity: 0.15 }}>
          <path d="M22,64 A33,33 0 0,1 88,64" fill="none" stroke="#5865f2" strokeWidth="3.5" />
          <rect x="16" y="58" width="12" height="24" rx="5" fill="#5865f2" />
          <rect x="82" y="58" width="12" height="24" rx="5" fill="#22c55e" />
        </svg>
      </div>
    );
  }

  if (scene === 'liquid-glass-caustics') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Flowing Liquid-Chrome Ribbons & Optical Lens Refraction Rings */}
        <svg width="100%" height="100%" viewBox="0 0 1200 720" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, opacity: 0.24 }}>
          <path d="M0,160 C320,60 640,290 1200,120" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.55" />
          <path d="M0,560 C380,450 760,640 1200,500" fill="none" stroke="#c084fc" strokeWidth="2.5" opacity="0.5" />
          <circle cx="136" cy="176" r="88" fill="none" stroke="#e0f2fe" strokeWidth="1.8" opacity="0.45" />
          <circle cx="136" cy="176" r="64" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.45" />
          <circle cx="1050" cy="540" r="102" fill="none" stroke="#c084fc" strokeWidth="1.8" opacity="0.45" />
        </svg>
      </div>
    );
  }

  if (scene === 'material-shapes') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Material You Organic Scalloped Flower Blob & Expressive Pill Shapes */}
        <svg width="210" height="210" viewBox="0 0 200 200" style={{ position: 'absolute', top: '-26px', right: '-26px', opacity: 0.22 }}>
          <g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: anim('decoSpinSlow 65s linear infinite') }}>
            <path d="M100,18 C122,18 134,38 154,46 C174,54 182,78 176,100 C182,122 174,146 154,154 C134,162 122,182 100,182 C78,182 66,162 46,154 C26,146 18,122 24,100 C18,78 26,54 46,46 C66,38 78,18 100,18 Z" fill="none" stroke="#d0bcff" strokeWidth="3" />
          </g>
        </svg>
        <div style={{ position: 'absolute', bottom: '28px', left: '-28px', width: '160px', height: '84px', borderRadius: '999px', transform: 'rotate(-18deg)', border: '2.5px solid rgba(168, 199, 250, 0.25)', background: 'rgba(208, 188, 255, 0.08)' }} />
      </div>
    );
  }

  if (scene === 'pastel-y2k') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Y2K Chrome-Outline Butterfly Silhouettes & Sparkle Clusters */}
        <svg width="110" height="90" viewBox="0 0 110 90" style={{ position: 'absolute', top: '24px', left: '2.5%', opacity: 0.26, animation: anim('curtainBreathe 6s ease-in-out infinite') }}>
          <path d="M55,44 C32,12 8,24 24,48 C10,58 28,78 55,54 C82,78 100,58 86,48 C102,24 78,12 55,44 Z" fill="rgba(244, 114, 182, 0.22)" stroke="#ec4899" strokeWidth="2" />
          <line x1="55" y1="30" x2="55" y2="62" stroke="#ec4899" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <svg width="130" height="130" viewBox="0 0 130 130" style={{ position: 'absolute', bottom: '18px', right: '2.5%', opacity: 0.24 }}>
          <circle cx="76" cy="74" r="34" fill="none" stroke="#f472b6" strokeWidth="1.5" />
          <circle cx="38" cy="48" r="18" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
          <polygon points="88,26 92,36 102,40 92,44 88,54 84,44 74,40 84,36" fill="#ec4899" />
        </svg>
      </div>
    );
  }

  if (scene === 'win11-mica-waves') {
    return (
      <div style={SCENE_LAYER_STYLE}>
        {/* Fluent OS Folded Silk-Petal Bloom Centerpiece Watermark */}
        <svg width="340" height="340" viewBox="0 0 340 340" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', opacity: 0.22 }}>
          <defs>
            <radialGradient id="fluentBloomG" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#6366f1" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d="M170,24 C236,36 296,92 312,170 C244,192 192,148 170,24 Z" fill="url(#fluentBloomG)" />
          <path d="M312,170 C296,244 236,298 170,314 C146,248 188,188 312,170 Z" fill="url(#fluentBloomG)" opacity="0.82" />
          <path d="M170,314 C96,298 42,244 28,170 C94,148 150,192 170,314 Z" fill="url(#fluentBloomG)" opacity="0.72" />
          <path d="M28,170 C42,96 96,38 170,24 C192,94 148,148 28,170 Z" fill="url(#fluentBloomG)" opacity="0.88" />
        </svg>
      </div>
    );
  }

  return null;
};
