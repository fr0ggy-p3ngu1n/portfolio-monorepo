import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useTick } from '../../hooks/useTick';
import { useActivity, thresholds, level, ago, LEVELS, commitHref, shortRepo, streak, GITHUB_PROFILE } from '../../lib/activity';

// A short GitHub band between Experience and Projects: the last 4 months of
// contributions, a few numbers, and the latest commits. The full year lives
// on the Playground.

const WEEKS = 18;
const COMMITS = 3;

export default function Shipping() {
  const { data, missing } = useActivity();
  useTick(); // keeps the "x min ago" labels current
  if (missing) return null;

  const weeks = data?.weeks.slice(-WEEKS) ?? [];
  const allDays = data?.weeks.flat() ?? [];
  const cuts = thresholds(allDays);
  const sum = (ds: typeof allDays) => ds.reduce((n, d) => n + d.count, 0);
  const thisWeek = sum(data?.weeks[data.weeks.length - 1] ?? []);
  const last30 = sum(allDays.slice(-30));
  const busiest = Math.max(0, ...allDays.map((d) => d.count));
  const days = streak(allDays);
  const shippedToday = (data?.recent[0] && Date.now() - new Date(data.recent[0].date).getTime() < 86_400_000) ?? false;

  return (
    <section id="shipping" aria-labelledby="shipping-title" className="bg-bg-base pb-20 -mt-12">
      <motion.div
        className="max-w-4xl mx-auto px-6"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5 }}
      >
        <div className="md:ml-8 glass rounded-2xl p-5 sm:p-6 grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-8">
          <div className="flex flex-col gap-4 min-w-0">
            <div>
              <p className="flex items-center gap-2 text-xs font-mono text-tx-accent/80">
                {shippedToday && (
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                )}
                {shippedToday ? 'Shipped today' : 'Shipping'}
              </p>
              <h2 id="shipping-title" className="mt-1 text-lg font-semibold text-tx-primary">
                {data ? <><span className="font-mono">{data.total.toLocaleString('en-US')}</span> GitHub contributions this year</> : 'GitHub contributions this year'}
              </h2>
            </div>

            {data ? (
              <div
                className="grid grid-flow-col grid-rows-7 gap-[3px] w-max"
                role="img"
                aria-label={`Contributions over the last ${weeks.length} weeks`}
              >
                {weeks.flatMap((week, w) =>
                  // The current week can be short; pad the top so days line up
                  [...Array(w === 0 ? 7 - week.length : 0)].map((_, i) => <span key={`pad${i}`} className="h-[11px] w-[11px]" />).concat(
                    week.map((d) => <span key={d.date} className={`h-[11px] w-[11px] rounded-[3px] ${LEVELS[level(d.count, cuts)]}`} />),
                  ),
                )}
              </div>
            ) : (
              <div className="h-[95px] w-[260px] max-w-full rounded-lg bg-bd-primary/40 motion-safe:animate-pulse" />
            )}

            <dl className="flex gap-6 text-sm">
              {[
                // A streak only earns a spot once it's worth showing
                days >= 3 ? [`${days} days`, 'streak'] : [data ? String(thisWeek) : '–', 'this week'],
                [data ? String(last30) : '–', 'last 30 days'],
                [data ? String(busiest) : '–', 'busiest day'],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="font-mono text-tx-primary">{value}</dd>
                  <dd className="text-xs text-tx-muted" aria-hidden="true">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-col min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-tx-muted mb-1">Latest commits</p>
            <ul className="divide-y divide-bd-primary/60 flex-1">
              {data
                ? data.recent.slice(0, COMMITS).map((c) => (
                    <li key={c.repo + c.sha} className="py-2.5 min-w-0">
                      <a href={commitHref(c)} target="_blank" rel="noopener noreferrer" className="group block min-w-0">
                        <span className="block truncate text-sm text-tx-primary group-hover:text-tx-accent transition-colors">{c.message}</span>
                        <span className="mt-0.5 flex gap-2 text-xs text-tx-muted min-w-0">
                          <span className="font-mono text-tx-accent/80 shrink-0">{c.sha}</span>
                          <span className="truncate">{shortRepo(c.repo)}</span>
                          <span className="shrink-0 ml-auto">{ago(c.date)}</span>
                        </span>
                      </a>
                    </li>
                  ))
                : [0, 1, 2].map((i) => <li key={i} className="py-2.5"><div className="h-9 rounded bg-bd-primary/40 motion-safe:animate-pulse" /></li>)}
            </ul>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
              <Link to="/playground#activity" className="text-tx-secondary hover:text-tx-accent transition-colors">Full year of activity →</Link>
              <a href={GITHUB_PROFILE} target="_blank" rel="noopener noreferrer" className="text-tx-secondary hover:text-tx-accent transition-colors">GitHub profile ↗</a>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
