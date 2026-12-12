import type { GamingStats, MusicStats, NowData, Project } from '@portfolio/shared';

// Data baked into the page at build time (see scripts/prerender.mjs), so the
// homepage renders immediately instead of waiting on the API. The server render
// seeds it directly; in the browser it's read from JSON script tags.
let projectSeed: Project[] | null = null;
let nowSeed: NowData | null = null;
let musicSeed: MusicStats | null = null;
let gamingSeed: GamingStats | null = null;

export function seedProjects(projects: Project[]) {
  projectSeed = projects;
}

export function seedNow(now: NowData | null) {
  nowSeed = now;
}

export function seedStats(music: MusicStats | null, gaming: GamingStats | null) {
  musicSeed = music;
  gamingSeed = gaming;
}

function readScript<T>(id: string): T | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById(id);
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return null;
  }
}

export function prerenderedProjects(): Project[] | null {
  return projectSeed ?? readScript<Project[]>('prerendered-projects');
}

export function prerenderedNow(): NowData | null {
  return nowSeed ?? readScript<NowData>('prerendered-now');
}

// Music and gaming snapshots are hours old by the time anyone sees them, so
// they never claim something is playing right now: a "now playing" track
// becomes "last played" at the time of the snapshot. The live copy replaces
// them within a second of the page loading.
export function prerenderedMusic(): MusicStats | null {
  const s = musicSeed ?? readScript<MusicStats>('prerendered-music');
  if (!s) return null;
  return { ...s, recent: s.recent.map((t) => (t.nowPlaying ? { ...t, nowPlaying: false, playedAt: t.playedAt ?? s.fetchedAt } : t)) };
}

export function prerenderedGaming(): GamingStats | null {
  const s = gamingSeed ?? readScript<GamingStats>('prerendered-gaming');
  if (!s) return null;
  return { ...s, steam: { ...s.steam, nowPlaying: null } };
}
