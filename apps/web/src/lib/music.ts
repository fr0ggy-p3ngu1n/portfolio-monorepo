import type { MusicPeriod, MusicStats } from '@portfolio/shared';
import { createLiveStore } from './liveStore';
import { prerenderedMusic } from './prerendered';

// /api/music (Last.fm via the Worker; edge-cached per section). One shared
// copy per time range per page, used by every music card and the line on the
// Metal Vocalist card, kept current without a reload (see liveStore.ts). The
// default range starts from the copy baked in at build time.
const useLiveMusic = createLiveStore<MusicPeriod, MusicStats>(
  (p) => `${import.meta.env.VITE_API_URL ?? ''}/api/music?period=${p}`,
  (p) => (p === '1month' ? prerenderedMusic() : null),
);

/** undefined while loading, null if unavailable or not configured */
export function useMusicStats(period: MusicPeriod = '1month'): MusicStats | null | undefined {
  return useLiveMusic(period);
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
