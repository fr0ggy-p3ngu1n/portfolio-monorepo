import { Link } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import { notes, formatDate } from '../lib/content';

export default function NotesIndexPage() {
  return (
    <PageShell title="Notes">
      <section className="max-w-3xl mx-auto px-6 py-14">
        <p className="text-xs font-mono text-tx-accent/80 mb-2">Notes</p>
        <h1 className="text-4xl font-bold text-tx-primary mb-3">Write-ups</h1>
        <p className="text-lg text-tx-secondary mb-12">
          Problems I've run into while building things, and what I did about them.
        </p>
        <ul className="space-y-4">
          {notes.map((n) => (
            <li key={n.slug}>
              <Link to={`/notes/${n.slug}`} className="group block glass rounded-2xl p-6 transition-colors">
                <p className="text-xs text-tx-muted">
                  {formatDate(n.date)} · {n.minutes} min read
                </p>
                <h2 className="mt-1.5 text-xl font-semibold text-tx-primary group-hover:text-tx-accent transition-colors">
                  {n.title}
                </h2>
                <p className="mt-2 text-tx-secondary leading-relaxed">{n.summary}</p>
                {n.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {n.tags.map((t) => (
                      <span key={t} className="tag text-xs text-tx-primary px-2.5 py-0.5 rounded-full">{t}</span>
                    ))}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
