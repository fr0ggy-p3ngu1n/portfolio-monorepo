import { useEffect, useState } from 'react';
import type { TypingStats } from '@portfolio/shared';

// One request per page for /api/typing, shared by the Playground card and the
// Gamer card in About. A failure isn't remembered, so the next mount retries.
let pending: Promise<TypingStats | null> | null = null;

export function loadTypingStats(): Promise<TypingStats | null> {
  pending ??= fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/typing`)
    .then((r) => (r.ok ? (r.json() as Promise<TypingStats>) : null))
    .catch(() => null)
    .then((stats) => {
      if (!stats) pending = null;
      return stats;
    });
  return pending;
}

/** undefined while loading, null if unavailable */
export function useTypingStats(): TypingStats | null | undefined {
  const [stats, setStats] = useState<TypingStats | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadTypingStats().then((s) => live && setStats(s));
    return () => {
      live = false;
    };
  }, []);
  return stats;
}

/** The fastest personal best across every time and word test */
export function topBest(stats: TypingStats) {
  const all = [
    ...Object.entries(stats.best.time).map(([len, b]) => ({ ...b, label: `${len}s` })),
    ...Object.entries(stats.best.words).map(([len, b]) => ({ ...b, label: `${len} words` })),
  ];
  return all.length ? all.reduce((a, b) => (b.wpm > a.wpm ? b : a)) : null;
}

/** "top 47%" from a leaderboard rank */
export const topPercent = (rank: number, count: number) => `top ${Math.max(1, Math.ceil((rank / count) * 100))}%`;
