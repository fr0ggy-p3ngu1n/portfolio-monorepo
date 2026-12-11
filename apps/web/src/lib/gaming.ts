import { useEffect, useState } from 'react';
import type { GamingStats } from '@portfolio/shared';

// /api/gaming (Steam via the Worker, edge-cached per section). One shared
// copy per page for the Gaming cards and the Gamer card line; refreshed every
// 90 s while the tab is visible so "playing now" stays current.
type Listener = (s: GamingStats | null) => void;
const REFRESH_MS = 90_000;
let value: GamingStats | null | undefined;
let inFlight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<Listener>();

function refresh() {
  inFlight ??= fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/gaming`)
    .then((r) => (r.ok ? (r.json() as Promise<GamingStats>) : null))
    .catch(() => null)
    .then((s) => {
      if (s || value === undefined) value = s;
      listeners.forEach((l) => l(value ?? null));
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** undefined while loading, null if unavailable or not configured */
export function useGamingStats(): GamingStats | null | undefined {
  const [stats, setStats] = useState<GamingStats | null | undefined>(value);
  useEffect(() => {
    listeners.add(setStats);
    if (value === undefined) refresh();
    timer ??= setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    return () => {
      listeners.delete(setStats);
      if (!listeners.size && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);
  return stats;
}

export const fmtHours = (h: number) => (h >= 100 ? Math.round(h).toLocaleString('en-US') : h.toFixed(h < 10 ? 1 : 0));
