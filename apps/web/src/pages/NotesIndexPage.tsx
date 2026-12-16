import { Link, useSearchParams } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import Icon from '../components/Icon';
import { notes, formatDate, NOTE_TOPICS, type Note, type NoteTopic } from '../lib/content';

// Notes grouped by topic (front matter `topic:`, see NOTE_TOPICS), with filter
// chips (?topic= in the URL, so a filtered view can be shared) and the newest
// note featured on top of the full list.

const TOPIC_STYLE: Record<NoteTopic, { icon: string; bar: string; text: string; chip: string }> = {
  cloudflare: { icon: 'bg-sky-400/15 text-sky-300 light:text-sky-700', bar: 'bg-sky-400', text: 'text-sky-300 light:text-sky-700', chip: 'border-sky-400/50 bg-sky-400/10' },
  embedded: { icon: 'bg-amber-400/15 text-amber-300 light:text-amber-700', bar: 'bg-amber-400', text: 'text-amber-300 light:text-amber-700', chip: 'border-amber-400/50 bg-amber-400/10' },
  accessibility: { icon: 'bg-emerald-400/15 text-emerald-300 light:text-emerald-700', bar: 'bg-emerald-400', text: 'text-emerald-300 light:text-emerald-700', chip: 'border-emerald-400/50 bg-emerald-400/10' },
  browsers: { icon: 'bg-violet-400/15 text-violet-300 light:text-violet-700', bar: 'bg-violet-400', text: 'text-violet-300 light:text-violet-700', chip: 'border-violet-400/50 bg-violet-400/10' },
};

const topicById = (id: NoteTopic) => NOTE_TOPICS.find((t) => t.id === id)!;

function Meta({ note }: { note: Note }) {
  return (
    <p className="text-xs text-tx-muted">
      {formatDate(note.date)} · {note.minutes} min read
    </p>
  );
}

function NoteRow({ note }: { note: Note }) {
  const style = TOPIC_STYLE[note.topic];
  return (
    <li>
      <Link to={`/notes/${note.slug}`} className="group relative flex gap-4 px-5 py-4 transition-colors hover:bg-white/[0.03] light:hover:bg-black/[0.03]">
        <span className={`absolute left-0 top-4 bottom-4 w-0.5 rounded-full opacity-0 transition-opacity group-hover:opacity-100 ${style.bar}`} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-tx-primary group-hover:text-tx-accent transition-colors">{note.title}</span>
          <span className="mt-1 block text-sm text-tx-secondary leading-relaxed line-clamp-2">{note.summary}</span>
          <span className="mt-1.5 block"><Meta note={note} /></span>
        </span>
      </Link>
    </li>
  );
}

export default function NotesIndexPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('topic');
  const active = NOTE_TOPICS.some((t) => t.id === asked) ? (asked as NoteTopic) : null;

  const latest = notes[0];
  const shownTopics = NOTE_TOPICS.filter((t) => !active || t.id === active);
  // In the full view the newest note is featured on top, so its section skips it
  const inTopic = (id: NoteTopic) => notes.filter((n) => n.topic === id && (active || n !== latest));

  const choose = (id: NoteTopic | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set('topic', id);
    else next.delete('topic');
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const chip = (selected: boolean, extra = '') =>
    `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
      selected ? `text-tx-primary ${extra || 'border-pink-500/50 bg-pink-500/10'}` : 'border-bd-primary text-tx-secondary hover:text-tx-primary'
    }`;

  return (
    <PageShell title="Notes">
      <section className="max-w-3xl mx-auto px-6 py-14">
        <p className="text-xs font-mono text-tx-accent/80 mb-2">Notes</p>
        <h1 className="text-4xl font-bold text-tx-primary mb-3">Write-ups</h1>
        <p className="text-lg text-tx-secondary mb-8">
          Problems I've run into while building things, and what I did about them.
        </p>

        {/* Topic filter */}
        <div className="flex flex-wrap gap-2 mb-10" role="group" aria-label="Filter notes by topic">
          <button type="button" onClick={() => choose(null)} aria-pressed={!active} className={chip(!active)}>
            All <span className="font-mono text-xs text-tx-muted">{notes.length}</span>
          </button>
          {NOTE_TOPICS.map((t) => (
            <button key={t.id} type="button" onClick={() => choose(t.id)} aria-pressed={active === t.id} className={chip(active === t.id, TOPIC_STYLE[t.id].chip)}>
              <Icon name={t.icon} size={14} className={TOPIC_STYLE[t.id].text} />
              {t.label} <span className="font-mono text-xs text-tx-muted">{notes.filter((n) => n.topic === t.id).length}</span>
            </button>
          ))}
        </div>

        {/* Latest, featured */}
        {!active && latest && (
          <Link to={`/notes/${latest.slug}`} className="group block glass rounded-2xl p-6 md:p-7 mb-12 transition-colors">
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-pink-500/15 px-2.5 py-0.5 font-semibold uppercase tracking-wider text-tx-accent">Latest</span>
              <span className={`inline-flex items-center gap-1 ${TOPIC_STYLE[latest.topic].text}`}>
                <Icon name={topicById(latest.topic).icon} size={13} /> {topicById(latest.topic).label}
              </span>
            </p>
            <h2 className="mt-3 text-2xl md:text-3xl font-bold text-tx-primary group-hover:text-tx-accent transition-colors">{latest.title}</h2>
            <p className="mt-3 text-tx-secondary leading-relaxed">{latest.summary}</p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <Meta note={latest} />
              <span className="text-sm font-medium text-tx-accent">Read it →</span>
            </div>
          </Link>
        )}

        {/* By topic */}
        <div className="space-y-10">
          {shownTopics.map((t) => {
            const list = inTopic(t.id);
            if (!list.length) return null;
            const style = TOPIC_STYLE[t.id];
            return (
              <section key={t.id} aria-labelledby={`topic-${t.id}`}>
                <div className="flex items-start gap-3 mb-3">
                  <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.icon}`}>
                    <Icon name={t.icon} size={18} />
                  </span>
                  <div>
                    <h2 id={`topic-${t.id}`} className="text-lg font-semibold text-tx-primary">{t.label}</h2>
                    <p className="text-sm text-tx-muted">{t.blurb}</p>
                  </div>
                </div>
                <ul className="glass rounded-2xl divide-y divide-bd-primary/60 overflow-hidden">
                  {list.map((n) => <NoteRow key={n.slug} note={n} />)}
                </ul>
              </section>
            );
          })}
        </div>
      </section>
    </PageShell>
  );
}
