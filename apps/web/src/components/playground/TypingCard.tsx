import { useEffect, useRef, useState } from 'react';
import type { TypingBest } from '@portfolio/shared';
import { useTypingStats, topBest, topPercent } from '../../lib/typing';

// Typing stats, live from Matthew's public Monkeytype profile (lib/typing.ts).

const LEVELS = ['bg-bd-primary/50', 'bg-pink-500/30', 'bg-pink-500/55', 'bg-pink-500/80', 'bg-pink-500'];

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function hours(seconds: number) {
  const h = seconds / 3600;
  return h < 10 ? h.toFixed(1) : Math.round(h).toLocaleString('en-US');
}

function BestTile({ label, best, highlight }: { label: string; best: TypingBest; highlight: boolean }) {
  return (
    <li className={`rounded-xl border p-3.5 ${highlight ? 'border-pink-500/60 bg-pink-500/[0.07]' : 'border-bd-primary'}`}>
      <p className="text-xs text-tx-muted">{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold text-tx-primary leading-none">
        {Math.round(best.wpm)}
        <span className="ml-1 text-xs font-medium text-tx-muted">wpm</span>
      </p>
      <p className="mt-2 text-xs text-tx-secondary">
        {Math.round(best.acc)}% accuracy
      </p>
      <p className="text-[11px] text-tx-muted">{fmtDate(best.date)}</p>
    </li>
  );
}

// Same look as the GitHub grid: quartile shading, one column per week, rows
// Sunday to Saturday. Days are UTC (Monkeytype's days), and `days` ends today.
type Cell = { n: number; date: string } | null; // null = padding before the first day / after today

function ActivityHeatmap({ days }: { days: number[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  // Start at the most recent weeks when the grid is wider than the screen
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [days]);

  const active = days.filter((n) => n > 0).sort((a, b) => a - b);
  const q = (f: number) => active[Math.min(active.length - 1, Math.floor(f * active.length))] ?? 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (n: number) => (n === 0 ? 0 : n <= cuts[0] ? 1 : n <= cuts[1] ? 2 : n <= cuts[2] ? 3 : 4);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const cells: Cell[] = days.map((n, i) => {
    const d = new Date(today.getTime() - (days.length - 1 - i) * 86_400_000);
    return { n, date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) };
  });
  const lead = (today.getUTCDay() - ((days.length - 1) % 7) + 7) % 7; // weekday of the first day
  const padded: Cell[] = [...new Array(lead).fill(null), ...cells, ...new Array(6 - today.getUTCDay()).fill(null)];
  const weeks: Cell[][] = [];
  for (let i = 0; i < padded.length; i += 7) weeks.push(padded.slice(i, i + 7));
  const total = days.reduce((a, b) => a + b, 0);
  return (
    <div ref={scroller} className="overflow-x-auto pb-1" tabIndex={0} aria-label="Typing tests per day, scrollable">
      <div
        className="grid grid-flow-col gap-[3px] min-w-[600px]"
        style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(9px, 1fr))` }}
        role="img"
        aria-label={`${total} typing tests over the last ${weeks.length} weeks`}
      >
        {weeks.map((week, w) => (
          <div key={w} className="grid grid-rows-7 gap-[3px] content-start">
            {week.map((c, d) =>
              c ? (
                <span key={d} title={`${c.n} ${c.n === 1 ? 'test' : 'tests'} on ${c.date}`} className={`block aspect-square w-full rounded-[3px] ${LEVELS[level(c.n)]}`} />
              ) : (
                <span key={d} className="block aspect-square w-full" aria-hidden="true" />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TypingCard() {
  const stats = useTypingStats();
  const [mode, setMode] = useState<'time' | 'words'>('time');

  const header = (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h3 className="text-lg font-semibold text-tx-primary">Typing speed</h3>
        <p className="text-sm text-tx-secondary mt-1">Personal bests, live from Monkeytype</p>
      </div>
      <a
        className="text-xs text-tx-secondary underline decoration-dotted underline-offset-2 hover:text-tx-accent"
        href={stats?.profileUrl ?? 'https://monkeytype.com/profile/fr0ggy_p3ngu1n'}
        target="_blank"
        rel="noopener noreferrer"
      >
        monkeytype.com/profile/fr0ggy_p3ngu1n
      </a>
    </div>
  );

  if (stats === null) {
    return (
      <div className="glass rounded-2xl p-6 md:p-7 flex flex-col gap-4 min-w-0">
        {header}
        <p className="text-sm text-tx-secondary">Typing stats are unavailable right now. Try again in a few minutes.</p>
      </div>
    );
  }

  const bests = stats ? Object.entries(stats.best[mode]).sort(([a], [b]) => Number(a) - Number(b)) : [];
  const top = stats ? topBest(stats) : null;
  const unit = mode === 'time' ? 's' : ' words';

  return (
    <div className="glass rounded-2xl p-6 md:p-7 flex flex-col gap-5 min-w-0">
      {header}

      <div className="flex items-center gap-1 self-start rounded-lg border border-bd-primary p-0.5 text-xs" role="group" aria-label="Test type">
        {(['time', 'words'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              mode === m ? 'bg-pink-500/15 text-tx-accent' : 'text-tx-secondary hover:text-tx-primary'
            }`}
          >
            {m === 'time' ? 'Timed' : 'Word count'}
          </button>
        ))}
      </div>

      {!stats ? (
        <div className="h-[118px] rounded-xl bg-bd-primary/40 motion-safe:animate-pulse" aria-label="Loading typing stats" />
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {bests.map(([len, best]) => (
            <BestTile
              key={len}
              label={`${len}${unit}`}
              best={best}
              highlight={!!top && best.wpm === top.wpm}
            />
          ))}
        </ul>
      )}

      {stats && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-sm">
          <div>
            <dt className="text-xs text-tx-muted">Tests completed</dt>
            <dd className="font-mono text-tx-primary">{stats.testsCompleted.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt className="text-xs text-tx-muted">Time typing</dt>
            <dd className="font-mono text-tx-primary">{hours(stats.timeTypingSeconds)} h</dd>
          </div>
          <div>
            <dt className="text-xs text-tx-muted">Longest streak</dt>
            <dd className="font-mono text-tx-primary">{stats.maxStreak} {stats.maxStreak === 1 ? 'day' : 'days'}</dd>
          </div>
          {stats.rank.time60 && (
            <div>
              <dt className="text-xs text-tx-muted">60s leaderboard</dt>
              <dd className="font-mono text-tx-primary">{topPercent(stats.rank.time60.rank, stats.rank.time60.count)}</dd>
            </div>
          )}
        </dl>
      )}

      {stats?.activity && <ActivityHeatmap days={stats.activity} />}
    </div>
  );
}
