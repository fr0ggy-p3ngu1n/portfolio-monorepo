import { Hono } from 'hono';
import type { MusicStats, MusicTop, MusicTrack } from '@portfolio/shared';
import type { Bindings } from '../index';

// Matthew's Last.fm listening for the Playground card and the Metal Vocalist
// card in About. Last.fm needs an API key, so this runs here with the key as
// a Worker secret (LASTFM_API_KEY) and the username as a var (LASTFM_USER).
// One trimmed answer is cached at the edge for 90 s and shared by everyone,
// so the site makes at most ~4 Last.fm calls a minute however busy it is.
// Same caching approach as routes/activity.ts.

const TTL_SECONDS = 90;
const BROWSER_TTL_SECONDS = 60;
const ERROR_TTL_SECONDS = 120;
// Last.fm's grey star placeholder, served when a track has no art
const PLACEHOLDER_ART = '2a96cbd8b46e442fc41c2b86b821562f';

const isCorsHeader = (name: string) => name.startsWith('access-control-') || name === 'vary';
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

  const cacheKey = new Request(new URL('/api/music', c.req.url).toString(), { method: 'GET' });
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

  const call = async <T>(method: string, extra: Record<string, string> = {}): Promise<T> => {
    const qs = new URLSearchParams({ method, user, api_key: key, format: 'json', ...extra });
    const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${qs}`, {
      headers: { 'User-Agent': 'matthewsullivan.dev' },
    });
    const body = (await res.json().catch(() => ({}))) as T & { error?: number; message?: string };
    // Last.fm reports errors in the body (sometimes with a 200)
    if (!res.ok || body.error) throw new Error(`Last.fm ${method}: ${res.status} ${body.error ?? ''} ${body.message ?? ''}`.trim());
    return body;
  };

  try {
    const [info, recent, artists, tracks] = await Promise.all([
      call<{ user?: { playcount?: string; registered?: { unixtime?: string }; url?: string } }>('user.getinfo'),
      call<{ recenttracks?: { track?: RawTrack[] | RawTrack } }>('user.getrecenttracks', { limit: '8' }),
      call<{ topartists?: { artist?: { name?: string; playcount?: string; url?: string }[] } }>('user.gettopartists', { period: '1month', limit: '6' }),
      call<{ toptracks?: { track?: { name?: string; playcount?: string; url?: string; artist?: { name?: string } }[] } }>('user.gettoptracks', { period: '1month', limit: '5' }),
    ]);

    const rawRecent = recent.recenttracks?.track;
    const recentList = (Array.isArray(rawRecent) ? rawRecent : rawRecent ? [rawRecent] : [])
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

    const top = (list: { name?: string; playcount?: string; url?: string }[] | undefined): MusicTop[] =>
      (list ?? []).map((a) => ({ name: text(a.name), plays: int(a.playcount), url: lastfmUrl(a.url) })).filter((a) => a.name);

    const registered = int(info.user?.registered?.unixtime);
    const stats: MusicStats = {
      user,
      profileUrl: lastfmUrl(info.user?.url) === 'https://www.last.fm/' ? `https://www.last.fm/user/${encodeURIComponent(user)}` : lastfmUrl(info.user?.url),
      scrobbles: int(info.user?.playcount),
      since: registered ? new Date(registered * 1000).toISOString() : null,
      recent: recentList,
      topArtists: top(artists.topartists?.artist),
      topTracks: (tracks.toptracks?.track ?? [])
        .map((t) => ({ name: text(t.name), artist: text(t.artist?.name), plays: int(t.playcount), url: lastfmUrl(t.url) }))
        .filter((t) => t.name),
      fetchedAt: new Date().toISOString(),
    };
    return store(c.json(stats));
  } catch (err) {
    console.error('music:', err instanceof Error ? err.message : err);
    return store(c.json({ error: 'Listening stats are unavailable right now' }, 502,
      { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` }));
  }
});

export default app;
