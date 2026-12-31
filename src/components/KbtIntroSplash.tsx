import { useEffect, useState } from 'react';

interface KbtIntroSplashProps {
  onComplete: () => void;
  onUnlockAudio?: () => void;
}

const SPARKS = [
  { left: '12%', top: '24%', size: 6, delay: '0s', color: '#FFD93D' },
  { left: '22%', top: '68%', size: 8, delay: '0.25s', color: '#FF6B6B' },
  { left: '36%', top: '18%', size: 5, delay: '0.5s', color: '#4DA8E0' },
  { left: '64%', top: '20%', size: 7, delay: '0.15s', color: '#FFD129' },
  { left: '78%', top: '72%', size: 6, delay: '0.4s', color: '#FF8FBD' },
  { left: '86%', top: '34%', size: 8, delay: '0.3s', color: '#6BCB77' },
  { left: '48%', top: '78%', size: 5, delay: '0.6s', color: '#FFD93D' },
  { left: '18%', top: '44%', size: 5, delay: '0.7s', color: '#FF9F43' },
  { left: '82%', top: '54%', size: 5, delay: '0.45s', color: '#4DA8E0' },
  { left: '54%', top: '14%', size: 6, delay: '0.35s', color: '#FF6B6B' },
];

export function KbtIntroSplash({ onComplete, onUnlockAudio }: KbtIntroSplashProps) {
  const [ready, setReady] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let exitTimer = 0;
    let doneTimer = 0;

    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setReady(true);
        exitTimer = window.setTimeout(() => setExiting(true), 2100);
        doneTimer = window.setTimeout(() => onComplete(), 2550);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (exitTimer) window.clearTimeout(exitTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    onUnlockAudio?.();
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onComplete(), 380);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Skip KBT intro splash"
      onClick={handleSkip}
      onKeyDown={(e) => {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          handleSkip();
        }
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden cursor-pointer ${
        exiting ? 'animate-kbt-iris-out pointer-events-none' : ''
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 48%, #262A56 0%, #151736 52%, #0C0D22 100%)',
      }}
    >
      {/* Subtle warm radial spotlight */}
      <div
        className={`absolute w-[540px] h-[540px] rounded-full pointer-events-none ${
          ready ? 'animate-kbt-spotlight' : ''
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(255, 193, 94, 0.28) 0%, rgba(255, 107, 107, 0.1) 44%, rgba(0, 0, 0, 0) 72%)',
        }}
      />

      {/* Floating warm toy sparks */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {SPARKS.map((s, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full opacity-0 ${ready ? 'animate-kbt-spark' : ''}`}
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              backgroundColor: s.color,
              boxShadow: `0 0 12px ${s.color}`,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>

      {/* Center Brand Reveal */}
      <div className="relative flex flex-col items-center select-none">
        <div className="relative flex items-center justify-center gap-2 sm:gap-3 px-8 py-5 -my-4 overflow-hidden">
          {['K', 'B', 'T'].map((letter, idx) => (
            <span
              key={letter}
              className={`font-display text-[88px] sm:text-[132px] leading-none tracking-tight inline-block opacity-0 ${
                ready ? 'animate-kbt-letter' : ''
              }`}
              style={{
                animationDelay: `${0.08 + idx * 0.12}s`,
                backgroundImage:
                  'linear-gradient(175deg, #FFF5B8 0%, #FFD129 38%, #FF8A4C 74%, #FF5E6B 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                paintOrder: 'stroke fill',
                filter:
                  'drop-shadow(0 8px 0 #1B1838) drop-shadow(0 16px 32px rgba(255, 107, 107, 0.42))',
                WebkitTextStroke: '3px #2A1E3E',
              }}
            >
              {letter}
            </span>
          ))}

          {/* Metallic light-sweep sheen across the letters */}
          <div
            className={`absolute inset-0 pointer-events-none ${ready ? 'animate-kbt-sheen' : 'opacity-0'}`}
            style={{
              background:
                'linear-gradient(108deg, rgba(255,255,255,0) 35%, rgba(255,255,255,0.58) 50%, rgba(255,255,255,0) 65%)',
              mixBlendMode: 'overlay',
            }}
          />
        </div>

        {/* Rolling-ball spark underline */}
        <div className="relative w-[220px] sm:w-[300px] h-2.5 mt-1 rounded-full bg-white/10 overflow-visible">
          <div
            className={`h-full rounded-full bg-gradient-to-r from-[#FFD129] via-[#FF8A4C] to-[#FF5E6B] origin-left ${
              ready ? 'animate-kbt-underline' : 'scale-x-0'
            }`}
          />
          <span
            className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full ${
              ready ? 'animate-kbt-ball' : 'opacity-0'
            }`}
            style={{
              background: 'radial-gradient(circle at 35% 35%, #FFF8CC 0%, #FFD129 45%, #FF6B6B 100%)',
              boxShadow: '0 0 18px rgba(255, 209, 41, 0.9), 0 0 6px #FFFFFF',
            }}
          />
        </div>

        <p
          className={`mt-5 font-display text-xs sm:text-sm tracking-[0.34em] text-[#FDE8C8]/92 opacity-0 ${
            ready ? 'animate-kbt-sub' : ''
          }`}
        >
          KBT STUDIOS PRESENTS
        </p>
      </div>

      {/* Subtle bottom-right Skip button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSkip();
        }}
        className="absolute bottom-5 right-5 font-display text-xs tracking-widest text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-full px-4 py-1.5 transition-colors cursor-pointer"
      >
        SKIP
      </button>
    </div>
  );
}
