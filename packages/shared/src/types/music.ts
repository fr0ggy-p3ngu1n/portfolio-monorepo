// GET /api/music?period=7day|1month|12month|overall: Matthew's Last.fm
// listening, trimmed to what the site shows (apps/api/src/routes/music.ts).

export type MusicPeriod = '7day' | '1month' | '12month' | 'overall';
export const MUSIC_PERIODS: MusicPeriod[] = ['7day', '1month', '12month', 'overall'];

export type MusicTrack = {
  name: string;
  artist: string;
  album: string;
  image: string | null; // https album art, or null
  url: string; // last.fm track page
  nowPlaying: boolean;
  playedAt: string | null; // ISO; null while now playing
};

export type MusicTop = { name: string; plays: number; url: string };
export type MusicTopTrack = MusicTop & { artist: string };
export type MusicTopAlbum = MusicTop & { artist: string; image: string | null };

export type MusicStats = {
  user: string;
  profileUrl: string;
  scrobbles: number;
  since: string | null; // ISO, Last.fm account creation
  recent: MusicTrack[]; // newest first; recent[0] may be now playing
  weekTopArtist: MusicTop | null; // most played artist in the last 7 days
  period: MusicPeriod;
  topArtists: MusicTop[];
  topAlbums: MusicTopAlbum[];
  topTracks: MusicTopTrack[];
  weekly: { start: string; plays: number }[]; // last 12 weeks, oldest first
  genres: string[]; // most common tags across top artists
  fetchedAt: string;
  stale?: boolean; // some part came from an expired copy; a fresh one is being built
};
