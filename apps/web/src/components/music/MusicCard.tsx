import { useState } from 'react';
import type { MusicPeriod } from '@portfolio/shared';
import { useMusicStats, ago, playsPerDay } from '../../lib/music';
import ArtTile from './ArtTile';
import { useTick } from '../../hooks/useTick';

// Matthew's listening, live from Last.fm through /api/music: now playing,
// genres, top albums / artists / tracks for a chosen time range, recent
// plays and plays per week. Used on the Playground and the homepage. Hidden
// entirely if the API isn't configured or Last.fm is down.

const PERIODS: { id: MusicPeriod; label: string; noun: string }[] = [
  { id: '7day', label: '7 days', noun: 'this week' },
  { id: '1month', label: '30 days', noun: 'the last 30 days' },
  { id: '12month', label: '12 months', noun: 'the last year' },
  { id: 'overall', label: 'All time', noun: 'all time' },
];

function Equalizer() {
  return (
    <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-[3px] h-full origin-bottom rounded-sm bg-pink-500 motion-safe:animate-[eq_0.9s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

const Heading = ({ children }: { children: string }) => (
  <p className="text-xs font-medium uppercase tracking-wider text-tx-muted mb-2.5">{children}</p>
);

export default function MusicCard({ id }: { id?: string }) {
  const [period, setPeriod] = useState<MusicPeriod>('1month');
  useTick(); // keeps the "x min ago" labels current
  // "Live" parts (now playing, recent, weekly) don't depend on the range; the
  // tops and genres do. Both come back in one response per range.
  const stats = useMusicStats(period);
  const [shown, setShown] = useState(stats);
  if (stats && stats !== shown) setShown(stats);
  const data = stats ?? shown; // keep the old range on screen while a new one loads
  if (stats === null && !shown) return null;

  const current = data?.recent[0];
  const rest = data?.recent.slice(1, 6) ?? [];
  const perDay = data ? playsPerDay(data) : null;
  const noun = PERIODS.find((p) => p.id === period)!.noun;
  const maxArtist = Math.max(1, ...(data?.topArtists.map((a) => a.plays) ?? [1]));
  const maxWeek = Math.max(1, ...(data?.weekly.map((w) => w.plays) ?? [1]));
  const loadingRange = !!data && data.period !== period;

  return (
    <div id={id} className="glass rounded-2xl p-6 md:p-7 flex flex-col gap-6 min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-tx-primary">Listening</h3>
          <p className="text-sm text-tx-secondary mt-1">
            {data ? (
              <>
                <span className="font-mono text-tx-primary">{data.scrobbles.toLocaleString('en-US')}</span> plays on Last.fm
                {data.since ? ` since ${new Date(data.since).getFullYear()}` : ''}
                {perDay ? <>, about <span className="font-mono text-tx-primary">{perDay}</span> a day</> : ''}
              </>
            ) : 'Live from Last.fm'}
          </p>
        </div>
        <a className="text-xs text-tx-secondary underline decoration-dotted underline-offset-2 hover:text-tx-accent" href={data?.profileUrl ?? 'https://www.last.fm/'} target="_blank" rel="noopener noreferrer">
          {data ? `last.fm/user/${data.user}` : 'last.fm'}
        </a>
      </div>

      {!data ? (
        <div className="h-[240px] rounded-xl bg-bd-primary/40 motion-safe:animate-pulse" aria-label="Loading listening stats" />
      ) : (
        <>
          {/* Now playing / last played */}
          {current && (
            <a href={current.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 rounded-xl border border-bd-primary p-3.5 hover:border-pink-500/50 transition-colors">
              <ArtTile image={current.image} name={current.album || current.name} className="w-16 h-16 rounded-lg shrink-0 text-2xl" />
              <div className="min-w-0">
                <p className="text-xs text-tx-muted flex items-center gap-2">
                  {current.nowPlaying ? <><Equalizer /> Now playing</> : `Last played ${current.playedAt ? ago(current.playedAt) : ''}`}
                </p>
                <p className="mt-0.5 font-semibold text-tx-primary truncate group-hover:text-tx-accent transition-colors">{current.name}</p>
                <p className="text-sm text-tx-secondary truncate">{current.artist}{current.album ? ` · ${current.album}` : ''}</p>
              </div>
            </a>
          )}

          {/* Time range */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg border border-bd-primary p-0.5 text-xs" role="group" aria-label="Time range">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  aria-pressed={period === p.id}
                  className={`rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${period === p.id ? 'bg-pink-500/15 text-tx-accent' : 'text-tx-secondary hover:text-tx-primary'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {loadingRange && <span className="text-xs text-tx-muted">Loading…</span>}
          </div>

          {/* Genres for the chosen range (tags of its top artists) */}
          {data.genres.length > 0 && (
            <div className={`transition-opacity ${loadingRange ? 'opacity-50' : ''}`}>
              <Heading>{`Top genres, ${noun}`}</Heading>
              <div className="flex flex-wrap gap-1.5">
                {data.genres.map((g) => (
                  <span key={g} className="tag text-xs text-tx-primary px-2.5 py-1 rounded-full capitalize">{g}</span>
                ))}
              </div>
            </div>
          )}

          <div className={`grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6 transition-opacity ${loadingRange ? 'opacity-50' : ''}`}>
            {/* Top albums grid */}
            {data.topAlbums.length > 0 && (
              <div className="min-w-0">
                <Heading>{`Top albums, ${noun}`}</Heading>
                <ul className="grid grid-cols-3 gap-2">
                  {data.topAlbums.slice(0, 9).map((a) => (
                    <li key={a.url + a.name}>
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="group relative block aspect-square overflow-hidden rounded-lg" title={`${a.name} by ${a.artist}: ${a.plays.toLocaleString('en-US')} plays`}>
                        <ArtTile image={a.image} name={a.name} className="w-full h-full text-xl transition-transform duration-300 group-hover:scale-105" />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2 pt-6 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                          <span className="block text-[11px] font-semibold text-white leading-tight truncate">{a.name}</span>
                          <span className="block text-[10px] text-white/75 truncate">{a.artist} · {a.plays.toLocaleString('en-US')}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="min-w-0 flex flex-col gap-6">
              {/* Top artists */}
              {data.topArtists.length > 0 && (
                <div>
                  <Heading>{`Top artists, ${noun}`}</Heading>
                  <ul className="space-y-2">
                    {data.topArtists.map((a) => (
                      <li key={a.url + a.name} className="text-sm">
                        <div className="flex items-baseline justify-between gap-3">
                          <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-tx-primary truncate hover:text-tx-accent">{a.name}</a>
                          <span className="font-mono text-xs text-tx-muted shrink-0">{a.plays.toLocaleString('en-US')}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-bd-primary/50 overflow-hidden" aria-hidden="true">
                          <div className="h-full rounded-full bg-pink-500/80 transition-[width] duration-500" style={{ width: `${(a.plays / maxArtist) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Top tracks */}
              {data.topTracks.length > 0 && (
                <div>
                  <Heading>{`Top tracks, ${noun}`}</Heading>
                  <ol className="space-y-1.5">
                    {data.topTracks.map((t, i) => (
                      <li key={t.url + t.name} className="flex items-baseline gap-2.5 text-sm min-w-0">
                        <span className="font-mono text-xs text-tx-muted w-4 shrink-0">{i + 1}</span>
                        <a href={t.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:text-tx-accent">
                          <span className="text-tx-primary">{t.name}</span> <span className="text-tx-muted">· {t.artist}</span>
                        </a>
                        <span className="font-mono text-xs text-tx-muted shrink-0">{t.plays}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Recently played */}
            {rest.length > 0 && (
              <div className="min-w-0">
                <Heading>Recently played</Heading>
                <ul className="space-y-2.5">
                  {rest.map((t, i) => (
                    <li key={`${t.url}-${i}`} className="flex items-center gap-3 min-w-0">
                      <ArtTile image={t.image} name={t.album || t.name} className="w-9 h-9 rounded-md shrink-0 text-xs" />
                      <a href={t.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 hover:text-tx-accent">
                        <span className="block text-sm text-tx-primary truncate">{t.name}</span>
                        <span className="block text-xs text-tx-muted truncate">{t.artist}</span>
                      </a>
                      {t.playedAt && <span className="text-xs text-tx-muted shrink-0">{ago(t.playedAt)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Plays per week */}
            {data.weekly.length > 0 && (
              <div className="min-w-0">
                <Heading>Plays per week, last 12 weeks</Heading>
                <div className="flex items-end gap-1.5 h-28" role="img" aria-label={`Plays per week for the last 12 weeks: ${data.weekly.map((w) => w.plays).join(', ')}`}>
                  {data.weekly.map((w) => (
                    <div key={w.start} className="flex-1 h-full flex flex-col justify-end" title={`Week of ${new Date(w.start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${w.plays} plays`}>
                      <div className="rounded-t-[3px] bg-pink-500/75 hover:bg-pink-500 transition-colors" style={{ height: `${Math.max(3, (w.plays / maxWeek) * 100)}%` }} />
                    </div>
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-tx-muted">
                  <span>{new Date(data.weekly[0].start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  <span>This week: <span className="font-mono text-tx-secondary">{data.weekly[data.weekly.length - 1].plays}</span></span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
