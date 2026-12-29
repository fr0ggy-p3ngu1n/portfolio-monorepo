import { Hono, type Context } from 'hono';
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
//   achievements, per game             1 h     7 days  (5 min for the game being played)
//   achievement names, icons, rarity   1 day   7 days
// Total hours and most played are topped up from the live section, so time
// played since the library was fetched still counts.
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

// ─── Session length ────────────────────────────────────────────────────────────
// Steam never says when a session started: rtime_last_played is written when
// a game is closed (each game's last unlock lands just before it). So a cron
// trigger (every 5 min, see index.ts) and every live refresh record when a
// game first shows as being played, in the Setting table under this key, and
// clear it when nothing is.
const SESSION_KEY = 'steam-session';
type Session = { appid: number; since: number }; // since: ms

async function readSession(db: D1Database): Promise<Session | null> {
  const row = await db.prepare('SELECT value FROM Setting WHERE key = ?').bind(SESSION_KEY).first<{ value: string }>().catch(() => null);
  try { return row ? (JSON.parse(row.value) as Session) : null; } catch { return null; }
}

/** Records or clears the session for whatever is being played; returns it */
export async function noteSession(db: D1Database, playingAppid: number): Promise<Session | null> {
  const current = await readSession(db);
  if (!playingAppid) {
    if (current) await db.prepare('DELETE FROM Setting WHERE key = ?').bind(SESSION_KEY).run().catch(() => undefined);
    return null;
  }
  if (current?.appid === playingAppid) return current;
  const next: Session = { appid: playingAppid, since: Date.now() };
  await db
    .prepare('INSERT INTO Setting (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt')
    .bind(SESSION_KEY, JSON.stringify(next), new Date().toISOString())
    .run()
    .catch(() => undefined);
  return next;
}

/** For the cron trigger: just the "what's being played" check, one Steam call */
export async function trackSteamSession(env: Bindings) {
  if (!env.STEAM_API_KEY || !env.STEAM_ID) return;
  const qs = new URLSearchParams({ key: env.STEAM_API_KEY, steamids: env.STEAM_ID });
  const res = await fetch(`${STEAM}/ISteamUser/GetPlayerSummaries/v2/?${qs}`, { headers: { 'User-Agent': 'matthewsullivan.dev' } });
  if (!res.ok) throw new Error(`Steam GetPlayerSummaries: ${res.status}`);
  const j = (await res.json()) as { response?: { players?: { gameid?: string }[] } };
  await noteSession(env.DB, Number(j.response?.players?.[0]?.gameid) || 0);
}

// ─── Last good answer ──────────────────────────────────────────────────────────
// The edge cache is per data center, so a visitor in a data center with no
// copy yet waits on Steam, and one failed Steam call used to mean a 502 (and
// no Gaming card) there for two minutes. The last complete answer is also
// kept in D1, which every data center shares, and served (marked `fallback`)
// when Steam fails. Written at most every 10 minutes.
const LAST_GOOD_KEY = 'gaming-last-good';
const LAST_GOOD_EVERY_MS = 10 * 60 * 1000;

async function saveLastGood(db: D1Database, stats: unknown) {
  const now = new Date();
  // The WHERE skips the write (0 rows) while the stored copy is recent
  await db
    .prepare(
      `INSERT INTO Setting (key, value, updatedAt) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt
       WHERE Setting.updatedAt < ?`,
    )
    .bind(LAST_GOOD_KEY, JSON.stringify(stats), now.toISOString(), new Date(now.getTime() - LAST_GOOD_EVERY_MS).toISOString())
    .run();
}

async function lastGood(db: D1Database): Promise<Record<string, unknown> | null> {
  const row = await db.prepare('SELECT value FROM Setting WHERE key = ?').bind(LAST_GOOD_KEY).first<{ value: string }>().catch(() => null);
  try { return row ? (JSON.parse(row.value) as Record<string, unknown>) : null; } catch { return null; }
}

/** The last good answer if there is one, else the 502 */
async function unavailable(c: Context<{ Bindings: Bindings }>) {
  const saved = await lastGood(c.env.DB);
  if (saved) return c.json({ ...saved, fallback: true }, 200, { 'Cache-Control': 'public, max-age=60' });
  return c.json({ error: 'Gaming stats are unavailable right now' }, 502, { 'Cache-Control': `public, max-age=${ERROR_TTL_SECONDS}` });
}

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
    return unavailable(c);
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
      section('live-v4', 90, 6 * 3600, async () => {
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
        // The game being played now is asked for too: GetPlayerSummaries only
        // names it, so without this its total showed as 0 hours.
        const ids = [...new Set([...recentGames.map((g) => num(g.appid)), ...(nowId > 0 ? [nowId] : [])])];
        const times = ids.length
          ? await steam<{ response?: { games?: OwnedGame[] } }>('/IPlayerService/GetOwnedGames/v1/', {
              input_json: JSON.stringify({ steamid: steamId, include_played_free_games: true, appids_filter: ids }),
            }).catch(() => null)
          : null;
        const owned = new Map((times?.response?.games ?? []).map((g) => [num(g.appid), g]));
        const withTimes = recentGames.map((g) => {
          const o = owned.get(num(g.appid));
          return { ...g, rtime_last_played: o?.rtime_last_played ?? g.rtime_last_played, playtime_forever: Math.max(num(g.playtime_forever), num(o?.playtime_forever)) };
        });
        const newest = withTimes.reduce<OwnedGame | null>((best, g) => (num(g.rtime_last_played) > num(best?.rtime_last_played) ? g : best), null);
        const nowRecent = withTimes.find((g) => num(g.appid) === nowId);
        const nowOwned = owned.get(nowId);
        // Raw minutes per game, to top up the library's total and most played
        const session = await noteSession(c.env.DB, nowId && p.gameextrainfo ? nowId : 0);
        const minutes = Object.fromEntries([...withTimes, ...(nowOwned ? [nowOwned] : [])].map((g) => [num(g.appid), num(g.playtime_forever)]));
        return {
          name: text(p.personaname) || 'fr0ggy_p3ngu1n',
          profileUrl: /^https:\/\/steamcommunity\.com\//.test(text(p.profileurl, 300)) ? text(p.profileurl, 300) : `https://steamcommunity.com/profiles/${steamId}/`,
          since: iso(p.timecreated),
          nowPlaying: nowId && p.gameextrainfo
            ? await toGame({
                appid: nowId,
                name: p.gameextrainfo,
                playtime_forever: Math.max(num(nowRecent?.playtime_forever), num(nowOwned?.playtime_forever)),
                playtime_2weeks: nowRecent?.playtime_2weeks,
                rtime_last_played: nowOwned?.rtime_last_played,
              }).then((g) => (session ? { ...g, sessionStart: new Date(session.since).toISOString() } : g))
            : null,
          minutes,
          recent: await Promise.all(withTimes.map(toGame)),
          lastPlayed: newest && num(newest.rtime_last_played) ? await toGame(newest) : null,
        };
      }),
      section('library-v3', 6 * 3600, 7 * 86400, async () => {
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
          totalMinutes: games.reduce((s, g) => s + num(g.playtime_forever), 0),
          minutes: Object.fromEntries(games.filter((g) => num(g.playtime_forever) > 0).map((g) => [num(g.appid), num(g.playtime_forever)])) as Record<string, number>,
          level: level?.response?.player_level ?? null,
          // A few spare, in case live playtime reorders them
          top: await Promise.all(byHours.slice(0, 12).map(toGame)),
          lastPlayed: last ? await toGame(last) : null,
        };
      }),
    ]);

    // Achievements in the game being played and the recently played ones:
    // latest unlocks, progress and the rarest unlock of the last two weeks.
    // Each game is its own section, so the one being played refreshes every
    // 5 min and the rest hourly; names, icons and rarity are cached a day.
    // A game with no achievements (Steam answers 400) is cached as null. A
    // failed game is skipped for 10 min rather than asked for every request.
    type Unlock = SteamAchievement & { percent?: number };
    type GameAchievements = { unlocked: Unlock[]; progress: SteamProgress } | null;
    type Meta = { names: Record<string, { displayName?: string; description?: string; icon?: string }>; percents: Record<string, number> };
    const failures: string[] = [];
    const metaFor = (appid: number) =>
      section<Meta>(`achmeta-${appid}`, 86400, 7 * 86400, async () => {
        const [schema, global] = await Promise.all([
          steam<{ game?: { availableGameStats?: { achievements?: { name?: string; displayName?: string; description?: string; icon?: string }[] } } }>(
            '/ISteamUserStats/GetSchemaForGame/v2/', { appid: String(appid), l: 'english' }).catch(() => null),
          // Share of all players with each achievement, for "rarest unlock"; optional
          steam<{ achievementpercentages?: { achievements?: { name?: string; percent?: string | number }[] } }>(
            '/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/', { gameid: String(appid) }).catch(() => null),
        ]);
        const names: Meta['names'] = {};
        for (const a of schema?.game?.availableGameStats?.achievements ?? []) if (a.name) names[a.name] = { displayName: a.displayName, description: a.description, icon: a.icon };
        const percents: Meta['percents'] = {};
        for (const a of global?.achievementpercentages?.achievements ?? []) if (a.name && Number.isFinite(Number(a.percent))) percents[a.name] = Number(a.percent);
        return { names, percents };
      }).catch((): Meta => ({ names: {}, percents: {} }));
    const achievementsFor = async (g: { appid: number; name: string }, playing: boolean): Promise<GameAchievements> => {
      // Some games (early access especially) answer 500 every time; ask those
      // again hourly, or every 5 min while being played
      if (await peek(`ach-failed-${g.appid}`, playing ? 300 : 3600)) return null;
      return section<GameAchievements>(`ach-${g.appid}`, playing ? 300 : 3600, 7 * 86400, async () => {
        const qs = new URLSearchParams({ key, steamid: steamId, appid: String(g.appid), l: 'english' });
        const res = await fetch(`${STEAM}/ISteamUserStats/GetPlayerAchievements/v1/?${qs}`, { headers: { 'User-Agent': 'matthewsullivan.dev' } });
        if (res.status === 400) return null; // "Requested app has no stats"
        if (!res.ok) throw new Error(`Steam GetPlayerAchievements: ${res.status}`);
        const mine = (await res.json()) as { playerstats?: { achievements?: { apiname?: string; achieved?: number; unlocktime?: number; name?: string; description?: string }[] } };
        const list = mine.playerstats?.achievements ?? [];
        if (!list.length) return null;
        const meta = await metaFor(g.appid);
        const unlocked = list.filter((a) => a.achieved && num(a.unlocktime) > 0).map((a): Unlock => {
          const m = a.apiname ? meta.names[a.apiname] : undefined;
          const percent = a.apiname ? meta.percents[a.apiname] : undefined;
          return {
            game: g.name,
            appid: g.appid,
            name: text(a.name || m?.displayName, 120),
            description: text(a.description || m?.description, 200),
            icon: iconUrl(text(m?.icon, 500)),
            unlockedAt: iso(a.unlocktime)!,
            ...(percent != null ? { percent: Math.round(percent * 10) / 10 } : {}),
          };
        });
        return { unlocked, progress: { appid: g.appid, game: g.name, achieved: list.filter((a) => a.achieved).length, total: list.length } };
      }).catch((err) => {
        failures.push(`${g.appid}: ${err instanceof Error ? err.message : err}`);
        c.executionCtx.waitUntil(section(`ach-failed-${g.appid}`, 0, 3600, async () => true).catch(() => undefined));
        return null;
      });
    };
    const achievementGames = [...(live.nowPlaying ? [live.nowPlaying] : []), ...live.recent]
      .filter((g, i, all) => all.findIndex((x) => x.appid === g.appid) === i)
      .slice(0, 6);
    const perGame = (await Promise.all(achievementGames.map((g) => achievementsFor(g, g.appid === live.nowPlaying?.appid))))
      .filter((x): x is NonNullable<GameAchievements> => !!x);
    if (failures.length) console.error('gaming achievements:', failures.join(' | '));
    const unlocks = perGame.flatMap((x) => x.unlocked);
    const twoWeeksAgo = new Date(Date.now() - 14 * 86400_000).toISOString();
    const achievements = {
      // percent is only shown on the rarest one
      latest: [...unlocks].sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt)).slice(0, 6).map(({ percent: _p, ...a }) => a),
      progress: perGame.map((x) => x.progress),
      rarest: unlocks.filter((a) => a.percent != null && a.unlockedAt >= twoWeeksAgo).sort((a, b) => a.percent! - b.percent!)[0] ?? null,
    };

    // The library is up to 6 h old; top it up with live playtime
    const liveMinutes: Record<string, number> = live.minutes ?? {};
    const libMinutes: Record<string, number> = library.minutes ?? {};
    const extraMinutes = Object.entries(liveMinutes).reduce((n, [id, m]) => n + Math.max(0, m - (libMinutes[id] ?? 0)), 0);
    const totalHours = library.totalMinutes != null ? Math.round((library.totalMinutes + extraMinutes) / 60) : (library as { totalHours?: number }).totalHours ?? 0;
    const top = library.top
      .map((g) => (liveMinutes[g.appid] != null ? { ...g, hours: Math.max(g.hours, hours(liveMinutes[g.appid])) } : g))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 8);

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
        top,
        gamesOwned: library.gamesOwned,
        totalHours,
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
    if (!sections.stale) c.executionCtx.waitUntil(saveLastGood(c.env.DB, stats).catch((err) => console.error('gaming last-good:', err instanceof Error ? err.message : err)));
    // A stale answer is re-asked for in a few seconds, so browsers mustn't keep it
    return c.json(stats, 200, { 'Cache-Control': sections.stale ? 'no-store' : `public, max-age=${BROWSER_TTL_SECONDS}` });
  } catch (err) {
    console.error('gaming:', err instanceof Error ? err.message : err);
    c.executionCtx.waitUntil(cache.put(errorKey, new Response('1', { headers: { 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${ERROR_TTL_SECONDS}` } })));
    return unavailable(c);
  }
});

export default app;
