import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

// Brand marks (Simple Icons paths), in each brand's color
const BandcampLogo = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true"><path fill="#1DA0C3" d="M0 18.75l7.437-13.5H24l-7.438 13.5H0z" /></svg>
);
const SpotifyLogo = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true"><path fill="#1DB954" d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" /></svg>
);

const SOURCES: { id: Source; label: string; logo: ReactNode; height: number }[] = [
  { id: 'spotify', label: 'Spotify', logo: <SpotifyLogo />, height: 352 },
  { id: 'bandcamp', label: 'Bandcamp', logo: <BandcampLogo />, height: 472 },
];
const EASE = [0.22, 1, 0.36, 1] as const;

// Accents taken from the cover (gold, fire orange, ember red) instead of the
// site's pink, so the card reads as part of the album
const FIRE = {
  dark:  { text: 'text-orange-300', pill: 'bg-orange-500/20', hover: 'hover:text-orange-300' },
  light: { text: 'text-orange-700', pill: 'bg-orange-500/15', hover: 'hover:text-orange-700' },
};
const STORE_KEY = 'album-source';

function savedSource(): Source {
  // Spotify unless this visitor picked Bandcamp before
  try { return localStorage.getItem(STORE_KEY) === 'bandcamp' ? 'bandcamp' : 'spotify'; } catch { return 'spotify'; }
}

// Bandcamp only offers two backgrounds (gray 333333 or white) and stops
// growing at 700px wide, so the frame is capped to that and backed in the
// same color. autoplay=true is passed in case Bandcamp honors it.
const BANDCAMP_MAX_WIDTH = 700;
const bandcampBg = (light: boolean) => (light ? '#ffffff' : '#333333');
const bandcampUrl = (light: boolean) =>
  `https://bandcamp.com/EmbeddedPlayer/album=${ALBUM.bandcampId}/size=large/bgcol=${light ? 'ffffff' : '333333'}/linkcol=f97316/artwork=none/tracklist=true/autoplay=true/`;

// Spotify's official iFrame API (loader on open.spotify.com, which pulls its
// code from embed-cdn.spotifycdn.com; both allowed in the CSP) is the only way to start its player from the page. Loaded once, on
// the first press of play.
type SpotifyController = { play: () => void; destroy: () => void; addListener: (e: string, cb: () => void) => void };
type SpotifyApi = { createController: (el: HTMLElement, opts: object, cb: (c: SpotifyController) => void) => void };
let spotifyApi: Promise<SpotifyApi> | null = null;

function loadSpotifyApi(): Promise<SpotifyApi> {
  spotifyApi ??= new Promise((resolve, reject) => {
    let settled = false;
    (window as unknown as { onSpotifyIframeApiReady: (api: SpotifyApi) => void }).onSpotifyIframeApiReady = (api) => {
      settled = true;
      resolve(api);
    };
    const script = document.createElement('script');
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    const fail = () => {
      if (settled) return;
      settled = true;
      spotifyApi = null;
      reject(new Error('Spotify player script failed'));
    };
    script.onerror = fail;
    // A blocked or stalled second script never calls back; don't wait forever
    window.setTimeout(fail, 8000);
    document.head.appendChild(script);
  });
  return spotifyApi;
}

const SPOTIFY_EMBED = `https://open.spotify.com/embed/album/${ALBUM.spotifyId}?theme=0`;

/** Spotify player that starts playing once it's ready; a plain embed if the API can't load */
function SpotifyPlayer({ onReady }: { onReady: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    let controller: SpotifyController | null = null;
    let live = true;
    loadSpotifyApi()
      .then((api) => {
        if (!live || !host.current) return;
        const el = document.createElement('div');
        host.current.appendChild(el);
        api.createController(el, { uri: `spotify:album:${ALBUM.spotifyId}`, width: '100%', height: 352 }, (c) => {
          controller = c;
          if (!live) return c.destroy();
          c.addListener('ready', () => { onReady(); c.play(); });
        });
      })
      .catch(() => live && setFallback(true));
    return () => { live = false; controller?.destroy(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (fallback) {
    return <iframe title={`${ALBUM.title} by ${ALBUM.band} on Spotify`} src={SPOTIFY_EMBED} onLoad={onReady} className="h-[352px] w-full border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />;
  }
  return <div ref={host} className="h-[352px] w-full [&_iframe]:block [&_iframe]:border-0" />;
}

export default function AlbumCard({ id }: { id?: string }) {
  const { theme } = useTheme();
  const [source, setSource] = useState<Source>(savedSource);
  const [playing, setPlaying] = useState(false);
  // Which player has finished loading, so each one fades in once it's drawn
  // instead of flashing an empty frame
  const [loaded, setLoaded] = useState<string | null>(null);
  const height = SOURCES.find((s) => s.id === source)!.height;
  const frameKey = source + theme;
  const fire = FIRE[theme === 'light' ? 'light' : 'dark'];

  const choose = (s: Source) => {
    setSource(s);
    try { localStorage.setItem(STORE_KEY, s); } catch { /* private mode */ }
  };

  return (
    <div id={id} className="glass rounded-2xl p-6 md:p-7 flex flex-col min-w-0 scroll-mt-24">
      <div className="flex flex-col sm:flex-row gap-5 sm:items-center">
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group relative shrink-0 w-full sm:w-40 aspect-square overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-orange-400"
          aria-label={`Play ${ALBUM.title} on ${source === 'spotify' ? 'Spotify' : 'Bandcamp'}`}
        >
          <img src={ALBUM.cover} alt={`${ALBUM.title} album cover`} width={600} height={600} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
          <AnimatePresence>
            {!playing && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="absolute inset-0 grid place-items-center bg-black/10 group-hover:bg-black/25 transition-colors"
              >
                {/* Liquid glass: blurred, saturated cover showing through a
                    fire-tinted lens, with a bright rim and a specular highlight */}
                <span className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-full border border-white/60 bg-gradient-to-br from-amber-50/30 via-orange-300/5 to-red-950/25 text-white backdrop-blur-[5px] backdrop-saturate-200 backdrop-brightness-110 shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.85),inset_0_-1px_1px_rgba(255,255,255,0.35),inset_0_-12px_20px_rgba(69,10,10,0.3),0_10px_30px_rgba(69,10,10,0.45)] transition-transform duration-300 group-hover:scale-110">
                  <span className="pointer-events-none absolute inset-x-3 top-[3px] h-[45%] rounded-full bg-gradient-to-b from-white/45 to-transparent" aria-hidden="true" />
                  <svg viewBox="0 0 24 24" className="relative h-7 w-7 drop-shadow-[0_1px_2px_rgba(124,45,18,0.6)]" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 8 5.5Z" /></svg>
                </span>
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        <div className="min-w-0 flex flex-col gap-3">
          <div>
            <p className={`text-xs font-mono ${fire.text}`}>My debut album</p>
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
                  className={`relative flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors ${source === s.id ? fire.text : 'text-tx-secondary hover:text-tx-primary'}`}
                >
                  {source === s.id && (
                    <motion.span layoutId="album-source-pill" className={`absolute inset-0 rounded-full ${fire.pill}`} transition={{ duration: 0.3, ease: EASE }} />
                  )}
                  <span className="relative">{s.logo}</span>
                  <span className="relative">{s.label}</span>
                </button>
              ))}
            </div>
            <a
              href={source === 'spotify' ? ALBUM.spotify : ALBUM.bandcamp}
              target="_blank"
              rel="noopener noreferrer"
              className={`text-xs text-tx-secondary ${fire.hover} transition-colors`}
            >
              Open on {source === 'spotify' ? 'Spotify' : 'Bandcamp'} ↗
            </a>
          </div>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {playing && (
          <motion.div
            key="player"
            initial={{ height: 0, marginTop: 0, opacity: 0 }}
            animate={{ height, marginTop: 20, opacity: 1 }}
            exit={{ height: 0, marginTop: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="overflow-hidden"
          >
            {/* Clips each player to the rounded corners. Bandcamp draws its own
                square 1px border, so its frame is pushed 1px past every edge
                to hide it. */}
            <motion.div
              className="relative h-full overflow-hidden rounded-xl"
              animate={{ maxWidth: source === 'bandcamp' ? BANDCAMP_MAX_WIDTH : 1200 }}
              transition={{ duration: 0.45, ease: EASE }}
              style={{ backgroundColor: source === 'bandcamp' ? bandcampBg(theme === 'light') : '#7a3300' }}
            >
              <AnimatePresence initial={false}>
                <motion.div
                  key={frameKey}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: loaded === frameKey ? 1 : 0, scale: loaded === frameKey ? 1 : 0.985 }}
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="absolute inset-0"
                >
                  {source === 'spotify' ? (
                    <SpotifyPlayer onReady={() => setLoaded(frameKey)} />
                  ) : (
                    // Bandcamp draws its own square 1px border; the frame sits
                    // 1px past every edge so the rounded clip hides it
                    <iframe
                      title={`${ALBUM.title} by ${ALBUM.band} on Bandcamp`}
                      src={bandcampUrl(theme === 'light')}
                      onLoad={() => setLoaded(frameKey)}
                      className="absolute border-0"
                      style={{ top: -1, left: -1, width: 'calc(100% + 2px)', height: height + 2 }}
                      allow="autoplay"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
