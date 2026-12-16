import { Hono } from 'hono';
import {
  MUSIC_PERIODS,
  type MusicPeriod,
  type MusicStats,
  type MusicTop,
  type MusicTopAlbum,
  type MusicTopTrack,
  type MusicTrack,
} from '@portfolio/shared';
import type { Bindings } from '../index';
import { sectionCache } from '../lib/edgeCache';

// Matthew's Last.fm listening for the Playground card, the homepage card and
// the Metal Vocalist line. Last.fm needs an API key, so this runs here with
// the key as a Worker secret (LASTFM_API_KEY) and the username as a var
// (LASTFM_USER).
//
// Each part is cached at the edge for as long as it stays meaningful, and one
// copy is shared by every visitor. Past its fresh time an expired copy is
// still served instantly (up to the stale limit) while a new one is built in
// the background (lib/edgeCache.ts); the response says `stale: true` then, and
// the page asks again a few seconds later.
//                                      fresh   stale limit
//   now playing + recent + profile     90 s    6 h
//   top artists / albums / tracks      1 h     7 days   (per period)
//   plays per week (12 weeks)          1 h     7 days
//   genres: tags per top artist         7 days  30 days  (weighted per period on each request)

const BROWSER_TTL_SECONDS = 60;
const ERROR_TTL_SECONDS = 120;
const PLACEHOLDER_ART = '2a96cbd8b46e442fc41c2b86b821562f'; // Last.fm's grey star
const WEEK_S = 7 * 86400;
// Tags that describe the listener or the year, not the music
const JUNK_TAGS = /^(seen live|favou?rites?|my|\d{2,4}s?|all|albums i own|love|awesome|under \d+ listeners|american|british|swedish|german|usa|uk)$/i;

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
};
const lastfmUrl = (v: unknown) => {
  const s = text(v, 500);
  return /^https:\/\/www\.last\.fm\//.test(s) ? s : 'https://www.last.fm/';
};

type Img = { size?: string; '#text'?: string };
function art(images: Img[] | undefined): string | null {
  const pick = images?.find((i) => i.size === 'extralarge') ?? images?.find((i) => i.size === 'large');
  const url = text(pick?.['#text'], 500);
  // Last.fm serves art from either of these CDN hosts
  return /^https:\/\/lastfm(?:-img)?\.freetls\.fastly\.net\//.test(url) && !url.includes(PLACEHOLDER_ART) ? url : null;
}

type RawTrack = {
  name?: string;
  artist?: { '#text'?: string; name?: string };
  album?: { '#text'?: string };
  image?: Img[];
  url?: string;
  date?: { uts?: string };
  '@attr'?: { nowplaying?: string };
};

const app = new Hono<{ Bindings: Bindings }>();

app.get('/', async (c) => {
  const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
  const { success } = await c.env.MUSIC_LIMIT.limit({ key: ip });
  if (!success) return c.json({ error: 'Slow down' }, 429);

  const key = c.env.LASTFM_API_KEY;
  const user = c.env.LASTFM_USER;
  if (!key || !user) return c.json({ error: 'Music is not configured' }, 503);

  const asked = c.req.query('period') ?? '1month';
  const period: MusicPeriod = (MUSIC_PERIODS as string[]).includes(asked) ? (asked as MusicPeriod) : '1month';
  const cache = caches.default;
  const origin = new URL(c.req.url).origin;

  // After a failure, answer from a short-lived marker instead of retrying
  // Last.fm on every visit while it's down
  const errorKey = new Request(`${origin}/api/music/_cache/error`, { method: 'GET' });
  const lastError = await cache.match(errorKey);
  if (lastError && Date.now() - Number(lastError.headers.get('x-stored-at')) < ERROR_TTL_SECONDS * 1000) {
    return c.json({ error: 'Listening stats are unavailable right now' }, 502, { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` });
  }

  // Cached JSON sections, stale-while-revalidate (lib/edgeCache.ts)
  const sections = sectionCache(c.executionCtx, origin, 'music');
  const section = sections.section;

  const call = async <T>(method: string, extra: Record<string, string> = {}): Promise<T> => {
    const qs = new URLSearchParams({ method, api_key: key, format: 'json', ...extra });
    if (!extra.artist) qs.set('user', user);
    const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${qs}`, { headers: { 'User-Agent': 'matthewsullivan.dev' } });
    const body = (await res.json().catch(() => ({}))) as T & { error?: number; message?: string };
    // Last.fm reports errors in the body (sometimes with a 200)
    if (!res.ok || body.error) throw new Error(`Last.fm ${method}: ${res.status} ${body.error ?? ''} ${body.message ?? ''}`.trim());
    return body;
  };

  const topArtistsFor = async (p: MusicPeriod, limit: number): Promise<MusicTop[]> => {
    const r = await call<{ topartists?: { artist?: { name?: string; playcount?: string; url?: string }[] } }>('user.gettopartists', { period: p, limit: String(limit) });
    return (r.topartists?.artist ?? []).map((a) => ({ name: text(a.name), plays: int(a.playcount), url: lastfmUrl(a.url) })).filter((a) => a.name);
  };

  try {
    const [live, tops, weekly] = await Promise.all([
      // Profile, now playing / recent, and this week's top artist
      section(`live`, 90, 6 * 3600, async () => {
        const [info, recent, week] = await Promise.all([
          call<{ user?: { playcount?: string; registered?: { unixtime?: string }; url?: string } }>('user.getinfo'),
          call<{ recenttracks?: { track?: RawTrack[] | RawTrack } }>('user.getrecenttracks', { limit: '8' }),
          topArtistsFor('7day', 1),
        ]);
        const raw = recent.recenttracks?.track;
        const tracks = (Array.isArray(raw) ? raw : raw ? [raw] : [])
          .map((t): MusicTrack => {
            const nowPlaying = t['@attr']?.nowplaying === 'true';
            const uts = int(t.date?.uts);
            return {
              name: text(t.name),
              artist: text(t.artist?.['#text'] ?? t.artist?.name),
              album: text(t.album?.['#text']),
              image: art(t.image),
              url: lastfmUrl(t.url),
              nowPlaying,
              playedAt: !nowPlaying && uts ? new Date(uts * 1000).toISOString() : null,
            };
          })
          .filter((t) => t.name && t.artist)
          .slice(0, 6);
        const registered = int(info.user?.registered?.unixtime);
        const profile = lastfmUrl(info.user?.url);
        return {
          profileUrl: profile === 'https://www.last.fm/' ? `https://www.last.fm/user/${encodeURIComponent(user)}` : profile,
          scrobbles: int(info.user?.playcount),
          since: registered ? new Date(registered * 1000).toISOString() : null,
          recent: tracks,
          weekTopArtist: week[0] ?? null,
        };
      }),
      // Top artists, albums and tracks for the chosen period
      section(`tops-${period}`, 3600, 7 * 86400, async () => {
        const [artists, albums, tracks] = await Promise.all([
          topArtistsFor(period, 6),
          call<{ topalbums?: { album?: { name?: string; playcount?: string; url?: string; artist?: { name?: string }; image?: Img[] }[] } }>('user.gettopalbums', { period, limit: '9' }),
          call<{ toptracks?: { track?: { name?: string; playcount?: string; url?: string; artist?: { name?: string } }[] } }>('user.gettoptracks', { period, limit: '5' }),
        ]);
        return {
          topArtists: artists,
          topAlbums: (albums.topalbums?.album ?? [])
            .map((a): MusicTopAlbum => ({ name: text(a.name), artist: text(a.artist?.name), plays: int(a.playcount), url: lastfmUrl(a.url), image: art(a.image) }))
            .filter((a) => a.name),
          topTracks: (tracks.toptracks?.track ?? [])
            .map((t): MusicTopTrack => ({ name: text(t.name), artist: text(t.artist?.name), plays: int(t.playcount), url: lastfmUrl(t.url) }))
            .filter((t) => t.name),
        };
      }),
      // Plays per week for the last 12 weeks: getrecenttracks with a date
      // range reports the total in @attr, so each week is one tiny request
      section(`weekly`, 3600, 7 * 86400, async () => {
        const now = Math.floor(Date.now() / 1000);
        const weeks = Array.from({ length: 12 }, (_, i) => {
          const to = now - i * WEEK_S;
          return { from: to - WEEK_S, to };
        }).reverse();
        return Promise.all(
          weeks.map(async ({ from, to }) => {
            const r = await call<{ recenttracks?: { '@attr'?: { total?: string } } }>('user.getrecenttracks', { from: String(from), to: String(to), limit: '1' });
            return { start: new Date(from * 1000).toISOString(), plays: int(r.recenttracks?.['@attr']?.total) };
          }),
        );
      }),
    ]);

    // Genres for the chosen period: tags of its top artists, weighted by plays,
    // so they follow the range picker and move as listening changes. An
    // artist's tags barely change, so they're cached a week per artist and the
    // weighting is redone on every request from the (hourly) tops.
    type Tag = { tag: string; weight: number };
    const tagsFor = (artist: string) =>
      section(`tags-${encodeURIComponent(artist.toLowerCase()).slice(0, 200)}`, 7 * 86400, 30 * 86400, async () => {
        const r = await call<{ toptags?: { tag?: { name?: string; count?: number }[] } }>('artist.gettoptags', { artist });
        return (r.toptags?.tag ?? []).slice(0, 5)
          .map((t): Tag => ({ tag: text(t.name, 40).toLowerCase().trim(), weight: int(t.count) / 100 || 0.01 }))
          .filter((t) => t.tag && !JUNK_TAGS.test(t.tag));
      }).catch(() => [] as Tag[]);
    const weights = new Map<string, number>();
    await Promise.all(
      tops.topArtists.map(async (a) => {
        for (const t of await tagsFor(a.name)) weights.set(t.tag, (weights.get(t.tag) ?? 0) + a.plays * t.weight);
      }),
    );
    const genres = [...weights.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([tag]) => tag);

    const stats: MusicStats = { user, ...live, period, ...tops, weekly, genres, fetchedAt: new Date().toISOString(), ...(sections.stale ? { stale: true } : {}) };
    // A stale answer is re-asked for in a few seconds, so browsers mustn't keep it
    return c.json(stats, 200, { 'Cache-Control': sections.stale ? 'no-store' : `public, max-age=${BROWSER_TTL_SECONDS}` });
  } catch (err) {
    console.error('music:', err instanceof Error ? err.message : err);
    c.executionCtx.waitUntil(cache.put(errorKey, new Response('1', { headers: { 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${ERROR_TTL_SECONDS}` } })));
    return c.json({ error: 'Listening stats are unavailable right now' }, 502, { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` });
  }
});

export default app;
