import { useEffect, useState } from 'react';
import type { MusicPeriod, MusicStats } from '@portfolio/shared';

// /api/music (Last.fm via the Worker; edge-cached per section). One shared
// copy per time range per page, used by every music card and the line on the
// Metal Vocalist card. Ranges in use refresh every 90 s while the tab is
// visible, so "now playing" stays current without a reload.
type Listener = (s: MusicStats | null) => void;
type Entry = { value: MusicStats | null | undefined; inFlight: Promise<void> | null; listeners: Set<Listener> };

const REFRESH_MS = 90_000;
const entries = new Map<MusicPeriod, Entry>();
let timer: ReturnType<typeof setInterval> | null = null;

const entry = (p: MusicPeriod) => {
  let e = entries.get(p);
  if (!e) entries.set(p, (e = { value: undefined, inFlight: null, listeners: new Set() }));
  return e;
};

function refresh(p: MusicPeriod) {
  const e = entry(p);
  e.inFlight ??= fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/music?period=${p}`)
    .then((r) => (r.ok ? (r.json() as Promise<MusicStats>) : null))
    .catch(() => null)
    .then((s) => {
      // Keep showing the last good answer if a refresh fails
      if (s || e.value === undefined) e.value = s;
      e.listeners.forEach((l) => l(e.value ?? null));
    })
    .finally(() => {
      e.inFlight = null;
    });
  return e.inFlight;
}

function startTimer() {
  if (timer) return;
  timer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    for (const [p, e] of entries) if (e.listeners.size) refresh(p);
  }, REFRESH_MS);
}

/** undefined while loading, null if unavailable or not configured */
export function useMusicStats(period: MusicPeriod = '1month'): MusicStats | null | undefined {
  const [stats, setStats] = useState<MusicStats | null | undefined>(() => entry(period).value);
  useEffect(() => {
    const e = entry(period);
    setStats(e.value);
    e.listeners.add(setStats);
    if (e.value === undefined) refresh(period);
    startTimer();
    return () => {
      e.listeners.delete(setStats);
      if ([...entries.values()].every((x) => !x.listeners.size) && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, [period]);
  return stats;
}

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

/** Average plays per day since the account was created */
export function playsPerDay(stats: MusicStats) {
  if (!stats.since) return null;
  const days = (Date.now() - new Date(stats.since).getTime()) / 86_400_000;
  return days >= 1 ? Math.round(stats.scrobbles / days) : null;
}
