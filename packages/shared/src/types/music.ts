// GET /api/music: Matthew's Last.fm listening, trimmed to what the site shows
// (apps/api/src/routes/music.ts).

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

export type MusicStats = {
  user: string;
  profileUrl: string;
  scrobbles: number;
  since: string | null; // ISO, Last.fm account creation
  recent: MusicTrack[]; // newest first; recent[0] may be now playing
  topArtists: MusicTop[]; // last 30 days
  topTracks: (MusicTop & { artist: string })[]; // last 30 days
  fetchedAt: string;
};
