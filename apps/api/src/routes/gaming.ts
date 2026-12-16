import { Hono } from 'hono';
import type { GamingStats, SteamAchievement, SteamGame, SteamProgress } from '@portfolio/shared';
import type { Bindings } from '../index';
import { sectionCache } from '../lib/edgeCache';

// Matthew's gaming for the homepage and Playground cards: Steam through its
// official Web API (STEAM_API_KEY secret, STEAM_ID var), plus links to Steam,
// Exophase and PSNProfiles and the PSNProfiles signature card for
// PlayStation (Exophase and PSNProfiles have no public API and sit behind a
// bot check, so they're linked, not read).
//
// Steam limits are per key, so this can run on the Worker. Each part is
// cached at the edge, stale-while-revalidate like routes/music.ts:
//                                      fresh   stale limit
//   now playing + recent two weeks     90 s    6 h
//   library, level, top games          6 h     7 days
//   achievements in recent games       6 h     7 days
//   cover art per game                 7 days  30 days

const BROWSER_TTL_SECONDS = 60;
const ERROR_TTL_SECONDS = 120;
const STEAM = 'https://api.steampowered.com';
const ART_HOST = /^https:\/\/shared(?:\.akamai|\.fastly|\.cloudflare)?\.steamstatic\.com\/store_item_assets\/steam\/apps\/\d+\//;
// Achievement icons: the schema still reports the old steamcdn-a address,
// which 404s for newer games; the community_assets path works for all of them
const ICON_PATH = /^https:\/\/[\w.-]+\/steamcommunity\/public\/images\/apps\/(\d+)\/([0-9a-f]{40})\.jpg$/;
const iconUrl = (raw: string) => {
  const m = raw.match(ICON_PATH);
  return m ? `https://shared.akamai.steamstatic.com/community_assets/images/apps/${m[1]}/${m[2]}.jpg` : null;
};

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const hours = (minutes: unknown) => Math.round((num(minutes) / 60) * 10) / 10;
const iso = (seconds: unknown) => (num(seconds) > 0 ? new Date(num(seconds) * 1000).toISOString() : null);

type OwnedGame = {
  appid?: number; name?: string; playtime_forever?: number; playtime_2weeks?: number; rtime_last_played?: number;
  playtime_windows_forever?: number; playtime_mac_forever?: number; playtime_linux_forever?: number; playtime_deck_forever?: number;
};

const app = new Hono<{ Bindings: Bindings }>();

app.get('/', async (c) => {
  const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
  const { success } = await c.env.GAMING_LIMIT.limit({ key: ip });
  if (!success) return c.json({ error: 'Slow down' }, 429);

  const key = c.env.STEAM_API_KEY;
  const steamId = c.env.STEAM_ID;
  if (!key || !steamId || !/^\d{17}$/.test(steamId)) return c.json({ error: 'Gaming is not configured' }, 503);

  const cache = caches.default;
  const origin = new URL(c.req.url).origin;
  const errorKey = new Request(`${origin}/api/gaming/_cache/error`, { method: 'GET' });
  const lastError = await cache.match(errorKey);
  if (lastError && Date.now() - Number(lastError.headers.get('x-stored-at')) < ERROR_TTL_SECONDS * 1000) {
    return c.json({ error: 'Gaming stats are unavailable right now' }, 502, { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` });
  }

  // Cached JSON sections, stale-while-revalidate (lib/edgeCache.ts)
  const sections = sectionCache(c.executionCtx, origin, 'gaming');
  const { section, peek } = sections;

  const steam = async <T>(path: string, params: Record<string, string> = {}): Promise<T> => {
    const qs = new URLSearchParams({ key, ...params });
    const res = await fetch(`${STEAM}${path}?${qs}`, { headers: { 'User-Agent': 'matthewsullivan.dev' } });
    if (!res.ok) throw new Error(`Steam ${path}: ${res.status}`);
    return res.json() as Promise<T>;
  };

  // Header art: the classic address works for most games; newer releases use
  // per-version paths, which the store API reports. Cached a week per game.
  const artFor = (appid: number) =>
    section(`art-${appid}`, 7 * 86400, 30 * 86400, async () => {
      const plain = `https://shared.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;
      const head = await fetch(plain, { method: 'HEAD' }).catch(() => null);
      if (head?.ok) return plain;
      const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic`).catch(() => null);
      const j = (await r?.json().catch(() => null)) as Record<string, { success?: boolean; data?: { header_image?: string } }> | null;
      const url = text(j?.[appid]?.data?.header_image, 500);
      return ART_HOST.test(url) ? url : null;
    }).catch(() => null);

  const toGame = async (g: OwnedGame): Promise<SteamGame> => {
    const appid = num(g.appid);
    return {
      appid,
      name: text(g.name),
      image: await artFor(appid),
      url: `https://store.steampowered.com/app/${appid}/`,
      hours: hours(g.playtime_forever),
      ...(g.playtime_2weeks ? { hours2w: hours(g.playtime_2weeks) } : {}),
      lastPlayed: iso(g.rtime_last_played),
    };
  };

  try {
    const [live, library] = await Promise.all([
      section('live-v2', 90, 6 * 3600, async () => {
        const [summary, recent] = await Promise.all([
          steam<{ response?: { players?: { personaname?: string; profileurl?: string; timecreated?: number; gameid?: string; gameextrainfo?: string }[] } }>(
            '/ISteamUser/GetPlayerSummaries/v2/', { steamids: steamId }),
          steam<{ response?: { games?: OwnedGame[] } }>('/IPlayerService/GetRecentlyPlayedGames/v1/', { steamid: steamId, count: '6' }),
        ]);
        const p = summary.response?.players?.[0] ?? {};
        const nowId = Number(p.gameid);
        const recentGames = (recent.response?.games ?? []).filter((g) => g.appid && g.name).slice(0, 6);
        // GetRecentlyPlayedGames has no last-played time; GetOwnedGames does,
        // and filtered to these few games it's a small call. This keeps "last
        // played" as fresh as the rest of this section (the library is 6 h).
        const times = recentGames.length
          ? await steam<{ response?: { games?: OwnedGame[] } }>('/IPlayerService/GetOwnedGames/v1/', {
              input_json: JSON.stringify({ steamid: steamId, include_played_free_games: true, appids_filter: recentGames.map((g) => num(g.appid)) }),
            }).catch(() => null)
          : null;
        const rtime = new Map((times?.response?.games ?? []).map((g) => [num(g.appid), g.rtime_last_played]));
        const withTimes = recentGames.map((g) => ({ ...g, rtime_last_played: rtime.get(num(g.appid)) ?? g.rtime_last_played }));
        const newest = withTimes.reduce<OwnedGame | null>((best, g) => (num(g.rtime_last_played) > num(best?.rtime_last_played) ? g : best), null);
        return {
          name: text(p.personaname) || 'fr0ggy_p3ngu1n',
          profileUrl: /^https:\/\/steamcommunity\.com\//.test(text(p.profileurl, 300)) ? text(p.profileurl, 300) : `https://steamcommunity.com/profiles/${steamId}/`,
          since: iso(p.timecreated),
          nowPlaying: nowId && p.gameextrainfo ? await toGame({ appid: nowId, name: p.gameextrainfo }) : null,
          recent: await Promise.all(withTimes.map(toGame)),
          lastPlayed: newest && num(newest.rtime_last_played) ? await toGame(newest) : null,
        };
      }),
      section('library-v2', 6 * 3600, 7 * 86400, async () => {
        const [owned, level] = await Promise.all([
          steam<{ response?: { game_count?: number; games?: OwnedGame[] } }>('/IPlayerService/GetOwnedGames/v1/', {
            steamid: steamId, include_appinfo: '1', include_played_free_games: '1',
          }),
          steam<{ response?: { player_level?: number } }>('/IPlayerService/GetSteamLevel/v1/', { steamid: steamId }).catch(() => null),
        ]);
        const games = (owned.response?.games ?? []).filter((g) => g.appid && g.name);
        const byHours = [...games].sort((a, b) => num(b.playtime_forever) - num(a.playtime_forever));
        const last = games.reduce<OwnedGame | null>((best, g) => (num(g.rtime_last_played) > num(best?.rtime_last_played) ? g : best), null);
        // Playtime by platform. Deck time is also counted as Linux, so Linux
        // here is only what wasn't on a Deck.
        const sum = (k: keyof OwnedGame) => Math.round(games.reduce((s, g) => s + num(g[k]), 0) / 60);
        const deck = sum('playtime_deck_forever');
        const platforms = [
          { label: 'Windows', hours: sum('playtime_windows_forever') },
          { label: 'Steam Deck', hours: deck },
          { label: 'Mac', hours: sum('playtime_mac_forever') },
          { label: 'Linux', hours: Math.max(0, sum('playtime_linux_forever') - deck) },
        ].filter((p) => p.hours > 0).sort((a, b) => b.hours - a.hours);
        return {
          platforms,
          gamesOwned: num(owned.response?.game_count) || games.length,
          totalHours: Math.round(games.reduce((s, g) => s + num(g.playtime_forever), 0) / 60),
          level: level?.response?.player_level ?? null,
          top: await Promise.all(byHours.slice(0, 8).map(toGame)),
          lastPlayed: last ? await toGame(last) : null,
        };
      }),
    ]);

    // Achievements in the recently played games: latest unlocks + progress
    // If every game's request failed, cache that briefly (10 min) rather than
    // caching an empty list for 6 h, and log why
    const failures: string[] = [];
    type Achievements = { latest: SteamAchievement[]; progress: SteamProgress[]; rarest: SteamAchievement | null };
    const empty: Achievements = { latest: [], progress: [], rarest: null };
    const achievements = (await peek<Achievements>('achievements-failed', 600)) ?? await section('achievements-v4', 6 * 3600, 7 * 86400, async () => {
      const games = live.recent.slice(0, 5);
      const perGame = await Promise.all(games.map(async (g) => {
        const [mine, schema, global] = await Promise.all([
          steam<{ playerstats?: { achievements?: { apiname?: string; achieved?: number; unlocktime?: number; name?: string; description?: string }[] } }>(
            '/ISteamUserStats/GetPlayerAchievements/v1/', { steamid: steamId, appid: String(g.appid), l: 'english' })
            .catch((err) => { failures.push(`${g.appid}: ${err instanceof Error ? err.message : err}`); return null; }),
          steam<{ game?: { availableGameStats?: { achievements?: { name?: string; displayName?: string; description?: string; icon?: string }[] } } }>(
            '/ISteamUserStats/GetSchemaForGame/v2/', { appid: String(g.appid), l: 'english' })
            .catch((err) => { failures.push(`${g.appid} schema: ${err instanceof Error ? err.message : err}`); return null; }),
          // Share of all players with each achievement, for "rarest unlock"; optional
          steam<{ achievementpercentages?: { achievements?: { name?: string; percent?: string | number }[] } }>(
            '/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/', { gameid: String(g.appid) })
            .catch(() => null),
        ]);
        const percents = new Map((global?.achievementpercentages?.achievements ?? []).map((a) => [a.name, Number(a.percent)]));
        const list = mine?.playerstats?.achievements ?? [];
        if (!list.length) return null;
        const icons = new Map((schema?.game?.availableGameStats?.achievements ?? []).map((a) => [a.name, a]));
        const unlocked = list.filter((a) => a.achieved && num(a.unlocktime) > 0).map((a): SteamAchievement => {
          const s = icons.get(a.apiname);
          const icon = iconUrl(text(s?.icon, 500));
          return {
            game: g.name,
            appid: g.appid,
            name: text(a.name || s?.displayName, 120),
            description: text(a.description || s?.description, 200),
            icon,
            unlockedAt: iso(a.unlocktime)!,
            ...(Number.isFinite(percents.get(a.apiname)) ? { percent: Math.round(percents.get(a.apiname)! * 10) / 10 } : {}),
          };
        });
        const progress: SteamProgress = { appid: g.appid, game: g.name, achieved: list.filter((a) => a.achieved).length, total: list.length };
        return { unlocked, progress };
      }));
      const ok = perGame.filter((x): x is NonNullable<typeof x> => !!x);
      if (failures.length) console.error('gaming achievements:', failures.join(' | '));
      if (!ok.length && failures.length) throw new Error('achievements unavailable');
      const all = ok.flatMap((x) => x.unlocked);
      const rarest = all.filter((a) => a.percent != null).sort((a, b) => a.percent! - b.percent!)[0] ?? null;
      return {
        // percent is only shown on the rarest one
        latest: [...all].sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt)).slice(0, 6).map(({ percent: _p, ...a }) => a),
        progress: ok.map((x) => x.progress),
        rarest,
      };
    }).catch(() => section('achievements-failed', 600, 600, async () => empty));

    const stats: GamingStats = {
      steam: {
        profileUrl: live.profileUrl,
        name: live.name,
        level: library.level,
        since: live.since,
        nowPlaying: live.nowPlaying,
        // Older cached live copies have no lastPlayed; the library's is up to 6 h old
        lastPlayed: live.lastPlayed ?? library.lastPlayed,
        recent: live.recent,
        top: library.top,
        gamesOwned: library.gamesOwned,
        totalHours: library.totalHours,
        achievements: achievements.latest,
        progress: achievements.progress,
        rarest: achievements.rarest ?? null,
        platforms: library.platforms ?? [],
      },
      links: [
        { label: 'Steam', url: live.profileUrl },
        { label: 'Exophase', url: 'https://www.exophase.com/user/fr0ggy_p3ngu1n/' },
        { label: 'PSNProfiles', url: 'https://psnprofiles.com/fr0ggy_p3ngu1n' },
      ],
      playstation: {
        cardImage: 'https://card.psnprofiles.com/1/fr0ggy_p3ngu1n.png',
        profileUrl: 'https://psnprofiles.com/fr0ggy_p3ngu1n',
      },
      fetchedAt: new Date().toISOString(),
      ...(sections.stale ? { stale: true } : {}),
    };
    // A stale answer is re-asked for in a few seconds, so browsers mustn't keep it
    return c.json(stats, 200, { 'Cache-Control': sections.stale ? 'no-store' : `public, max-age=${BROWSER_TTL_SECONDS}` });
  } catch (err) {
    console.error('gaming:', err instanceof Error ? err.message : err);
    c.executionCtx.waitUntil(cache.put(errorKey, new Response('1', { headers: { 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${ERROR_TTL_SECONDS}` } })));
    return c.json({ error: 'Gaming stats are unavailable right now' }, 502, { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` });
  }
});

export default app;
