import { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

// My debut album (Bewitched Cadaver is my solo project), playable on the page. Shows the cover and a play button
// first; the Bandcamp or Spotify player (heavy scripts, and Spotify sets
// cookies) only loads when someone presses play. Both hosts are allowed in
// the CSP's frame-src and nothing else is.

const ALBUM = {
  title: 'Barren and Bewitched',
  band: 'Bewitched Cadaver',
  year: 2021,
  tracks: 10,
  cover: '/music/barren-and-bewitched.jpg',
  bandcamp: 'https://bewitchedcadaver.bandcamp.com/album/barren-and-bewitched',
  bandcampId: '289968301',
  spotify: 'https://open.spotify.com/album/4ovh0PPmqfvHw3bSYM4nxO',
  spotifyId: '4ovh0PPmqfvHw3bSYM4nxO',
};

type Source = 'bandcamp' | 'spotify';
const SOURCES: { id: Source; label: string }[] = [
  { id: 'bandcamp', label: 'Bandcamp' },
  { id: 'spotify', label: 'Spotify' },
];
const STORE_KEY = 'album-source';

function savedSource(): Source {
  try { return localStorage.getItem(STORE_KEY) === 'spotify' ? 'spotify' : 'bandcamp'; } catch { return 'bandcamp'; }
}

function playerUrl(source: Source, light: boolean) {
  if (source === 'spotify') return `https://open.spotify.com/embed/album/${ALBUM.spotifyId}?theme=0`;
  // Bandcamp picks its text color from bgcol, so match the site's theme
  const bg = light ? 'ffffff' : '0e0b18';
  return `https://bandcamp.com/EmbeddedPlayer/album=${ALBUM.bandcampId}/size=large/bgcol=${bg}/linkcol=ec4899/artwork=none/tracklist=true/transparent=true/`;
}

export default function AlbumCard({ id }: { id?: string }) {
  const { theme } = useTheme();
  const [source, setSource] = useState<Source>(savedSource);
  const [playing, setPlaying] = useState(false);

  const choose = (s: Source) => {
    setSource(s);
    try { localStorage.setItem(STORE_KEY, s); } catch { /* private mode */ }
  };

  return (
    <div id={id} className="glass rounded-2xl p-6 md:p-7 flex flex-col gap-5 min-w-0 scroll-mt-24">
      <div className="flex flex-col sm:flex-row gap-5 sm:items-center">
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group relative shrink-0 w-full sm:w-40 aspect-square overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-pink-500"
          aria-label={`Play ${ALBUM.title} on ${source === 'spotify' ? 'Spotify' : 'Bandcamp'}`}
        >
          <img src={ALBUM.cover} alt={`${ALBUM.title} album cover`} width={600} height={600} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
          {!playing && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-pink-500 text-white shadow-lg transition-transform group-hover:scale-110">
                <svg viewBox="0 0 24 24" className="h-6 w-6 translate-x-0.5" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 8 5.5Z" /></svg>
              </span>
            </span>
          )}
        </button>

        <div className="min-w-0 flex flex-col gap-3">
          <div>
            <p className="text-xs font-mono text-tx-accent/80">My debut album</p>
            <h3 className="mt-1 text-xl font-semibold text-tx-primary">{ALBUM.title}</h3>
            <p className="text-sm text-tx-secondary mt-0.5">
              {ALBUM.band} · {ALBUM.year} · {ALBUM.tracks} tracks
            </p>
          </div>
          <p className="text-sm text-tx-secondary leading-relaxed">
            Bewitched Cadaver is my solo project. Press play to listen here, or open it on {source === 'spotify' ? 'Spotify' : 'Bandcamp'}.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div role="radiogroup" aria-label="Player" className="inline-flex rounded-full border border-bd-primary p-0.5 text-xs">
              {SOURCES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={source === s.id}
                  onClick={() => choose(s.id)}
                  className={`rounded-full px-3 py-1 transition-colors ${source === s.id ? 'bg-pink-500/15 text-tx-accent' : 'text-tx-secondary hover:text-tx-primary'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <a
              href={source === 'spotify' ? ALBUM.spotify : ALBUM.bandcamp}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-tx-secondary hover:text-tx-accent transition-colors"
            >
              Open on {source === 'spotify' ? 'Spotify' : 'Bandcamp'} ↗
            </a>
          </div>
        </div>
      </div>

      {playing && (
        <iframe
          key={source + theme}
          title={`${ALBUM.title} by ${ALBUM.band} on ${source === 'spotify' ? 'Spotify' : 'Bandcamp'}`}
          src={playerUrl(source, theme === 'light')}
          className="w-full rounded-xl border-0"
          style={{ height: source === 'spotify' ? 352 : 472 }}
          allow={source === 'spotify' ? 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture' : undefined}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}
