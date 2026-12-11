import { useEffect, useState } from 'react';

// GitHub contribution calendar + latest public commits, shared by the
// homepage Shipping card and the Playground's Shipping activity card. Live
// from /api/activity (cached 5 minutes at the edge); if that fails, the
// snapshot baked in at build time (scripts/activity.mjs → /activity.json).

export type Day = { date: string; count: number };
export type Commit = { repo: string; message: string; sha: string; url: string; date: string };
export type Activity = { generatedAt: string | null; total: number; weeks: Day[][]; recent: Commit[] };

export const GITHUB_PROFILE = 'https://github.com/fr0ggy-p3ngu1n';
export const LEVELS = ['bg-bd-primary/50', 'bg-pink-500/30', 'bg-pink-500/55', 'bg-pink-500/80', 'bg-pink-500'];

// One request per page load, however many cards ask
let request: Promise<Activity> | null = null;

function loadActivity(): Promise<Activity> {
  const load = (url: string) =>
    fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.json() as Promise<Activity>;
    });
  request ??= load(`${import.meta.env.VITE_API_URL ?? ''}/api/activity`).catch(() => load('/activity.json'));
  return request;
}

/** `data` once loaded; `missing` if neither source had a calendar */
export function useActivity() {
  const [data, setData] = useState<Activity | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    loadActivity()
      .then((d) => live && (d.weeks.length ? setData(d) : setMissing(true)))
      .catch(() => live && setMissing(true));
    return () => { live = false; };
  }, []);
  return { data, missing };
}

// Shade by quartile among active days, the way GitHub's own grid does, so
// one very busy day doesn't wash out the rest
export function thresholds(days: Day[]) {
  const active = days.map((d) => d.count).filter((n) => n > 0).sort((a, b) => a - b);
  if (!active.length) return [1, 1, 1];
  const q = (f: number) => active[Math.min(active.length - 1, Math.floor(f * active.length))];
  return [q(0.25), q(0.5), q(0.75)];
}

export function level(count: number, [q1, q2, q3]: number[]) {
  if (count === 0) return 0;
  return count <= q1 ? 1 : count <= q2 ? 2 : count <= q3 ? 3 : 4;
}

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export const commitHref = (c: Commit) => (c.url.startsWith('https://github.com/') ? c.url : GITHUB_PROFILE);
export const shortRepo = (repo: string) => repo.replace(/^fr0ggy-p3ngu1n\//, '');

/** Days in a row with a contribution, ending today or (if today is quiet so far) yesterday */
export function streak(days: Day[]) {
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let n = 0;
  while (i >= 0 && days[i].count > 0) { n++; i--; }
  return n;
}
