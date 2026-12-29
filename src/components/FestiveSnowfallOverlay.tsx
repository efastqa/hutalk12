import React, { useMemo, useState } from 'react';
import { X, Sparkles } from 'lucide-react';

interface SnowflakeConfig {
  id: number;
  left: string;
  size: string;
  opacity: number;
  duration: string;
  delay: string;
  sway: string;
  glyph: string;
}

function createSnowflakes(count: number): SnowflakeConfig[] {
  return Array.from({ length: count }, (_, i) => {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((i * 7919 + 12347) % 233280) / 233280;
    const r3 = ((i * 3571 + 29173) % 233280) / 233280;
    return {
      id: i,
      left: `${(r1 * 98 + 1).toFixed(2)}%`,
      size: `${(r2 * 7 + 5).toFixed(1)}px`,
      opacity: Number((r3 * 0.45 + 0.25).toFixed(2)),
      duration: `${(r2 * 10 + 12).toFixed(1)}s`,
      delay: `${(-r1 * 18).toFixed(1)}s`,
      sway: `${(r3 * 28 - 14).toFixed(0)}px`,
      glyph: i % 3 === 0 ? '❄' : i % 3 === 1 ? '❅' : '•',
    };
  });
}

export const FestiveSnowfallOverlay: React.FC = () => {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem('huta_festive_snow_disabled') !== 'true';
    } catch {
      return true;
    }
  });

  // Static GPU-animated snowflakes: zero requestAnimationFrame or per-frame React re-renders
  const snowflakes = useMemo(() => createSnowflakes(24), []);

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
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden contain-strict">
      {/* Falling Snowflakes using pure GPU transform animations */}
      {snowflakes.map((p) => (
        <span
          key={p.id}
          aria-hidden="true"
          className="huta-snowflake text-white/80 select-none pointer-events-none"
          style={
            {
              '--snow-left': p.left,
              '--snow-size': p.size,
              '--snow-opacity': String(p.opacity),
              '--snow-duration': p.duration,
              '--snow-delay': p.delay,
              '--snow-sway': p.sway,
            } as React.CSSProperties
          }
        >
          {p.glyph}
        </span>
      ))}

      {/* Festive Banner & Close Option for Customers */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-6 pointer-events-auto z-50 flex items-center gap-2 bg-gradient-to-r from-indigo-900/90 via-slate-900/90 to-emerald-950/90 backdrop-blur-md border border-emerald-500/30 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl shadow-xl text-white text-xs">
        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="font-bold tracking-tight bg-gradient-to-r from-amber-200 via-white to-emerald-200 bg-clip-text text-transparent hidden sm:inline">
          Merry Christmas &amp; Happy New Year 🎄✨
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
