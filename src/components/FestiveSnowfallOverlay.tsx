import React, { useEffect, useState } from 'react';
import { Snowflake, X, Sparkles } from 'lucide-react';

interface SnowflakeParticle {
  id: number;
  x: number; // percentage
  y: number; // percentage
  size: number; // px
  speed: number; // fall speed
  opacity: number;
  swing: number; // horizontal sway
  swingSpeed: number;
}

export const FestiveSnowfallOverlay: React.FC = () => {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem('huta_festive_snow_disabled') !== 'true';
    } catch {
      return true;
    }
  });

  const [particles, setParticles] = useState<SnowflakeParticle[]>([]);

  useEffect(() => {
    if (!isVisible) return;

    // Generate initial snowflakes
    const count = 45;
    const initial: SnowflakeParticle[] = Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * -100,
      size: Math.random() * 8 + 4, // 4px to 12px
      speed: Math.random() * 0.3 + 0.15,
      opacity: Math.random() * 0.7 + 0.3,
      swing: Math.random() * 20,
      swingSpeed: Math.random() * 0.02 + 0.01,
    }));
    setParticles(initial);

    let animationFrameId: number;
    const updateSnow = () => {
      setParticles((prev) =>
        prev.map((p) => {
          let nextY = p.y + p.speed;
          let nextX = p.x + Math.sin(nextY * p.swingSpeed) * 0.15;
          if (nextY > 105) {
            nextY = -10;
            nextX = Math.random() * 100;
          }
          return { ...p, y: nextY, x: nextX };
        })
      );
      animationFrameId = requestAnimationFrame(updateSnow);
    };

    animationFrameId = requestAnimationFrame(updateSnow);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isVisible]);

  const handleClose = () => {
    setIsVisible(false);
    try {
      localStorage.setItem('huta_festive_snow_disabled', 'true');
    } catch {
      // ignore
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {/* Falling Snowflakes & Ice Particles */}
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute text-white/80 drop-shadow-[0_0_6px_rgba(255,255,255,0.6)] select-none animate-pulse"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: `${p.size}px`,
            opacity: p.opacity,
            transition: 'transform 0.1s linear',
          }}
        >
          {p.id % 3 === 0 ? '❄' : p.id % 3 === 1 ? '❅' : '•'}
        </div>
      ))}

      {/* Festive Banner & Close Option for Customers */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-6 pointer-events-auto z-50 flex items-center gap-2 bg-gradient-to-r from-indigo-900/90 via-slate-900/90 to-emerald-950/90 backdrop-blur-md border border-emerald-500/30 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl shadow-xl text-white text-xs">
        <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin" />
        <span className="font-bold tracking-tight bg-gradient-to-r from-amber-200 via-white to-emerald-200 bg-clip-text text-transparent hidden sm:inline">
          Merry Christmas & Happy New Year 🎄✨
        </span>
        <span className="font-bold tracking-tight text-white sm:hidden">
          Festive Season 🎄
        </span>
        <button
          type="button"
          onClick={handleClose}
          className="ml-1 w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          title="Turn off festive snowfall animation"
          aria-label="Close animation"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
