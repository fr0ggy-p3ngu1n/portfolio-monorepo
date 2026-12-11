import { useEffect, useState } from 'react';
import type { MusicStats } from '@portfolio/shared';

// /api/music (Last.fm via the Worker, cached 90 s at the edge). One shared
// copy per page for the Playground card and the line on the Metal Vocalist
// card; refreshed every 90 s while the tab is visible, so "now playing" stays
// current without a reload.
type Listener = (s: MusicStats | null) => void;

const REFRESH_MS = 90_000;
let latest: MusicStats | null | undefined;
let inFlight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<Listener>();

function refresh() {
  inFlight ??= fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/music`)
    .then((r) => (r.ok ? (r.json() as Promise<MusicStats>) : null))
    .catch(() => null)
    .then((s) => {
      // Keep showing the last good answer if a refresh fails
      if (s || latest === undefined) latest = s;
      listeners.forEach((l) => l(latest ?? null));
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function start() {
  if (timer) return;
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') refresh();
  }, REFRESH_MS);
}

/** undefined while loading, null if unavailable or not configured */
export function useMusicStats(): MusicStats | null | undefined {
  const [stats, setStats] = useState<MusicStats | null | undefined>(latest);
  useEffect(() => {
    listeners.add(setStats);
    if (latest === undefined) refresh();
    start();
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

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
