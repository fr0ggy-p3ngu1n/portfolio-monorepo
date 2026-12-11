import type { SteamGame } from '@portfolio/shared';
import { useGamingStats, fmtHours } from '../../lib/gaming';
import { ago } from '../../lib/music';
import ArtTile from '../music/ArtTile';

// Matthew's gaming: Steam live from the official API through /api/gaming
// (playing now, last two weeks, most played, achievements), PlayStation as the
// PSNProfiles trophy card, and links to Steam, Exophase and PSNProfiles. On
// the homepage and the Playground; hidden if the API isn't configured.

const Heading = ({ children }: { children: string }) => (
  <p className="text-xs font-medium uppercase tracking-wider text-tx-muted mb-2.5">{children}</p>
);

function Cover({ game, className }: { game: SteamGame; className: string }) {
  return <ArtTile image={game.image} name={game.name} className={className} />;
}

export default function GamingCard({ id }: { id?: string }) {
  const stats = useGamingStats();
  if (stats === null) return null;
  const s = stats?.steam;
  const hero = s?.nowPlaying ?? s?.lastPlayed ?? null;
  const max2w = Math.max(0.1, ...(s?.recent.map((g) => g.hours2w ?? 0) ?? [0.1]));

  return (
    <div id={id} className="glass rounded-2xl p-6 md:p-7 flex flex-col gap-6 min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-tx-primary">Gaming</h3>
          <p className="text-sm text-tx-secondary mt-1">
            {s ? (
              <>
                <span className="font-mono text-tx-primary">{s.gamesOwned.toLocaleString('en-US')}</span> games on Steam,{' '}
                <span className="font-mono text-tx-primary">{s.totalHours.toLocaleString('en-US')}</span> hours played
                {s.level != null && <>, level <span className="font-mono text-tx-primary">{s.level}</span></>}
              </>
            ) : 'Steam and PlayStation'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(stats?.links ?? []).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" className="glass px-3 py-1.5 rounded-lg text-xs font-medium text-tx-secondary hover:text-tx-accent transition-colors">
              {l.label} ↗
            </a>
          ))}
        </div>
      </div>

      {!s ? (
        <div className="h-[240px] rounded-xl bg-bd-primary/40 motion-safe:animate-pulse" aria-label="Loading gaming stats" />
      ) : (
        <>
          {/* Playing now / last played */}
          {hero && (
            <a href={hero.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 rounded-xl border border-bd-primary p-3.5 hover:border-pink-500/50 transition-colors">
              <Cover game={hero} className="w-32 aspect-[460/215] rounded-lg shrink-0 text-lg" />
              <div className="min-w-0">
                <p className="text-xs text-tx-muted flex items-center gap-2">
                  {s.nowPlaying ? (
                    <><span className="h-2 w-2 rounded-full bg-emerald-400 motion-safe:animate-pulse" aria-hidden="true" /> Playing now on Steam</>
                  ) : `Last played ${hero.lastPlayed ? ago(hero.lastPlayed) : ''} on Steam`}
                </p>
                <p className="mt-0.5 font-semibold text-tx-primary truncate group-hover:text-tx-accent transition-colors">{hero.name}</p>
                <p className="text-sm text-tx-secondary">{fmtHours(hero.hours)} hours total</p>
              </div>
            </a>
          )}

          <div className="grid md:grid-cols-2 gap-6">
            {/* Last two weeks */}
            {s.recent.length > 0 && (
              <div className="min-w-0">
                <Heading>Last two weeks</Heading>
                <ul className="space-y-2.5">
                  {s.recent.map((g) => (
                    <li key={g.appid}>
                      <a href={g.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 min-w-0">
                        <Cover game={g} className="w-20 aspect-[460/215] rounded-md shrink-0 text-xs" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="text-sm text-tx-primary truncate group-hover:text-tx-accent transition-colors">{g.name}</span>
                            <span className="font-mono text-xs text-tx-muted shrink-0">{fmtHours(g.hours2w ?? 0)} h</span>
                          </span>
                          <span className="mt-1 block h-1.5 rounded-full bg-bd-primary/50 overflow-hidden" aria-hidden="true">
                            <span className="block h-full rounded-full bg-pink-500/80" style={{ width: `${((g.hours2w ?? 0) / max2w) * 100}%` }} />
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Most played */}
            {s.top.length > 0 && (
              <div className="min-w-0">
                <Heading>Most played, all time</Heading>
                <ul className="grid grid-cols-2 gap-2">
                  {s.top.slice(0, 6).map((g) => (
                    <li key={g.appid}>
                      <a href={g.url} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[460/215] overflow-hidden rounded-lg" title={`${g.name}: ${fmtHours(g.hours)} hours`}>
                        <Cover game={g} className="w-full h-full text-sm transition-transform duration-300 group-hover:scale-105" />
                        <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-white">{fmtHours(g.hours)} h</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {(s.achievements.length > 0 || s.progress.length > 0) && (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Latest achievements */}
              {s.achievements.length > 0 && (
                <div className="min-w-0">
                  <Heading>Latest achievements</Heading>
                  <ul className="space-y-2.5">
                    {s.achievements.map((a) => (
                      <li key={`${a.appid}-${a.name}`} className="flex items-center gap-3 min-w-0">
                        <ArtTile image={a.icon} name={a.name} className="w-9 h-9 rounded-md shrink-0 text-xs" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-tx-primary truncate" title={a.description}>{a.name}</span>
                          <span className="block text-xs text-tx-muted truncate">{a.game}</span>
                        </span>
                        <span className="text-xs text-tx-muted shrink-0">{ago(a.unlockedAt)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Achievement progress */}
              {s.progress.length > 0 && (
                <div className="min-w-0">
                  <Heading>Achievement progress</Heading>
                  <ul className="space-y-2.5">
                    {s.progress.map((p) => (
                      <li key={p.appid} className="text-sm">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-tx-primary truncate">{p.game}</span>
                          <span className="font-mono text-xs text-tx-muted shrink-0">{p.achieved}/{p.total}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-bd-primary/50 overflow-hidden" aria-hidden="true">
                          <div className="h-full rounded-full bg-violet-400/80" style={{ width: `${(p.achieved / Math.max(1, p.total)) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* PlayStation */}
          <div className="min-w-0">
            <Heading>PlayStation</Heading>
            <a href={stats!.playstation.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-block max-w-full rounded-lg overflow-hidden border border-bd-primary hover:border-pink-500/50 transition-colors">
              <img
                src={stats!.playstation.cardImage}
                alt="My PSNProfiles trophy card: trophy level, games played, completion and trophy counts"
                width={405}
                height={120}
                loading="lazy"
                decoding="async"
                className="block max-w-full h-auto"
              />
            </a>
            <p className="mt-1.5 text-xs text-tx-muted">Trophy card from PSNProfiles, updated whenever my profile syncs.</p>
          </div>
        </>
      )}
    </div>
  );
}
