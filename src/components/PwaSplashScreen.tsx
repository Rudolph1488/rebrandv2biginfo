'use client';

import { useEffect, useState } from 'react';

const SPLASH_SEEN_KEY = 'centrum-pwa-splash-seen';

export function PwaSplashScreen() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_SEEN_KEY)) return;
      sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const showTimer = setTimeout(() => setVisible(true), 0);
    const fadeTimer = setTimeout(() => setFading(true), 700);
    const hideTimer = setTimeout(() => setVisible(false), 1150);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`bg-dot-grid fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 transition-opacity duration-500 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Aurora glow orbs */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/35 blur-[90px]" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-teal-400/35 blur-[90px]" />

      {/* Glassmorphic Brand Card */}
      <div className="ios-glass relative flex flex-col items-center rounded-[32px] px-9 py-8 text-center shadow-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/centrum-logo.png"
          alt="CENTRUM"
          className="h-16 w-16 rounded-2xl object-cover shadow-lg ring-1 ring-white/80 dark:ring-white/15"
        />

        <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          CENTRUM
        </h1>

        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
          WORKSPACE OS
        </div>

        <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
          Керуй бізнесом у скляному ритмі
        </p>

        {/* Subtle animated loading bar */}
        <div className="mt-5 h-1 w-32 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-indigo-500 via-blue-500 to-teal-400" />
        </div>
      </div>
    </div>
  );
}
