import React, { useState, useEffect, useRef } from 'react';
import { playCyberpunkSparkBurst } from '../../utils/themeSoundEngine';

interface ThemeAnimationOverlayProps {
  theme: string;
  soundsEnabled?: boolean;
}

interface DriftParticle {
  icon: string;
  left: string;
  size: string;
  speed: string;
  delay: string;
}

interface PositionedIcon {
  icon: string;
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  opacity: number;
  size: string;
  anim: string;
}

const DRIFT_THEMES: Record<string, { direction: 'up' | 'down'; opacity: number; items: DriftParticle[] }> = {
  christmas: {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '❄️', left: '5%', size: '1.2rem', speed: '8s', delay: '-1s' },
      { icon: '✨', left: '18%', size: '1.5rem', speed: '11s', delay: '-4s' },
      { icon: '❄️', left: '32%', size: '1.4rem', speed: '9s', delay: '-2.5s' },
      { icon: '🎄', left: '48%', size: '1.6rem', speed: '12s', delay: '-5.5s' },
      { icon: '❄️', left: '62%', size: '1.3rem', speed: '7.8s', delay: '-3s' },
      { icon: '🎁', left: '76%', size: '1.5rem', speed: '10.5s', delay: '-1.5s' },
      { icon: '❄️', left: '90%', size: '1.4rem', speed: '8.5s', delay: '-6s' }
    ]
  },
  hanukkah: {
    direction: 'up',
    opacity: 0.45,
    items: [
      { icon: '🕎', left: '10%', size: '1.6rem', speed: '9s', delay: '0s' },
      { icon: '✨', left: '30%', size: '1.3rem', speed: '7s', delay: '-3s' },
      { icon: '✡️', left: '50%', size: '1.5rem', speed: '11s', delay: '-1.5s' },
      { icon: '🕎', left: '70%', size: '1.6rem', speed: '8.5s', delay: '-5s' },
      { icon: '✨', left: '88%', size: '1.4rem', speed: '10s', delay: '-2s' }
    ]
  },
  halloween: {
    direction: 'up',
    opacity: 0.42,
    items: [
      { icon: '🎃', left: '8%', size: '1.6rem', speed: '10s', delay: '0s' },
      { icon: '🦇', left: '26%', size: '1.4rem', speed: '7.5s', delay: '-2s' },
      { icon: '👻', left: '46%', size: '1.7rem', speed: '11s', delay: '-4s' },
      { icon: '🎃', left: '68%', size: '1.5rem', speed: '8.5s', delay: '-1s' },
      { icon: '🦇', left: '86%', size: '1.4rem', speed: '9.5s', delay: '-3.5s' }
    ]
  },
  spring: {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '🌸', left: '6%', size: '1.4rem', speed: '8s', delay: '-0.5s' },
      { icon: '🦋', left: '24%', size: '1.3rem', speed: '10s', delay: '-3s' },
      { icon: '🌸', left: '44%', size: '1.5rem', speed: '7.5s', delay: '-1.8s' },
      { icon: '🌱', left: '65%', size: '1.2rem', speed: '9s', delay: '-4.2s' },
      { icon: '🌸', left: '84%', size: '1.4rem', speed: '8.2s', delay: '-2.2s' }
    ]
  },
  summer: {
    direction: 'up',
    opacity: 0.38,
    items: [
      { icon: '☀️', left: '12%', size: '1.7rem', speed: '11s', delay: '0s' },
      { icon: '🌊', left: '34%', size: '1.4rem', speed: '8.5s', delay: '-2.5s' },
      { icon: '🏝️', left: '56%', size: '1.6rem', speed: '10s', delay: '-5s' },
      { icon: '☀️', left: '80%', size: '1.5rem', speed: '9s', delay: '-1.5s' }
    ]
  },
  autumn: {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '🍁', left: '8%', size: '1.5rem', speed: '7.5s', delay: '-1s' },
      { icon: '🍂', left: '28%', size: '1.4rem', speed: '9.5s', delay: '-3.5s' },
      { icon: '🌾', left: '48%', size: '1.3rem', speed: '8s', delay: '-0.2s' },
      { icon: '🍁', left: '68%', size: '1.6rem', speed: '10s', delay: '-4s' },
      { icon: '🍂', left: '88%', size: '1.4rem', speed: '8.5s', delay: '-2s' }
    ]
  },
  'liquid-glass': {
    direction: 'up',
    opacity: 0.35,
    items: [
      { icon: '💧', left: '10%', size: '1.5rem', speed: '9s', delay: '0s' },
      { icon: '✨', left: '35%', size: '1.3rem', speed: '7.5s', delay: '-2s' },
      { icon: '🔮', left: '60%', size: '1.6rem', speed: '11s', delay: '-4s' },
      { icon: '💧', left: '85%', size: '1.4rem', speed: '8.5s', delay: '-1s' }
    ]
  },
  coffee: {
    direction: 'up',
    opacity: 0.36,
    items: [
      { icon: '☕', left: '10%', size: '1.6rem', speed: '9s', delay: '0s' },
      { icon: '💨', left: '24%', size: '1.4rem', speed: '7s', delay: '-1.5s' },
      { icon: '🫘', left: '42%', size: '1.3rem', speed: '7.8s', delay: '-2.5s' },
      { icon: '🥐', left: '62%', size: '1.5rem', speed: '11s', delay: '-1s' },
      { icon: '💨', left: '84%', size: '1.45rem', speed: '8.2s', delay: '-3.5s' }
    ]
  },
  velvet: {
    direction: 'up',
    opacity: 0.42,
    items: [
      { icon: '🔮', left: '8%', size: '1.5rem', speed: '9s', delay: '0s' },
      { icon: '🌙', left: '30%', size: '1.7rem', speed: '12s', delay: '-3s' },
      { icon: '✨', left: '52%', size: '1.4rem', speed: '7.5s', delay: '-1.5s' },
      { icon: '🔮', left: '74%', size: '1.6rem', speed: '10s', delay: '-4.5s' },
      { icon: '🌙', left: '90%', size: '1.5rem', speed: '8.5s', delay: '-2s' }
    ]
  },
  pastel: {
    direction: 'up',
    opacity: 0.45,
    items: [
      { icon: '🎀', left: '12%', size: '1.5rem', speed: '8.5s', delay: '0s' },
      { icon: '💖', left: '34%', size: '1.4rem', speed: '10s', delay: '-2.5s' },
      { icon: '✨', left: '58%', size: '1.3rem', speed: '7.5s', delay: '-1s' },
      { icon: '🎀', left: '82%', size: '1.5rem', speed: '9s', delay: '-3.5s' }
    ]
  },
  'seasonal-winter': {
    direction: 'down',
    opacity: 0.45,
    items: [
      { icon: '❄️', left: '8%', size: '1.4rem', speed: '8.5s', delay: '-1s' },
      { icon: '🧊', left: '30%', size: '1.3rem', speed: '10s', delay: '-3.5s' },
      { icon: '❄️', left: '54%', size: '1.5rem', speed: '7.8s', delay: '-2s' },
      { icon: '✨', left: '76%', size: '1.4rem', speed: '9.2s', delay: '-4.8s' }
    ]
  }
};

const STATIC_ICON_THEMES: Record<string, PositionedIcon[]> = {
  win98: [
    { icon: '💻', top: '15%', left: '4%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 8s ease-in-out infinite' },
    { icon: '🗑️', top: '45%', right: '5%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 10s ease-in-out infinite 2s' },
    { icon: '🌐', bottom: '20%', left: '6%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 9s ease-in-out infinite 4s' },
    { icon: '☎️', top: '75%', right: '8%', opacity: 0.15, size: '2rem', anim: 'win9xIconFloat 11s ease-in-out infinite 1s' }
  ],
  win11: [
    { icon: '🪟', top: '12%', left: '5%', opacity: 0.2, size: '2.2rem', anim: 'win9xIconFloat 10s ease-in-out infinite' },
    { icon: '✨', top: '75%', right: '6%', opacity: 0.2, size: '2.2rem', anim: 'win9xIconFloat 12s ease-in-out infinite 2s' }
  ],
  discord: [
    { icon: '💬', top: '15%', right: '7%', opacity: 0.22, size: '2rem', anim: 'sparkleShimmer 4s ease-in-out infinite' },
    { icon: '🟢', bottom: '18%', left: '6%', opacity: 0.25, size: '1.8rem', anim: 'sparkleShimmer 3s ease-in-out infinite 1s' }
  ],
  'material-expressive': [
    { icon: '🎨', top: '10%', left: '8%', opacity: 0.25, size: '2.2rem', anim: 'sparkleShimmer 3.5s ease-in-out infinite' },
    { icon: '📱', bottom: '15%', right: '8%', opacity: 0.25, size: '2rem', anim: 'sparkleShimmer 4.5s ease-in-out infinite 1.5s' }
  ]
};

const MAGICAL_ITEMS = [
  { icon: '✨', top: '7%', left: '4%', opacity: 0.6, delay: '0s', scale: '1.3rem' },
  { icon: '🌙', top: '15%', left: '88%', opacity: 0.55, delay: '1.2s', scale: '1.7rem' },
  { icon: '🪄', top: '32%', left: '5%', opacity: 0.5, delay: '0.5s', scale: '1.5rem' },
  { icon: '🌸', top: '55%', left: '92%', opacity: 0.45, delay: '1.8s', scale: '1.4rem' },
  { icon: '💖', top: '74%', left: '3%', opacity: 0.5, delay: '0.8s', scale: '1.5rem' },
  { icon: '👑', top: '86%', left: '87%', opacity: 0.55, delay: '2.1s', scale: '1.6rem' },
  { icon: '🎀', top: '18%', left: '76%', opacity: 0.45, delay: '1.4s', scale: '1.4rem' },
  { icon: '🔮', top: '48%', left: '6%', opacity: 0.5, delay: '0.3s', scale: '1.5rem' },
  { icon: '⭐️', top: '82%', left: '12%', opacity: 0.6, delay: '1.6s', scale: '1.3rem' },
  { icon: '✨', top: '27%', left: '93%', opacity: 0.55, delay: '0.9s', scale: '1.4rem' },
  { icon: '🌸', top: '64%', left: '86%', opacity: 0.45, delay: '2.4s', scale: '1.5rem' },
  { icon: '💖', top: '42%', left: '91%', opacity: 0.5, delay: '1.1s', scale: '1.3rem' },
  { icon: '🌙', top: '92%', left: '72%', opacity: 0.55, delay: '0.2s', scale: '1.6rem' },
  { icon: '🪄', top: '6%', left: '22%', opacity: 0.5, delay: '1.7s', scale: '1.4rem' },
  { icon: '🎀', top: '94%', left: '38%', opacity: 0.45, delay: '0.6s', scale: '1.5rem' },
  { icon: '✨', top: '4%', left: '83%', opacity: 0.6, delay: '1.3s', scale: '1.4rem' }
];

const RETRO_ARCADE_ITEMS = [
  { icon: '👾', top: '8%', left: '3%', opacity: 0.45, delay: '0s' },
  { icon: '🪙', top: '18%', left: '88%', opacity: 0.4, delay: '0.4s' },
  { icon: '❤️', top: '35%', left: '2%', opacity: 0.45, delay: '1.2s' },
  { icon: '🕹️', top: '55%', left: '92%', opacity: 0.35, delay: '0.8s' },
  { icon: '🍄', top: '72%', left: '4%', opacity: 0.5, delay: '1.6s' },
  { icon: '⭐️', top: '88%', left: '89%', opacity: 0.45, delay: '0.2s' },
  { icon: '👾', top: '12%', left: '78%', opacity: 0.4, delay: '1.4s' },
  { icon: '🪙', top: '48%', left: '5%', opacity: 0.45, delay: '0.6s' },
  { icon: '🕹️', top: '82%', left: '12%', opacity: 0.35, delay: '1.8s' },
  { icon: '❤️', top: '25%', left: '94%', opacity: 0.45, delay: '0.3s' },
  { icon: '🍄', top: '65%', left: '87%', opacity: 0.4, delay: '1.1s' },
  { icon: '⭐️', top: '42%', left: '91%', opacity: 0.5, delay: '0.9s' },
  { icon: '👾', top: '92%', left: '75%', opacity: 0.4, delay: '1.5s' },
  { icon: '🪙', top: '5%', left: '18%', opacity: 0.35, delay: '0.7s' },
  { icon: '❤️', top: '95%', left: '32%', opacity: 0.4, delay: '1.3s' },
  { icon: '🕹️', top: '3%', left: '82%', opacity: 0.45, delay: '0.5s' }
];

const RISING_CATS = [
  { icon: '🐾', left: '8%', size: '1.4rem', speed: '7s', delay: '-1s' },
  { icon: '🐱', left: '22%', size: '1.8rem', speed: '9.5s', delay: '-4.2s' },
  { icon: '☕', left: '37%', size: '1.3rem', speed: '6.8s', delay: '-2.5s' },
  { icon: '🧁', left: '52%', size: '1.5rem', speed: '8.2s', delay: '-5.8s' },
  { icon: '🐈', left: '66%', size: '1.7rem', speed: '10.5s', delay: '-1.8s' },
  { icon: '🐾', left: '81%', size: '1.4rem', speed: '7.5s', delay: '-3.6s' },
  { icon: '🎀', left: '93%', size: '1.3rem', speed: '9s', delay: '-6.5s' },
  { icon: '🐱', left: '14%', size: '1.6rem', speed: '11s', delay: '-8s' },
  { icon: '☕', left: '46%', size: '1.5rem', speed: '8.6s', delay: '-0.5s' },
  { icon: '🐾', left: '74%', size: '1.8rem', speed: '7.8s', delay: '-4.8s' }
];

const AERO_BUBBLES = [
  { left: '10%', size: '36px', speed: '9s', delay: '0s' },
  { left: '28%', size: '24px', speed: '11.5s', delay: '-3s' },
  { left: '52%', size: '44px', speed: '10s', delay: '-1.5s' },
  { left: '74%', size: '28px', speed: '8.5s', delay: '-4.2s' },
  { left: '89%', size: '34px', speed: '12s', delay: '-2.2s' }
];

function normalizeThemeKey(raw?: string): string {
  const s = (raw || '').toLowerCase().trim().replace(/^theme-/, '');
  if (s === 'win95' || s === 'win9x') return 'win98';
  if (s === 'fluent-eleven') return 'win11';
  if (s === 'vibecord') return 'discord';
  return s;
}

export const ThemeAnimationOverlay: React.FC<ThemeAnimationOverlayProps> = ({ theme, soundsEnabled = true }) => {
  const [clickPaws, setClickPaws] = useState<{ id: number; x: number; y: number }[]>([]);
  const [clickCoins, setClickCoins] = useState<{ id: number; x: number; y: number }[]>([]);
  const [cyberSparks, setCyberSparks] = useState<{ id: number; top: string; left: string; particles: { vx: number; vy: number; size: number; color: string; delay: number; duration: number }[] }[]>([]);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const themeKey = normalizeThemeKey(theme);

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  };

  useEffect(() => {
    return () => {
      for (const t of timersRef.current) {
        clearTimeout(t);
      }
      timersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;
    let lastMousePos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    const handleWindowClick = (e: MouseEvent) => {
      lastMousePos = { x: e.clientX, y: e.clientY };

      if (themeKey === 'cat-cafe') {
        const newPaw = { id: Date.now() + Math.random(), x: e.clientX, y: e.clientY };
        setClickPaws(prev => [...prev.slice(-15), newPaw]);
        scheduleTimeout(() => setClickPaws(prev => prev.filter(p => p.id !== newPaw.id)), 1800);
      }
    };

    const handleThemeSound = (e: Event) => {
      const customEv = e as CustomEvent;
      if (customEv.detail?.sound === 'coin') {
        const posX = customEv.detail?.x !== undefined ? customEv.detail.x : lastMousePos.x;
        const posY = customEv.detail?.y !== undefined ? customEv.detail.y : lastMousePos.y;
        const newCoin = { id: Date.now() + Math.random(), x: posX, y: posY };
        setClickCoins(prev => [...prev.slice(-15), newCoin]);
        scheduleTimeout(() => setClickCoins(prev => prev.filter(c => c.id !== newCoin.id)), 1400);
      }
    };

    window.addEventListener('click', handleWindowClick);
    window.addEventListener('webnook-theme-sound', handleThemeSound);

    return () => {
      window.removeEventListener('click', handleWindowClick);
      window.removeEventListener('webnook-theme-sound', handleThemeSound);
    };
  }, [themeKey, prefersReducedMotion]);

  useEffect(() => {
    if (themeKey !== 'cyberpunk' || prefersReducedMotion) return;

    const triggerSparkShower = () => {
      if (document.hidden) return;
      const corners = [
        { top: '12%', left: '8%' },
        { top: '16%', left: '48%' },
        { top: '20%', left: '92%' },
        { top: '48%', left: '6%' },
        { top: '52%', left: '52%' },
        { top: '58%', left: '94%' },
        { top: '82%', left: '10%' },
        { top: '85%', left: '88%' }
      ];
      const chosen = corners[Math.floor(Math.random() * corners.length)];
      const colors = ['#ffe600', '#ffff33', '#ffd700', '#ffffff'];

      const particles = Array.from({ length: 32 }, () => ({
        vx: (Math.random() - 0.5) * 240,
        vy: 90 + Math.random() * 250,
        size: 2.5 + Math.random() * 4.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        delay: Math.random() * 0.25,
        duration: 1.1 + Math.random() * 0.5
      }));

      const newSpark = { id: Date.now() + Math.random(), ...chosen, particles };
      setCyberSparks(prev => [...prev.slice(-3), newSpark]);

      if (soundsEnabled) {
        playCyberpunkSparkBurst();
      }

      scheduleTimeout(() => {
        setCyberSparks(prev => prev.filter(s => s.id !== newSpark.id));
      }, 2200);
    };

    const interval = setInterval(triggerSparkShower, 9500);
    const initTimer = scheduleTimeout(triggerSparkShower, 1500);

    return () => {
      clearInterval(interval);
      clearTimeout(initTimer);
      timersRef.current.delete(initTimer);
    };
  }, [themeKey, soundsEnabled, prefersReducedMotion]);

  if (!theme || prefersReducedMotion) return null;

  if (themeKey === 'cyberpunk') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
        {cyberSparks.map(spark => (
          <div key={spark.id} style={{ position: 'absolute', top: spark.top, left: spark.left, pointerEvents: 'none' }}>
            <div
              style={{
                position: 'absolute',
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                background: '#ffffff',
                boxShadow: '0 0 20px #ffe600, 0 0 35px #ffff33',
                transform: 'translate(-50%, -50%)',
                animation: 'pawDropFade 0.45s ease-out forwards'
              }}
            />
            {spark.particles.map((p, pIdx) => (
              <div
                key={pIdx}
                style={{
                  position: 'absolute',
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  borderRadius: '50%',
                  backgroundColor: p.color,
                  boxShadow: `0 0 10px ${p.color}, 0 0 4px #ffffaa`,
                  transform: 'translate(-50%, -50%)',
                  '--vx': `${p.vx}px`,
                  '--vy': `${p.vy}px`,
                  animation: `cyberpunkSparkRain ${p.duration}s cubic-bezier(0.15, 0.75, 0.4, 1) ${p.delay}s forwards`
                } as React.CSSProperties}
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (themeKey === 'cat-cafe') {
    return (
      <>
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {RISING_CATS.map((cat, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                bottom: '-10%',
                left: cat.left,
                fontSize: cat.size,
                opacity: 0.38,
                animation: `floatUpDrift ${cat.speed} linear infinite`,
                animationDelay: cat.delay
              }}
            >
              {cat.icon}
            </div>
          ))}
        </div>
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickPaws.map(paw => (
            <div
              key={paw.id}
              style={{
                position: 'fixed',
                left: paw.x - 14,
                top: paw.y - 14,
                fontSize: '1.6rem',
                pointerEvents: 'none',
                animation: 'pawDropFade 1.8s ease-out forwards'
              }}
            >
              🐾
            </div>
          ))}
        </div>
      </>
    );
  }

  if (themeKey === 'cloud-dream') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {[...Array(8)].map((_, i) => {
          const width = 60 + (i % 4) * 22;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: `${4 + i * 11}%`,
                left: '-200px',
                opacity: 0.95,
                filter: 'drop-shadow(0 8px 18px rgba(2, 132, 199, 0.45))',
                animation: `cloudFloatRight ${20 + (i % 4) * 7}s linear infinite`,
                animationDelay: `-${i * 2.8}s`
              }}
            >
              <svg width={width} height={width * 0.55} viewBox="0 0 100 55" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M18 42 C8 42 3 32 12 25 C8 15 22 8 35 15 C42 6 62 6 68 15 C78 7 92 14 88 25 C96 32 92 42 80 42 Z"
                  fill="#ffffff"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                />
                <path d="M26 22 C32 16 42 16 48 22" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
                <path d="M52 19 C60 14 70 15 74 21" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
                <path d="M18 32 C25 28 32 30 36 34" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
          );
        })}
      </div>
    );
  }

  if (themeKey === 'pixel-arcade') {
    return (
      <>
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
          {RETRO_ARCADE_ITEMS.map((item, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: item.top,
                left: item.left,
                fontSize: i % 2 === 0 ? '1.6rem' : '1.3rem',
                opacity: item.opacity,
                animation: 'pixelPulse 2s steps(2, start) infinite',
                animationDelay: item.delay
              }}
            >
              {item.icon}
            </div>
          ))}
        </div>
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickCoins.map(coin => (
            <div
              key={coin.id}
              style={{
                position: 'fixed',
                left: coin.x - 14,
                top: coin.y - 14,
                fontSize: '1.6rem',
                pointerEvents: 'none',
                animation: 'marioCoinPop 1.4s cubic-bezier(0.25, 1, 0.5, 1) forwards'
              }}
            >
              🪙
            </div>
          ))}
        </div>
      </>
    );
  }

  if (themeKey === 'magical-girl') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {MAGICAL_ITEMS.map((item, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: item.top,
              left: item.left,
              fontSize: item.scale,
              opacity: item.opacity,
              animation: 'sparkleShimmer 2.8s ease-in-out infinite alternate',
              animationDelay: item.delay
            }}
          >
            {item.icon}
          </div>
        ))}
      </div>
    );
  }

  if (themeKey === 'frutiger-aero') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {AERO_BUBBLES.map((b, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              bottom: '-12%',
              left: b.left,
              width: b.size,
              height: b.size,
              borderRadius: '50%',
              background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.85), rgba(125,211,252,0.28) 60%, rgba(14,165,233,0.12))',
              border: '1px solid rgba(255,255,255,0.65)',
              boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.8), 0 4px 12px rgba(14,165,233,0.2)',
              opacity: 0.45,
              animation: `floatUpDrift ${b.speed} linear infinite`,
              animationDelay: b.delay
            }}
          />
        ))}
      </div>
    );
  }

  if (themeKey === 'synthwave') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            top: '8%',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '220px',
            height: '220px',
            borderRadius: '50%',
            background: 'linear-gradient(180deg, rgba(251,146,60,0.28) 0%, rgba(236,72,153,0.18) 65%, transparent 100%)',
            boxShadow: '0 0 60px rgba(236, 72, 153, 0.25)'
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '32%',
            backgroundImage:
              'linear-gradient(rgba(255, 42, 133, 0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 245, 212, 0.14) 1px, transparent 1px)',
            backgroundSize: '42px 26px',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)'
          }}
        />
      </div>
    );
  }

  if (themeKey === 'glassmorphism') {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            top: '-10%',
            left: '12%',
            width: '320px',
            height: '320px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.18), transparent 68%)',
            filter: 'blur(24px)',
            animation: 'win9xIconFloat 8s ease-in-out infinite'
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '5%',
            right: '10%',
            width: '280px',
            height: '280px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(56,189,248,0.14), transparent 68%)',
            filter: 'blur(24px)',
            animation: 'win9xIconFloat 10s ease-in-out infinite 2s'
          }}
        />
      </div>
    );
  }

  const staticIcons = STATIC_ICON_THEMES[themeKey];
  if (staticIcons) {
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {staticIcons.map((item, i) => (
          <div
            key={i}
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

  const driftCfg = DRIFT_THEMES[themeKey];
  if (driftCfg) {
    const isDown = driftCfg.direction === 'down';
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1, overflow: 'hidden' }}>
        {driftCfg.items.map((item, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              ...(isDown ? { top: '-10%' } : { bottom: '-10%' }),
              left: item.left,
              fontSize: item.size,
              opacity: driftCfg.opacity,
              animation: `floatUpDrift ${item.speed} linear infinite${isDown ? ' reverse' : ''}`,
              animationDelay: item.delay
            }}
          >
            {item.icon}
          </div>
        ))}
      </div>
    );
  }

  return null;
};
