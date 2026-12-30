import { useState, type MouseEvent } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Code2,
  Cpu,
  Database,
  Network,
} from 'lucide-react';

interface IctHeroGraphicProps {
  servicesCount: number;
  coursesCount: number;
  guidesCount: number;
}

export function IctHeroGraphic({
  servicesCount,
  coursesCount,
  guidesCount,
}: IctHeroGraphicProps) {
  const [tilt, setTilt] = useState({ x: 0, y: 0, gx: 50, gy: 50 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    setTilt({
      x: (rx - 0.5) * 14,
      y: (ry - 0.5) * 14,
      gx: Math.round(rx * 100),
      gy: Math.round(ry * 100),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0, gx: 50, gy: 50 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="glass-panel relative w-full h-full min-h-[360px] sm:min-h-[430px] rounded-3xl overflow-hidden flex flex-col justify-between p-5 sm:p-6"
      aria-label="Interactive liquid glass diagram showing UCE and UACE ICT modules connected to live booking and study guides"
    >
      {/* Interactive specular light reflection following pointer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(320px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.42), transparent 65%)`,
        }}
      />

      {/* Subtle architectural blueprint SVG layer */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full text-slate-400/30 dark:text-slate-600/35"
        viewBox="0 0 560 440"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Concentric rotating schematic rings */}
        <g className="animate-orbit-slow" style={{ transformOrigin: '280px 210px' }}>
          <circle
            cx="280"
            cy="210"
            r="146"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="6 10"
          />
          <circle cx="280" cy="64" r="4" className="fill-indigo-500/80 dark:fill-indigo-400/80" />
          <circle cx="426" cy="210" r="3" className="fill-sky-500/80 dark:fill-sky-400/80" />
        </g>

        <g className="animate-orbit-reverse" style={{ transformOrigin: '280px 210px' }}>
          <circle
            cx="280"
            cy="210"
            r="98"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="2 8"
          />
          <circle cx="280" cy="308" r="3.5" className="fill-teal-500/75 dark:fill-teal-400/75" />
        </g>

        {/* Base connection conduits */}
        <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M126 106 C192 106, 206 184, 280 210" />
          <path d="M434 106 C368 106, 354 184, 280 210" />
          <path d="M112 224 C174 224, 212 214, 280 210" />
          <path d="M448 224 C386 224, 348 214, 280 210" />
          <path d="M138 326 C196 326, 212 252, 280 210" />
          <path d="M422 326 C364 326, 348 252, 280 210" />
        </g>

        {/* Animated data packet streams */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M126 106 C192 106, 206 184, 280 210"
            className="stroke-indigo-500 dark:stroke-indigo-400 animate-packet-flow"
            strokeWidth="2.2"
            strokeDasharray="24 136"
          />
          <path
            d="M434 106 C368 106, 354 184, 280 210"
            className="stroke-sky-500 dark:stroke-sky-400 animate-packet-flow-reverse"
            strokeWidth="2.2"
            strokeDasharray="22 138"
          />
          <path
            d="M112 224 C174 224, 212 214, 280 210"
            className="stroke-indigo-500/85 dark:stroke-indigo-400/85 animate-packet-flow-slow"
            strokeWidth="2"
            strokeDasharray="18 142"
          />
          <path
            d="M448 224 C386 224, 348 214, 280 210"
            className="stroke-teal-500/85 dark:stroke-teal-400/85 animate-packet-flow"
            strokeWidth="2"
            strokeDasharray="18 142"
          />
          <path
            d="M138 326 C196 326, 212 252, 280 210"
            className="stroke-indigo-500 dark:stroke-indigo-400 animate-packet-flow-reverse"
            strokeWidth="2.2"
            strokeDasharray="24 136"
          />
          <path
            d="M422 326 C364 326, 348 252, 280 210"
            className="stroke-sky-500/85 dark:stroke-sky-400/85 animate-packet-flow-slow"
            strokeWidth="2.2"
            strokeDasharray="20 140"
          />
        </g>

        <circle
          cx="280"
          cy="210"
          r="58"
          className="stroke-indigo-500/25 dark:stroke-indigo-400/25 animate-ring-expand"
          strokeWidth="1.5"
        />
      </svg>

      {/* Soft refractive inner washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-12 h-52 w-52 rounded-full bg-indigo-500/18 dark:bg-indigo-500/22 blur-3xl animate-float-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-sky-400/20 dark:bg-sky-500/16 blur-3xl animate-float-reverse"
      />

      {/* Interactive parallax frosted node field */}
      <div
        className="relative flex-1 flex items-center justify-center transition-transform duration-300 ease-out min-h-[290px]"
        style={{ transform: `translate3d(${tilt.x}px, ${tilt.y}px, 0)` }}
      >
        <div
          className="glass-surface absolute top-2 left-1 sm:left-3 animate-float-slow rounded-2xl px-3 py-2 flex items-center gap-2.5"
          style={{ animationDelay: '0s' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/14 text-indigo-600 dark:text-indigo-300">
            <Cpu className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-slate-900 dark:text-white">Hardware</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">Lab setup</p>
          </div>
        </div>

        <div
          className="glass-surface absolute top-2 right-1 sm:right-3 animate-float-reverse rounded-2xl px-3 py-2 flex items-center gap-2.5"
          style={{ animationDelay: '0.6s' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-500/14 text-sky-600 dark:text-sky-300">
            <Network className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-slate-900 dark:text-white">Networking</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">LAN &amp; IP</p>
          </div>
        </div>

        <div
          className="glass-surface hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 animate-float-reverse rounded-2xl px-3 py-2 items-center gap-2.5"
          style={{ animationDelay: '1.1s' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-500/14 text-slate-700 dark:text-slate-200">
            <Code2 className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-slate-900 dark:text-white">Algorithms</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">UCE / UACE</p>
          </div>
        </div>

        <div
          className="glass-surface hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 animate-float-slow rounded-2xl px-3 py-2 items-center gap-2.5"
          style={{ animationDelay: '1.5s' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/14 text-indigo-600 dark:text-indigo-300">
            <Database className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-slate-900 dark:text-white">Databases</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">SQL &amp; Forms</p>
          </div>
        </div>

        <div
          className="glass-surface absolute bottom-3 left-2 sm:left-6 animate-float-slow rounded-2xl px-3 py-2 flex items-center gap-2.5"
          style={{ animationDelay: '0.9s' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-teal-500/14 text-teal-700 dark:text-teal-300">
            <CalendarCheck className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-slate-900 dark:text-white">Time Slots</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">Verified booking</p>
          </div>
        </div>

        <div
          className="glass-surface absolute bottom-3 right-2 sm:right-6 animate-float-reverse rounded-2xl px-3 py-2 flex items-center gap-2.5"
          style={{ animationDelay: '0.3s' }}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/14 text-indigo-600 dark:text-indigo-300">
            <BookOpen className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-slate-900 dark:text-white">Study PDFs</p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">Instant view</p>
          </div>
        </div>

        {/* Central Glass Hub */}
        <div className="glass-panel relative z-10 flex flex-col items-center justify-center h-32 w-32 sm:h-36 sm:w-36 rounded-3xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
            <span className="font-display text-sm font-extrabold tracking-tight">iAsk</span>
          </div>
          <p className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">ICT Studio</p>
          <p className="text-[10px] text-slate-600 dark:text-slate-400">UCE &amp; UACE</p>
        </div>
      </div>

      {/* Unboxed tabular catalog count bar */}
      <div className="relative z-10 mt-3 pt-3 border-t border-slate-300/50 dark:border-slate-700/50 flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
        <span className="font-semibold text-slate-900 dark:text-slate-200">Live catalog</span>
        <span>
          {servicesCount} topics · {coursesCount} courses · {guidesCount} free PDFs
        </span>
      </div>
    </div>
  );
}
