import type { GamingStats } from '@portfolio/shared';
import { createLiveStore } from './liveStore';
import { prerenderedGaming } from './prerendered';

// /api/gaming (Steam via the Worker, edge-cached per section). One shared
// copy per page for the Gaming cards and the Gamer card line, starting from
// the copy baked in at build time and kept current without a reload (see
// liveStore.ts).
const useLiveGaming = createLiveStore<'steam', GamingStats>(
  () => `${import.meta.env.VITE_API_URL ?? ''}/api/gaming`,
  () => prerenderedGaming(),
);

/** undefined while loading, null if unavailable or not configured */
export function useGamingStats(): GamingStats | null | undefined {
  return useLiveGaming('steam');
}

export const fmtHours = (h: number) => (h >= 100 ? Math.round(h).toLocaleString('en-US') : h.toFixed(h < 10 ? 1 : 0));
