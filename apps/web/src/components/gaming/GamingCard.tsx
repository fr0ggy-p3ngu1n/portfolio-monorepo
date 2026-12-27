import { useState } from 'react';
import type { SteamGame } from '@portfolio/shared';
import { useGamingStats, fmtHours } from '../../lib/gaming';
import { ago, useMusicStats } from '../../lib/music';
import ArtTile from '../music/ArtTile';
import { useTick } from '../../hooks/useTick';

// Matthew's gaming: Steam live from the official API through /api/gaming
// (playing now, last two weeks, most played, achievements), PlayStation as the
// PSNProfiles trophy card, and links to Steam, Exophase and PSNProfiles. On
// the homepage and the Playground; hidden if the API isn't configured.
// Extras: the rarest achievement among recent unlocks, playtime by platform,
// and what's on Last.fm while a game is running (shared music data).

const PLATFORM_COLORS = ['bg-pink-500/80', 'bg-violet-400/80', 'bg-sky-400/80', 'bg-amber-400/80'];
// "42 min" / "1 h 20 min" since the session began (tracked to within ~5 min)
const session = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
};
const pct = (n: number) => (n < 1 ? n.toFixed(1) : Math.round(n).toString());

const Heading = ({ children }: { children: string }) => (
  <p className="text-xs font-medium uppercase tracking-wider text-tx-muted mb-2.5">{children}</p>
);

function Cover({ game, className }: { game: SteamGame; className: string }) {
  return <ArtTile image={game.image} name={game.name} className={className} />;
}

export default function GamingCard({ id }: { id?: string }) {
  const stats = useGamingStats();
  const music = useMusicStats(); // same shared copy as the music card, no extra request
  useTick();
  // Most played: Steam only reports the last two weeks and all time
  const [range, setRange] = useState<'2w' | 'all'>('2w');
  if (stats === null) return null;
  const s = stats?.steam;
  const hero = s?.nowPlaying ?? s?.lastPlayed ?? null;
  const track = music?.recent[0];
  const soundtrack = s?.nowPlaying && track?.nowPlaying ? track : null;
  const platforms = s?.platforms ?? [];
  const platformTotal = platforms.reduce((n, p) => n + p.hours, 0);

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
                    <><span className="h-2 w-2 rounded-full bg-emerald-400 motion-safe:animate-pulse" aria-hidden="true" /> Playing now on Steam{s.nowPlaying.sessionStart && <>, for {session(s.nowPlaying.sessionStart)}</>}</>
                  ) : `Last played ${hero.lastPlayed ? ago(hero.lastPlayed) : ''} on Steam`}
                </p>
                <p className="mt-0.5 font-semibold text-tx-primary truncate group-hover:text-tx-accent transition-colors">{hero.name}</p>
                <p className="text-sm text-tx-secondary">{fmtHours(hero.hours)} hours total</p>
                {soundtrack && (
                  <p className="mt-1 text-xs text-tx-muted truncate">
                    While listening to <span className="text-tx-secondary">{soundtrack.name}</span> by <span className="text-tx-secondary">{soundtrack.artist}</span>
                  </p>
                )}
              </div>
            </a>
          )}

          <div className="grid md:grid-cols-2 gap-6">
            {/* Recently played: when, and how far through its achievements */}
            {s.recent.length > 0 && (
              <div className="min-w-0">
                <Heading>Recently played</Heading>
                <ul className="space-y-2.5">
                  {[...s.recent]
                    .sort((a, b) => (b.appid === s.nowPlaying?.appid ? 1 : 0) - (a.appid === s.nowPlaying?.appid ? 1 : 0) || (b.lastPlayed ?? '').localeCompare(a.lastPlayed ?? ''))
                    .map((g) => {
                      const prog = s.progress.find((p) => p.appid === g.appid);
                      const playing = g.appid === s.nowPlaying?.appid;
                      return (
                        <li key={g.appid}>
                          <a href={g.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 min-w-0">
                            <Cover game={g} className="w-20 aspect-[460/215] rounded-md shrink-0 text-xs" />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-2">
                                <span className="text-sm text-tx-primary truncate group-hover:text-tx-accent transition-colors">{g.name}</span>
                                <span className="text-xs text-tx-muted shrink-0 flex items-center gap-1.5">
                                  {playing ? (
                                    <><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" aria-hidden="true" /> Now</>
                                  ) : g.lastPlayed ? ago(g.lastPlayed) : ''}
                                </span>
                              </span>
                              {prog ? (
                                <span className="mt-1 flex items-center gap-2" title={`${prog.achieved} of ${prog.total} achievements`}>
                                  <span className="block h-1.5 flex-1 rounded-full bg-bd-primary/50 overflow-hidden" aria-hidden="true">
                                    <span className="block h-full rounded-full bg-violet-400/80" style={{ width: `${(prog.achieved / Math.max(1, prog.total)) * 100}%` }} />
                                  </span>
                                  <span className="font-mono text-[11px] text-tx-muted shrink-0">
                                    {prog.achieved}/{prog.total}<span className="sr-only"> achievements</span>
                                  </span>
                                </span>
                              ) : (
                                <span className="mt-0.5 block text-[11px] text-tx-muted">{fmtHours(g.hours2w ?? 0)} h in the last 2 weeks</span>
                              )}
                            </span>
                          </a>
                        </li>
                      );
                    })}
                </ul>
              </div>
            )}

            {/* Most played, last two weeks or all time */}
            {(s.top.length > 0 || s.recent.length > 0) && (() => {
              const twoWeeks = [...s.recent].filter((g) => (g.hours2w ?? 0) > 0).sort((a, b) => (b.hours2w ?? 0) - (a.hours2w ?? 0));
              const games = (range === '2w' && twoWeeks.length ? twoWeeks : s.top).slice(0, 6);
              const hoursOf = (g: SteamGame) => (range === '2w' && twoWeeks.length ? g.hours2w ?? 0 : g.hours);
              return (
                <div className="min-w-0">
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-tx-muted">Most played</p>
                    <div className="flex items-center gap-1 rounded-lg border border-bd-primary p-0.5 text-xs" role="group" aria-label="Most played range">
                      {([['2w', '2 weeks'], ['all', 'All time']] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setRange(id)}
                          aria-pressed={range === id}
                          className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${range === id ? 'bg-pink-500/15 text-tx-accent' : 'text-tx-secondary hover:text-tx-primary'}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ul className="grid grid-cols-2 gap-2">
                    {games.map((g) => (
                      <li key={g.appid}>
                        <a href={g.url} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[460/215] overflow-hidden rounded-lg" title={`${g.name}: ${fmtHours(hoursOf(g))} hours${range === '2w' ? ' in the last two weeks' : ''}`}>
                          <Cover game={g} className="w-full h-full text-sm transition-transform duration-300 group-hover:scale-105" />
                          <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-white">{fmtHours(hoursOf(g))} h</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </div>

          {/* Latest achievements | rarest unlock and where I play */}
          {(() => {
            const showPlatforms = platforms.length > 1 && platformTotal > 0;
            const platformBlock = showPlatforms ? (
              <div className="min-w-0">
                <Heading>Where I play</Heading>
                <div className="flex h-2.5 rounded-full overflow-hidden bg-bd-primary/50 gap-0.5" role="img"
                  aria-label={platforms.map((p) => `${p.label} ${pct((p.hours / platformTotal) * 100)}%`).join(', ')}>
                  {platforms.map((p, i) => (
                    <span key={p.label} className={`h-full ${PLATFORM_COLORS[i % PLATFORM_COLORS.length]}`} style={{ width: `${(p.hours / platformTotal) * 100}%` }} />
                  ))}
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-tx-secondary">
                  {platforms.map((p, i) => (
                    <li key={p.label} className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${PLATFORM_COLORS[i % PLATFORM_COLORS.length]}`} aria-hidden="true" />
                      {p.label} <span className="font-mono text-tx-muted">{pct((p.hours / platformTotal) * 100)}% · {p.hours.toLocaleString('en-US')} h</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null;
            const right = s.rarest || showPlatforms ? (
              <div className="min-w-0 flex flex-col gap-6">
                {s.rarest && (
                  <div>
                    <Heading>Rarest recent unlock</Heading>
                    <div className="flex items-center gap-3 min-w-0 rounded-xl border border-violet-400/40 bg-violet-400/5 p-3">
                      <ArtTile image={s.rarest.icon} name={s.rarest.name} className="w-11 h-11 rounded-md shrink-0 text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-tx-primary truncate" title={s.rarest.description}>{s.rarest.name}</span>
                        <span className="block text-xs text-tx-muted truncate">{s.rarest.game}</span>
                      </span>
                      {s.rarest.percent != null && (
                        <span className="shrink-0 text-right">
                          <span className="block font-mono text-sm text-tx-accent">{pct(s.rarest.percent)}%</span>
                          <span className="block text-[11px] text-tx-muted">of players</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}
                {platformBlock}
              </div>
            ) : null;
            if (!s.achievements.length) return right;
            return (
              <div className="grid md:grid-cols-2 gap-6">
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
                {right}
              </div>
            );
          })()}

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
