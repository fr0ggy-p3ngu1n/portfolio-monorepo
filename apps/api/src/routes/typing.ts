import { Hono } from 'hono';
import type { TypingBest, TypingRank, TypingStats } from '@portfolio/shared';
import type { Bindings } from '../index';

// Live typing stats from Matthew's public Monkeytype profile, for the
// Playground card and the Gamer card in About.
//
// The public profile needs no API key. Monkeytype allows 100 profile requests
// an hour, so one trimmed answer is cached at the edge for an hour and shared
// by every visitor; visitors never reach Monkeytype. Same caching approach as
// routes/activity.ts (see the notes there on why expiry is checked in code).

const USERNAME = 'fr0ggy_p3ngu1n';
const PROFILE_URL = `https://monkeytype.com/profile/${USERNAME}`;
const TTL_SECONDS = 3600;
const BROWSER_TTL_SECONDS = 300;
const ERROR_TTL_SECONDS = 300;
const DAY_MS = 86_400_000;

const isCorsHeader = (name: string) => name.startsWith('access-control-') || name === 'vary';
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

const app = new Hono<{ Bindings: Bindings }>();

app.get('/', async (c) => {
  const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
  const { success } = await c.env.TYPING_LIMIT.limit({ key: ip });
  if (!success) return c.json({ error: 'Slow down' }, 429);

  // One entry for everyone; the query string is ignored
  const cacheKey = new Request(new URL('/api/typing', c.req.url).toString(), { method: 'GET' });
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  const storedAt = Number(cached?.headers.get('x-stored-at'));
  const maxAge = (cached?.ok ? TTL_SECONDS : ERROR_TTL_SECONDS) * 1000;
  const hit = cached && storedAt && Date.now() - storedAt < maxAge ? cached : undefined;
  if (hit) {
    const headers = Object.fromEntries([...hit.headers].filter(([name]) => !isCorsHeader(name)));
    headers['cache-control'] = `public, max-age=${BROWSER_TTL_SECONDS}`;
    delete headers['x-stored-at'];
    return c.body(await hit.text(), hit.status as 200 | 502, headers);
  }

  const store = (res: Response) => {
    const copy = new Response(res.clone().body, res);
    for (const name of [...copy.headers.keys()]) {
      if (isCorsHeader(name)) copy.headers.delete(name);
    }
    copy.headers.set('x-stored-at', String(Date.now()));
    c.executionCtx.waitUntil(cache.put(cacheKey, copy));
    res.headers.set('Cache-Control', `public, max-age=${BROWSER_TTL_SECONDS}`);
    return res;
  };

  try {
    const res = await fetch(`https://api.monkeytype.com/users/${USERNAME}/profile`, {
      headers: { 'User-Agent': 'matthewsullivan.dev', Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Monkeytype ${res.status}`);
    const body = (await res.json()) as { data?: RawProfile };
    if (!body.data) throw new Error('Monkeytype: no profile data');
    return store(c.json(toTypingStats(body.data)));
  } catch (err) {
    console.error('typing:', err instanceof Error ? err.message : err);
    return store(c.json({ error: 'Typing stats are unavailable right now' }, 502,
      { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` }));
  }
});

export default app;
