import { Link, useParams } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import NotFound from './NotFound';
import { noteBySlug, notes, formatDate } from '../lib/content';

export default function NotePage({ slug: slugProp }: { slug?: string }) {
  const params = useParams();
  const note = noteBySlug(slugProp ?? params.slug ?? '');
  if (!note) return <NotFound />;
  const others = notes.filter((n) => n.slug !== note.slug).slice(0, 2);

  return (
    <PageShell title={note.title} back={{ to: '/notes', label: 'Back to notes' }}>
      <article className="max-w-3xl mx-auto px-6 py-14">
        <Link to="/notes" className="text-xs font-mono text-tx-accent/80 hover:underline">Notes</Link>
        <h1 className="mt-2 text-3xl md:text-4xl font-bold text-tx-primary leading-tight">{note.title}</h1>
        <p className="mt-3 text-sm text-tx-muted">
          <time dateTime={note.date}>{formatDate(note.date)}</time> · {note.minutes} min read
        </p>
        <div className="prose-site mt-10" dangerouslySetInnerHTML={{ __html: note.html }} />
      </article>
      {others.length > 0 && (
        <aside className="max-w-3xl mx-auto px-6 pb-10" aria-labelledby="more-notes">
          <h2 id="more-notes" className="text-sm font-semibold text-tx-muted uppercase tracking-wider mb-4">More notes</h2>
          <ul className="grid sm:grid-cols-2 gap-4">
            {others.map((n) => (
              <li key={n.slug}>
                <Link to={`/notes/${n.slug}`} className="group block glass rounded-xl p-5 h-full">
                  <p className="font-semibold text-tx-primary group-hover:text-tx-accent transition-colors">{n.title}</p>
                  <p className="mt-1 text-sm text-tx-secondary">{n.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </PageShell>
  );
}
