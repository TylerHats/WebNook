import React, { useState, useEffect, useRef } from 'react';
import { playCyberpunkSparkBurst, playFireworkBurst, playThemeSound } from '../../utils/themeSoundEngine';
import { getThemeById } from '../../themes/registry';
import { EggSpecial, ThemeClickBurstConfig } from '../../themes/types';
import { ThemeAmbientCanvas } from './ThemeAmbientCanvas';
import { ThemeAmbientScenes } from './ThemeAmbientScenes';
import { ThemeCursorTrail } from './ThemeCursorTrail';

interface ThemeAnimationOverlayProps {
  theme: string;
  soundsEnabled?: boolean;
}

interface ClickBurstInstance {
  id: number;
  x: number;
  y: number;
  cfg: ThemeClickBurstConfig;
}

const SPARK_OFFSETS = [
  { dx: '-24px', dy: '-26px' },
  { dx: '26px', dy: '-22px' },
  { dx: '-30px', dy: '12px' },
  { dx: '28px', dy: '18px' },
  { dx: '0px', dy: '-34px' },
  { dx: '12px', dy: '28px' }
];

export const ThemeAnimationOverlay: React.FC<ThemeAnimationOverlayProps> = ({ theme, soundsEnabled = true }) => {
  const [clickPaws, setClickPaws] = useState<{ id: number; x: number; y: number }[]>([]);
  const [clickCoins, setClickCoins] = useState<{ id: number; x: number; y: number }[]>([]);
  const [clickBursts, setClickBursts] = useState<ClickBurstInstance[]>([]);
  const [cyberSparks, setCyberSparks] = useState<
    { id: number; top: string; left: string; particles: { vx: number; vy: number; size: number; color: string; delay: number; duration: number }[] }[]
  >([]);
  const [fireworks, setFireworks] = useState<
    { id: number; top: string; left: string; rays: { dx: number; dy: number; color: string; size: number }[] }[]
  >([]);
  const [eggCount, setEggCount] = useState(0);
  const [eggMessage, setEggMessage] = useState<string | null>(null);
  const [eggShower, setEggShower] = useState<{ id: number; left: string; icon: string; size: string; speed: string }[]>([]);
  const [activeEggSpecial, setActiveEggSpecial] = useState<{ key: EggSpecial; id: number } | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const themeDef = getThemeById(theme);

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  };

  useEffect(() => {
    setEggMessage(null);
    setEggShower([]);
    setActiveEggSpecial(null);
    setEggCount(0);
  }, [themeDef.id]);

  const spawnCyberSpark = (forceVisible = false) => {
    if (!forceVisible && typeof document !== 'undefined' && document.hidden) return;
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
    setCyberSparks(prev => [...prev.slice(-4), newSpark]);
    if (soundsEnabled) playCyberpunkSparkBurst();
    scheduleTimeout(() => {
      setCyberSparks(prev => prev.filter(s => s.id !== newSpark.id));
    }, 2200);
  };

  const spawnFirework = (forceVisible = false) => {
    if (!forceVisible && typeof document !== 'undefined' && document.hidden) return;
    const top = `${10 + Math.random() * 48}%`;
    const left = `${10 + Math.random() * 80}%`;
    const palette = ['#facc15', '#ec4899', '#38bdf8', '#a78bfa', '#34d399', '#fb7185'];
    const rays = Array.from({ length: 16 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 16 + (Math.random() - 0.5) * 0.18;
      const radius = 48 + Math.random() * 58;
      return {
        dx: Math.cos(angle) * radius,
        dy: Math.sin(angle) * radius,
        color: palette[(idx + Math.floor(Math.random() * palette.length)) % palette.length],
        size: 3 + Math.random() * 3
      };
    });
    const fw = { id: Date.now() + Math.random(), top, left, rays };
    setFireworks(prev => [...prev.slice(-5), fw]);
    if (soundsEnabled) playFireworkBurst();
    scheduleTimeout(() => {
      setFireworks(prev => prev.filter(item => item.id !== fw.id));
    }, 1500);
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

      if (themeDef.clickBurst.style === 'paw-stamp') {
        const newPaw = { id: Date.now() + Math.random(), x: e.clientX, y: e.clientY };
        setClickPaws(prev => [...prev.slice(-15), newPaw]);
        scheduleTimeout(() => setClickPaws(prev => prev.filter(p => p.id !== newPaw.id)), 1800);
        return;
      }

      const newBurst: ClickBurstInstance = {
        id: Date.now() + Math.random(),
        x: e.clientX,
        y: e.clientY,
        cfg: themeDef.clickBurst
      };
      setClickBursts(prev => [...prev.slice(-10), newBurst]);
      scheduleTimeout(() => setClickBursts(prev => prev.filter(b => b.id !== newBurst.id)), 950);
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
  }, [themeDef, prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion || !themeDef.sound.ambientEvent) return;

    if (themeDef.sound.ambientEvent === 'cyber_spark') {
      const interval = setInterval(() => spawnCyberSpark(false), 9500);
      const initTimer = scheduleTimeout(() => spawnCyberSpark(false), 1500);
      return () => {
        clearInterval(interval);
        clearTimeout(initTimer);
        timersRef.current.delete(initTimer);
      };
    }

    if (themeDef.sound.ambientEvent === 'firework_burst') {
      const interval = setInterval(() => spawnFirework(false), 4600);
      const initTimer = scheduleTimeout(() => spawnFirework(false), 900);
      return () => {
        clearInterval(interval);
        clearTimeout(initTimer);
        timersRef.current.delete(initTimer);
      };
    }

    return undefined;
  }, [themeDef.sound.ambientEvent, soundsEnabled, prefersReducedMotion]);

  if (!theme || prefersReducedMotion) return null;

  const eggConfig = themeDef.easterEgg;
  const isWin9xCharm = eggConfig.buttonStyle === 'win9x';

  const handleTriggerEasterEgg = (e: React.MouseEvent) => {
    e.stopPropagation();
    playThemeSound(themeDef.id, soundsEnabled, 'easter_egg', { x: e.clientX, y: e.clientY });

    const msgIdx = eggCount % eggConfig.messages.length;
    setEggCount(c => c + 1);
    setEggMessage(eggConfig.messages[msgIdx]);
    scheduleTimeout(() => {
      setEggMessage(curr => (curr === eggConfig.messages[msgIdx] ? null : curr));
    }, 3400);

    const showerBatch = Array.from({ length: 12 }, (_, idx) => ({
      id: Date.now() + idx + Math.random(),
      left: `${5 + idx * 8 + (Math.random() * 4 - 2)}%`,
      icon: eggConfig.burstIcons[idx % eggConfig.burstIcons.length],
      size: `${1.25 + (idx % 3) * 0.35}rem`,
      speed: `${2.1 + (idx % 4) * 0.45}s`
    }));
    setEggShower(prev => [...prev.slice(-14), ...showerBatch]);
    scheduleTimeout(() => {
      const ids = new Set(showerBatch.map(b => b.id));
      setEggShower(prev => prev.filter(item => !ids.has(item.id)));
    }, 3600);

    if (eggConfig.special) {
      const spId = Date.now() + Math.random();
      setActiveEggSpecial({ key: eggConfig.special, id: spId });
      if (eggConfig.special === 'cyber_overclock') {
        spawnCyberSpark(true);
        scheduleTimeout(() => spawnCyberSpark(true), 240);
      } else if (eggConfig.special === 'firework_finale') {
        spawnFirework(true);
        scheduleTimeout(() => spawnFirework(true), 220);
        scheduleTimeout(() => spawnFirework(true), 460);
      }
      scheduleTimeout(() => {
        setActiveEggSpecial(curr => (curr?.id === spId ? null : curr));
      }, 4200);
    }
  };

  const renderClickBurst = (b: ClickBurstInstance) => {
    const { style, color, secondaryColor } = b.cfg;
    const altColor = secondaryColor || color;

    if (style === 'ring') {
      return (
        <div
          key={b.id}
          style={{
            position: 'fixed',
            left: b.x,
            top: b.y,
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: `2px solid ${color}`,
            boxShadow: `0 0 12px ${color}66`,
            animation: 'inkRipple 0.72s ease-out forwards'
          }}
        />
      );
    }

    if (style === 'bubbles') {
      return (
        <div key={b.id} style={{ position: 'fixed', left: b.x, top: b.y }}>
          {SPARK_OFFSETS.slice(0, 5).map((off, idx) => (
            <span
              key={idx}
              style={{
                position: 'absolute',
                width: `${8 + (idx % 3) * 4}px`,
                height: `${8 + (idx % 3) * 4}px`,
                borderRadius: '50%',
                border: `1.5px solid ${idx % 2 === 0 ? color : altColor}`,
                background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.75), transparent)',
                '--bx': off.dx,
                '--by': off.dy,
                animation: 'particleBurst 0.8s ease-out forwards'
              } as React.CSSProperties}
            />
          ))}
        </div>
      );
    }

    if (style === 'pixels' || style === 'win9x-spark' || style === 'glitch-slice') {
      const isWin9x = style === 'win9x-spark';
      const isGlitch = style === 'glitch-slice';
      return (
        <div key={b.id} style={{ position: 'fixed', left: b.x, top: b.y }}>
          {isGlitch && (
            <span
              style={{
                position: 'absolute',
                left: '-24px',
                top: '-2px',
                width: '48px',
                height: '3px',
                background: `linear-gradient(90deg, ${color}, ${altColor})`,
                boxShadow: `0 0 8px ${color}`,
                animation: 'glitchBarFlash 0.35s ease-out forwards'
              }}
            />
          )}
          {SPARK_OFFSETS.map((off, idx) => (
            <span
              key={idx}
              style={{
                position: 'absolute',
                width: isWin9x ? '6px' : '5px',
                height: isWin9x ? '6px' : '5px',
                background: idx % 2 === 0 ? color : altColor,
                border: isWin9x ? '1px solid #000000' : undefined,
                borderRadius: 0,
                '--bx': off.dx,
                '--by': off.dy,
                animation: 'particleBurst 0.65s steps(6, end) forwards'
              } as React.CSSProperties}
            />
          ))}
        </div>
      );
    }

    if (style === 'hearts') {
      return (
        <div key={b.id} style={{ position: 'fixed', left: b.x, top: b.y }}>
          {SPARK_OFFSETS.slice(0, 4).map((off, idx) => (
            <svg
              key={idx}
              width="12"
              height="12"
              viewBox="0 0 24 24"
              style={{
                position: 'absolute',
                fill: idx % 2 === 0 ? color : altColor,
                '--bx': off.dx,
                '--by': off.dy,
                animation: 'particleBurst 0.85s ease-out forwards'
              } as React.CSSProperties}
            >
              <path d="M12 21s-7-4.5-9.5-8.5C.3 9 2.5 4.5 6.5 4.5c2.2 0 4.2 1.2 5.5 3 1.3-1.8 3.3-3 5.5-3 4 0 6.2 4.5 4 8-2.5 4-9.5 8.5-9.5 8.5z" />
            </svg>
          ))}
        </div>
      );
    }

    if (style === 'star-burst') {
      return (
        <div key={b.id} style={{ position: 'fixed', left: b.x, top: b.y }}>
          {SPARK_OFFSETS.slice(0, 5).map((off, idx) => (
            <svg
              key={idx}
              width="12"
              height="12"
              viewBox="0 0 24 24"
              style={{
                position: 'absolute',
                fill: idx % 2 === 0 ? color : altColor,
                '--bx': off.dx,
                '--by': off.dy,
                animation: 'particleBurst 0.78s ease-out forwards'
              } as React.CSSProperties}
            >
              <polygon points="12,1 14.8,9.2 23,12 14.8,14.8 12,23 9.2,14.8 1,12 9.2,9.2" />
            </svg>
          ))}
        </div>
      );
    }

    if (style === 'petals') {
      return (
        <div key={b.id} style={{ position: 'fixed', left: b.x, top: b.y }}>
          {SPARK_OFFSETS.slice(0, 5).map((off, idx) => (
            <span
              key={idx}
              style={{
                position: 'absolute',
                width: '9px',
                height: '6px',
                borderRadius: '999px 0 999px 0',
                background: idx % 2 === 0 ? color : altColor,
                '--bx': off.dx,
                '--by': off.dy,
                animation: 'particleBurst 0.85s ease-out forwards'
              } as React.CSSProperties}
            />
          ))}
        </div>
      );
    }

    // Default 'particles' radial vector burst
    return (
      <div key={b.id} style={{ position: 'fixed', left: b.x, top: b.y }}>
        {SPARK_OFFSETS.map((off, idx) => (
          <span
            key={idx}
            style={{
              position: 'absolute',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: idx % 2 === 0 ? color : altColor,
              boxShadow: `0 0 8px ${color}`,
              '--bx': off.dx,
              '--by': off.dy,
              animation: 'particleBurst 0.72s ease-out forwards'
            } as React.CSSProperties}
          />
        ))}
      </div>
    );
  };

  return (
    <>
      <ThemeAmbientCanvas scene={themeDef.scene} reducedMotion={prefersReducedMotion} />
      <ThemeAmbientScenes scene={themeDef.scene} reducedMotion={prefersReducedMotion} />
      <ThemeCursorTrail cursor={themeDef.cursor} reducedMotion={prefersReducedMotion} />

      {/* Cyberpunk Spontaneous Spark Showers */}
      {themeDef.sound.ambientEvent === 'cyber_spark' && cyberSparks.length > 0 && (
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
      )}

      {/* Midnight Fireworks Sky Bursts */}
      {themeDef.sound.ambientEvent === 'firework_burst' && fireworks.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {fireworks.map(fw => (
            <div key={fw.id} style={{ position: 'absolute', top: fw.top, left: fw.left }}>
              {fw.rays.map((ray, rIdx) => (
                <div
                  key={rIdx}
                  style={{
                    position: 'absolute',
                    width: `${ray.size}px`,
                    height: `${ray.size}px`,
                    borderRadius: '50%',
                    backgroundColor: ray.color,
                    boxShadow: `0 0 10px ${ray.color}`,
                    '--dx': `${ray.dx}px`,
                    '--dy': `${ray.dy}px`,
                    animation: 'fireworkSpark 1.35s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                  } as React.CSSProperties}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Cat Cafe Click Paws */}
      {clickPaws.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickPaws.map(paw => (
            <div
              key={paw.id}
              style={{
                position: 'fixed',
                left: paw.x - 14,
                top: paw.y - 14,
                fontSize: '1.6rem',
                animation: 'pawDropFade 1.8s ease-out forwards'
              }}
            >
              🐾
            </div>
          ))}
        </div>
      )}

      {/* Pixel Arcade Coins */}
      {clickCoins.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickCoins.map(coin => (
            <div
              key={coin.id}
              style={{
                position: 'fixed',
                left: coin.x - 14,
                top: coin.y - 14,
                fontSize: '1.6rem',
                animation: 'marioCoinPop 1.4s cubic-bezier(0.25, 1, 0.5, 1) forwards'
              }}
            >
              🪙
            </div>
          ))}
        </div>
      )}

      {/* Interactive Vector Click Bursts */}
      {clickBursts.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {clickBursts.map(renderClickBurst)}
        </div>
      )}

      {/* Easter Egg Fountain Shower */}
      {eggShower.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {eggShower.map(item => (
            <div
              key={item.id}
              style={{
                position: 'fixed',
                bottom: '12px',
                left: item.left,
                fontSize: item.size,
                animation: `floatUpDrift ${item.speed} ease-out forwards`
              }}
            >
              {item.icon}
            </div>
          ))}
        </div>
      )}

      {/* Easter Egg Special Setpieces (All 34 Themes Including Win9X Cascade!) */}
      {activeEggSpecial && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }}>
          {activeEggSpecial.key === 'win9x_cascade' &&
            [0, 1, 2, 3, 4].map(idx => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  bottom: `${72 + idx * 24}px`,
                  right: `${28 + idx * 26}px`,
                  width: '190px',
                  background: '#c0c0c0',
                  border: '2px outset #ffffff',
                  boxShadow: '2px 2px 0 #000000',
                  fontFamily: "'MS Sans Serif', Tahoma, sans-serif",
                  animation: 'win9xCascadePop 3.4s ease-out forwards',
                  animationDelay: `${idx * 0.08}s`
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(90deg, #000080, #1084d0)',
                    color: '#ffffff',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '3px 6px',
                    display: 'flex',
                    justifyContent: 'space-between'
                  }}
                >
                  <span>WEBNK_{idx + 95}.EXE</span>
                  <span>✕</span>
                </div>
                <div style={{ padding: '10px', color: '#000000', fontSize: '0.72rem', textAlign: 'center' }}>
                  💾 TADA.WAV :: OK
                </div>
              </div>
            ))}

          {activeEggSpecial.key === 'sunbeam_bloom' && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'radial-gradient(circle at 0% 0%, rgba(254, 240, 138, 0.34), rgba(110, 231, 183, 0.14) 48%, transparent 72%)',
                animation: 'sunbeamWash 3.8s ease-out forwards'
              }}
            />
          )}

          {activeEggSpecial.key === 'cat_walk' && (
            <div style={{ position: 'fixed', bottom: '18px', left: '-60px', fontSize: '2.4rem', animation: 'catWalkScreen 3.8s linear forwards' }}>
              🐈🧶
            </div>
          )}

          {activeEggSpecial.key === 'fish_swim' && (
            <div style={{ position: 'fixed', top: '28%', left: '-12vw', fontSize: '2.6rem', filter: 'drop-shadow(0 6px 14px rgba(14,165,233,0.45))', animation: 'aeroFishSwim 3.8s ease-in-out forwards' }}>
              🐠🫧
            </div>
          )}

          {activeEggSpecial.key === 'rainbow_arc' && (
            <div
              style={{
                position: 'fixed',
                top: '14%',
                left: '50%',
                width: '320px',
                height: '160px',
                borderRadius: '320px 320px 0 0',
                background: 'radial-gradient(circle at 50% 100%, transparent 48%, rgba(244,114,182,0.45) 50%, rgba(251,146,60,0.45) 57%, rgba(250,204,21,0.45) 64%, rgba(74,222,128,0.45) 71%, rgba(56,189,248,0.48) 78%, rgba(192,132,252,0.45) 85%, transparent 88%)',
                animation: 'rainbowArcFade 3.6s ease-in-out forwards'
              }}
            />
          )}

          {activeEggSpecial.key === 'bat_flock' &&
            ['20%', '35%', '52%'].map((topPos, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: topPos,
                  left: '-10vw',
                  fontSize: `${1.8 + idx * 0.25}rem`,
                  animation: `batSwoop ${2.8 + idx * 0.35}s ease-in-out forwards`,
                  animationDelay: `${idx * 0.14}s`
                }}
              >
                🦇🦇
              </div>
            ))}

          {activeEggSpecial.key === 'double_meteor' &&
            ['18%', '42%'].map((topPos, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: topPos,
                  left: `${82 - idx * 14}%`,
                  width: '90px',
                  height: '2px',
                  background: 'linear-gradient(90deg, #ffffff, transparent)',
                  boxShadow: '0 0 12px #38bdf8',
                  animation: 'shootingStar 1.8s linear forwards',
                  animationDelay: `${idx * 0.35}s`
                }}
              />
            ))}

          {activeEggSpecial.key === 'petal_gust' &&
            ['25%', '48%', '68%'].map((topPos, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: topPos,
                  left: '-8vw',
                  fontSize: '1.8rem',
                  animation: `petalGust ${2.8 + idx * 0.3}s ease-out forwards`,
                  animationDelay: `${idx * 0.12}s`
                }}
              >
                {themeDef.badge || '🌸'}
              </div>
            ))}

          {activeEggSpecial.key === 'snow_flurry' &&
            [12, 26, 42, 58, 74, 88].map((leftPct, idx) => (
              <div
                key={idx}
                style={{
                  position: 'fixed',
                  top: '-6%',
                  left: `${leftPct}%`,
                  fontSize: '1.65rem',
                  animation: `floatUpDrift ${2.4 + (idx % 3) * 0.4}s linear reverse forwards`
                }}
              >
                ❄️
              </div>
            ))}

          {(activeEggSpecial.key === 'prism_wave' ||
            activeEggSpecial.key === 'voice_pulse' ||
            activeEggSpecial.key === 'material_pop') && (
            <div
              style={{
                position: 'fixed',
                bottom: '16px',
                right: '16px',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                border: `2px solid ${themeDef.palette.accent}`,
                boxShadow: `0 0 24px ${themeDef.palette.accent}aa`,
                animation: 'inkRipple 1.1s ease-out forwards'
              }}
            />
          )}

          {(activeEggSpecial.key === 'deco_shimmer' ||
            activeEggSpecial.key === 'ink_flourish' ||
            activeEggSpecial.key === 'synth_overdrive' ||
            activeEggSpecial.key === 'crt_reboot' ||
            activeEggSpecial.key === 'vhs_rewind' ||
            activeEggSpecial.key === 'arcade_1up' ||
            activeEggSpecial.key === 'sugar_flurry' ||
            activeEggSpecial.key === 'steam_burst') && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: `radial-gradient(circle at 88% 88%, ${themeDef.palette.accent}33, transparent 58%)`,
                animation: 'sunbeamWash 3.2s ease-out forwards'
              }}
            />
          )}
        </div>
      )}

      {/* Bottom-Right Interactive Easter Egg Charm (All 34 Themes Including Win9X) */}
      <div
        style={{
          position: 'fixed',
          bottom: '16px',
          right: '16px',
          zIndex: 45,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '0.45rem',
          pointerEvents: 'none'
        }}
      >
        {eggMessage && (
          <div
            role="status"
            style={{
              background: isWin9xCharm ? '#ffffe1' : 'var(--bg-panel-solid, rgba(15, 23, 42, 0.92))',
              color: isWin9xCharm ? '#000000' : 'var(--text-main, #ffffff)',
              border: isWin9xCharm
                ? '1px solid #000000'
                : '1px solid var(--border-color, rgba(255,255,255,0.25))',
              boxShadow: isWin9xCharm ? '2px 2px 0 #000000' : '0 8px 24px rgba(0, 0, 0, 0.35)',
              borderRadius: isWin9xCharm ? '0px' : '999px',
              padding: '0.35rem 0.85rem',
              fontSize: '0.78rem',
              fontWeight: 700,
              fontFamily: isWin9xCharm ? "'MS Sans Serif', Tahoma, sans-serif" : undefined,
              maxWidth: '290px',
              animation: 'eggToastPop 3.4s ease-out forwards'
            }}
          >
            {eggMessage}
          </div>
        )}
        <button
          type="button"
          onClick={handleTriggerEasterEgg}
          title={eggConfig.hint}
          aria-label={eggConfig.hint}
          className={`theme-easter-egg-charm${isWin9xCharm ? ' win9x-charm' : ''}`}
          style={{
            pointerEvents: 'auto',
            width: isWin9xCharm ? '36px' : '34px',
            height: isWin9xCharm ? '36px' : '34px',
            borderRadius: isWin9xCharm ? '0px' : '999px',
            background: isWin9xCharm ? '#c0c0c0' : 'var(--bg-panel-solid, rgba(15, 23, 42, 0.72))',
            border: isWin9xCharm
              ? '2px outset #ffffff'
              : '1px solid var(--border-color, rgba(255,255,255,0.22))',
            boxShadow: isWin9xCharm
              ? 'inset -1px -1px #808080, 1px 1px 0 #000000'
              : '0 4px 14px rgba(0, 0, 0, 0.28)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.05rem',
            cursor: 'pointer'
          }}
        >
          {eggConfig.charm}
        </button>
      </div>
    </>
  );
};
