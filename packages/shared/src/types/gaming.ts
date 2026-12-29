// GET /api/gaming: Matthew's Steam activity, trimmed to what the site shows
// (apps/api/src/routes/gaming.ts). PlayStation comes from the PSNProfiles
// signature card (an image), not this API.

export type SteamGame = {
  appid: number;
  name: string;
  image: string | null; // header art (460×215), or null
  url: string; // store page
  hours: number; // total
  hours2w?: number; // last two weeks
  lastPlayed?: string | null; // ISO
  sessionStart?: string; // ISO, on nowPlaying only: when this session began (to within ~5 min)
};

export type SteamAchievement = {
  game: string;
  appid: number;
  name: string;
  description: string;
  icon: string | null;
  unlockedAt: string; // ISO
  percent?: number; // share of all players who have it (rarest only)
};

export type SteamProgress = { appid: number; game: string; achieved: number; total: number };

export type GamingStats = {
  steam: {
    profileUrl: string;
    name: string;
    level: number | null;
    since: string | null; // ISO, account creation
    nowPlaying: SteamGame | null;
    lastPlayed: SteamGame | null; // most recent by last-played time
    recent: SteamGame[]; // last two weeks
    top: SteamGame[]; // all-time by hours
    gamesOwned: number;
    totalHours: number;
    achievements: SteamAchievement[]; // latest unlocks across recent games
    progress: SteamProgress[]; // achievement progress in recent games
    rarest: SteamAchievement | null; // lowest global unlock % among recent games' unlocks
    platforms: { label: string; hours: number }[]; // playtime by platform (Steam tracks this since ~2018)
  };
  links: { label: string; url: string }[];
  playstation: { cardImage: string; profileUrl: string };
  fetchedAt: string;
  stale?: boolean; // some part came from an expired copy; a fresh one is being built
  fallback?: boolean; // Steam failed: the last good answer, from D1
};
