import type { MusicTrack } from '@portfolio/shared';
import { useMusicStats, ago } from '../../lib/music';
import Icon from '../Icon';

// What Matthew is listening to, from Last.fm through /api/music. Hidden until
// the API is configured (it answers 503 until then).

function Art({ track, size }: { track: MusicTrack; size: string }) {
  return track.image ? (
    <img src={track.image} alt="" loading="lazy" decoding="async" className={`${size} rounded-lg object-cover shrink-0 bg-bd-primary/40`} />
  ) : (
    <span className={`${size} rounded-lg shrink-0 bg-bd-primary/40 flex items-center justify-center text-tx-muted`} aria-hidden="true">
      <Icon name="mic" size={18} />
    </span>
  );
}

// Three bouncing bars while something is playing (static with reduced motion)
function Equalizer() {
  return (
    <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-[3px] h-full origin-bottom rounded-sm bg-pink-500 motion-safe:animate-[eq_0.9s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

export default function MusicCard() {
  const stats = useMusicStats();
  if (stats === null) return null;

  const current = stats?.recent[0];
  const rest = stats?.recent.slice(1, 6) ?? [];
  const maxPlays = Math.max(1, ...(stats?.topArtists.map((a) => a.plays) ?? [1]));

  return (
    <div className="glass rounded-2xl p-6 md:p-7 flex flex-col gap-6 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-tx-primary">Listening</h3>
          <p className="text-sm text-tx-secondary mt-1">
            {stats ? (
              <><span className="font-mono text-tx-primary">{stats.scrobbles.toLocaleString('en-US')}</span> plays on Last.fm{stats.since ? ` since ${new Date(stats.since).getFullYear()}` : ''}</>
            ) : 'Live from Last.fm'}
          </p>
        </div>
        <a className="text-xs text-tx-secondary underline decoration-dotted underline-offset-2 hover:text-tx-accent" href={stats?.profileUrl ?? 'https://www.last.fm/'} target="_blank" rel="noopener noreferrer">
          {stats ? `last.fm/user/${stats.user}` : 'last.fm'}
        </a>
      </div>

      {!stats ? (
        <div className="h-[88px] rounded-xl bg-bd-primary/40 motion-safe:animate-pulse" aria-label="Loading listening stats" />
      ) : (
        <>
          {current && (
            <a href={current.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 rounded-xl border border-bd-primary p-3.5 hover:border-pink-500/50 transition-colors">
              <Art track={current} size="w-16 h-16" />
              <div className="min-w-0">
                <p className="text-xs text-tx-muted flex items-center gap-2">
                  {current.nowPlaying ? <><Equalizer /> Now playing</> : `Last played ${current.playedAt ? ago(current.playedAt) : ''}`}
                </p>
                <p className="mt-0.5 font-semibold text-tx-primary truncate group-hover:text-tx-accent transition-colors">{current.name}</p>
                <p className="text-sm text-tx-secondary truncate">{current.artist}{current.album ? ` · ${current.album}` : ''}</p>
              </div>
            </a>
          )}

          <div className="grid md:grid-cols-2 gap-6">
            {rest.length > 0 && (
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-tx-muted mb-2">Recently played</p>
                <ul className="space-y-2.5">
                  {rest.map((t, i) => (
                    <li key={`${t.url}-${i}`} className="flex items-center gap-3 min-w-0">
                      <Art track={t} size="w-9 h-9" />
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

            {stats.topArtists.length > 0 && (
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-tx-muted mb-2">Top artists, last 30 days</p>
                <ul className="space-y-2">
                  {stats.topArtists.map((a) => (
                    <li key={a.url} className="text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-tx-primary truncate hover:text-tx-accent">{a.name}</a>
                        <span className="font-mono text-xs text-tx-muted shrink-0">{a.plays.toLocaleString('en-US')}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-bd-primary/50 overflow-hidden" aria-hidden="true">
                        <div className="h-full rounded-full bg-pink-500/80" style={{ width: `${(a.plays / maxPlays) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
