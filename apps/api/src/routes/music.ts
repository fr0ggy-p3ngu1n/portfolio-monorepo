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

// Matthew's Last.fm listening for the Playground card, the homepage card and
// the Metal Vocalist line. Last.fm needs an API key, so this runs here with
// the key as a Worker secret (LASTFM_API_KEY) and the username as a var
// (LASTFM_USER).
//
// Each part is cached at the edge for as long as it stays meaningful, and one
// copy is shared by every visitor:
//   now playing + recent + profile     90 s
//   top artists / albums / tracks      1 h, per period
//   plays per week (12 weeks)          1 h
//   genres (tags of top artists)       24 h
// Expiry is checked in code (x-stored-at), because Cloudflare keeps cache
// entries longer than max-age (see routes/activity.ts).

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

  // Cached JSON section: fresh copy if younger than ttl, else rebuild
  async function section<T>(name: string, ttlSeconds: number, build: () => Promise<T>): Promise<T> {
    const cacheKey = new Request(`${origin}/api/music/_cache/${name}`, { method: 'GET' });
    const hit = await cache.match(cacheKey);
    const storedAt = Number(hit?.headers.get('x-stored-at'));
    if (hit && storedAt && Date.now() - storedAt < ttlSeconds * 1000) return hit.json() as Promise<T>;
    const value = await build();
    c.executionCtx.waitUntil(
      cache.put(cacheKey, new Response(JSON.stringify(value), {
        headers: { 'content-type': 'application/json', 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${ttlSeconds}` },
      })),
    );
    return value;
  }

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
      section(`live`, 90, async () => {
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
      section(`tops-${period}`, 3600, async () => {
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
      section(`weekly`, 3600, async () => {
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

    // Genres from the top artists of the last 12 months, weighted by plays
    const genres = await section(`genres`, 86400, async () => {
      const artists = await topArtistsFor('12month', 8);
      const weights = new Map<string, number>();
      await Promise.all(
        artists.map(async (a) => {
          const r = await call<{ toptags?: { tag?: { name?: string; count?: number }[] } }>('artist.gettoptags', { artist: a.name }).catch(() => null);
          for (const t of (r?.toptags?.tag ?? []).slice(0, 5)) {
            const tag = text(t.name, 40).toLowerCase().trim();
            if (!tag || JUNK_TAGS.test(tag)) continue;
            weights.set(tag, (weights.get(tag) ?? 0) + a.plays * (int(t.count) / 100 || 0.01));
          }
        }),
      );
      return [...weights.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([tag]) => tag);
    }).catch(() => [] as string[]);

    const stats: MusicStats = { user, ...live, period, ...tops, weekly, genres, fetchedAt: new Date().toISOString() };
    return c.json(stats, 200, { 'Cache-Control': `public, max-age=${BROWSER_TTL_SECONDS}` });
  } catch (err) {
    console.error('music:', err instanceof Error ? err.message : err);
    c.executionCtx.waitUntil(cache.put(errorKey, new Response('1', { headers: { 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${ERROR_TTL_SECONDS}` } })));
    return c.json({ error: 'Listening stats are unavailable right now' }, 502, { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` });
  }
});

export default app;
