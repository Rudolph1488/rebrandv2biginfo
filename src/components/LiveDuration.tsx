'use client';

import { useEffect, useState } from 'react';

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

interface LiveDurationProps {
  baseSeconds: number;
  startedAt: string | null | undefined;
}

/**
 * Isolated live timer display so ticking every second never re-renders the parent page.
 */
export function LiveDuration({ baseSeconds, startedAt }: LiveDurationProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const elapsed = startedAt
    ? Math.max(0, Math.floor((nowMs - new Date(startedAt).getTime()) / 1000))
    : 0;

  return <>{formatDuration(baseSeconds + elapsed)}</>;
}
