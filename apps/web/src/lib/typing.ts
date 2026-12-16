import type { TypingBest, TypingRank, TypingStats } from '@portfolio/shared';
import { createLiveStore } from './liveStore';

// Matthew's public Monkeytype profile, fetched from the visitor's browser and
// trimmed to what the site shows. Monkeytype rate-limits per IP (100 profile
// requests an hour) and allows any origin. A Worker route was tried first,
// but Cloudflare's shared egress IPs were always over the limit (429), the
// same reason the CI tile on the live card asks GitHub from the browser.
// The public profile needs no API key.

const USERNAME = 'fr0ggy_p3ngu1n';
const PROFILE_URL = `https://monkeytype.com/profile/${USERNAME}`;
const DAY_MS = 86_400_000;

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const iso = (ms: unknown) => (typeof ms === 'number' && ms > 0 ? new Date(ms).toISOString() : null);

type RawPb = { wpm?: number; acc?: number; consistency?: number; raw?: number; timestamp?: number };
type RawProfile = {
  name?: string;
  addedAt?: number;
  xp?: number;
  streak?: number;
  maxStreak?: number;
  typingStats?: { completedTests?: number; startedTests?: number; timeTyping?: number };
  personalBests?: Record<string, Record<string, RawPb[]>>;
  allTimeLbs?: { time?: Record<string, { english?: { rank?: number; count?: number } }> };
  testActivity?: { testsByDays?: (number | null)[]; lastDay?: number };
};

// Each test length can hold several PBs (per language, punctuation, numbers);
// show the fastest
function bestPerLength(byLength: Record<string, RawPb[]> | undefined): Record<string, TypingBest> {
  const out: Record<string, TypingBest> = {};
  for (const [length, list] of Object.entries(byLength ?? {})) {
    if (!/^\d{1,4}$/.test(length) || !Array.isArray(list) || list.length === 0) continue;
    const top = list.reduce((a, b) => (num(b.wpm) > num(a.wpm) ? b : a));
    const date = iso(top.timestamp);
    if (!num(top.wpm) || !date) continue;
    out[length] = {
      wpm: num(top.wpm),
      acc: num(top.acc),
      consistency: num(top.consistency),
      raw: num(top.raw),
      date,
    };
  }
  return out;
}

function rankFor(p: RawProfile, length: string): TypingRank | null {
  const r = p.allTimeLbs?.time?.[length]?.english;
  return r && num(r.rank) > 0 && num(r.count) > 0 ? { rank: num(r.rank), count: num(r.count) } : null;
}

// testsByDays ends on lastDay (a UTC day timestamp); pad it out to today so
// the heatmap's last square is always today
function activityFor(p: RawProfile): number[] | null {
  const days = p.testActivity?.testsByDays;
  const lastDay = p.testActivity?.lastDay;
  if (!Array.isArray(days) || !days.length || typeof lastDay !== 'number') return null;
  const gap = Math.max(0, Math.floor((Date.now() - lastDay) / DAY_MS));
  return [...days.map((d) => num(d)), ...new Array(gap).fill(0)].slice(-365);
}

export function toTypingStats(p: RawProfile): TypingStats {
  return {
    name: typeof p.name === 'string' ? p.name : USERNAME,
    profileUrl: PROFILE_URL,
    memberSince: iso(p.addedAt),
    xp: num(p.xp),
    streak: num(p.streak),
    maxStreak: num(p.maxStreak),
    testsCompleted: num(p.typingStats?.completedTests),
    testsStarted: num(p.typingStats?.startedTests),
    timeTypingSeconds: Math.round(num(p.typingStats?.timeTyping)),
    best: {
      time: bestPerLength(p.personalBests?.time),
      words: bestPerLength(p.personalBests?.words),
    },
    rank: { time15: rankFor(p, '15'), time60: rankFor(p, '60') },
    activity: activityFor(p),
    fetchedAt: new Date().toISOString(),
  };
}

// One shared copy per page for the Playground card and the Gamer card in
// About, kept current without a reload (lib/liveStore.ts). Monkeytype allows
// 100 profile requests an hour per visitor IP, so this refreshes every 5 min
// while the tab is visible (and on tab return if older than 2 min), not every
// minute like the cards on our own API. A failed load is retried on the next
// tick instead of leaving the card "unavailable" until a reload.
const fetchProfile = () =>
  fetch(`https://api.monkeytype.com/users/${USERNAME}/profile`, { headers: { Accept: 'application/json' }, cache: 'no-store' })
    .then((r) => (r.ok ? (r.json() as Promise<{ data?: RawProfile }>) : null))
    .then((body) => (body?.data ? toTypingStats(body.data) : null));

const useLiveTyping = createLiveStore<'profile', TypingStats>(() => '', () => null, {
  refreshMs: 5 * 60_000,
  revisitMs: 2 * 60_000,
  fetcher: fetchProfile,
});

/** undefined while loading, null if unavailable */
export function useTypingStats(): TypingStats | null | undefined {
  return useLiveTyping('profile');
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
