import { useEffect, useRef, useState } from 'react';

export function useReveal(threshold = 0.12) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

/** Global ambient refractive light field so liquid glass panels visibly blur & refract living depth */
export function LiquidGlassBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#E9EEF6] dark:bg-[#060B16] transition-colors duration-300"
    >
      {/* Subtle architectural dot mesh */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.18]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(79, 70, 229, 0.22) 1px, transparent 1px)',
          backgroundSize: '30px 30px',
        }}
      />

      {/* Soft drifting optical gradient washes */}
      <div className="absolute -top-36 -left-24 h-[520px] w-[520px] rounded-full bg-indigo-400/24 dark:bg-indigo-600/22 blur-[110px] animate-orb-a" />
      <div className="absolute top-[18%] -right-28 h-[480px] w-[480px] rounded-full bg-sky-400/24 dark:bg-sky-500/18 blur-[115px] animate-orb-b" />
      <div className="absolute -bottom-36 left-[28%] h-[460px] w-[460px] rounded-full bg-teal-300/22 dark:bg-emerald-600/14 blur-[115px] animate-orb-c" />
    </div>
  );
}

export function HeroBackdropGrid() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <svg
        className="absolute -inset-10 w-[calc(100%+80px)] h-[calc(100%+80px)] text-slate-300/60 dark:text-slate-800/55 animate-grid-shift"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="landing-grid" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M 44 0 L 0 0 0 44" fill="none" stroke="currentColor" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#landing-grid)" />
      </svg>
    </div>
  );
}

export function CtaSignalRings() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 260"
      fill="none"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-60 dark:opacity-35"
      preserveAspectRatio="xMidYMid slice"
    >
      <circle
        cx="300"
        cy="130"
        r="95"
        className="stroke-indigo-400/55 dark:stroke-indigo-400/40 animate-ring-expand"
        strokeWidth="1.25"
      />
      <circle
        cx="300"
        cy="130"
        r="155"
        className="stroke-sky-400/45 dark:stroke-sky-400/30 animate-ring-expand"
        style={{ animationDelay: '1.5s' }}
        strokeWidth="1.15"
      />
      <circle
        cx="300"
        cy="130"
        r="215"
        className="stroke-teal-400/40 dark:stroke-teal-400/25 animate-ring-expand"
        style={{ animationDelay: '3s' }}
        strokeWidth="1"
      />
      <g className="stroke-slate-300/60 dark:stroke-slate-700/60" strokeDasharray="4 8">
        <line x1="0" y1="130" x2="600" y2="130" strokeWidth="1" />
      </g>
    </svg>
  );
}
