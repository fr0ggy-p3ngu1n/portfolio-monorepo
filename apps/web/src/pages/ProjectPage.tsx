import { Link, useParams } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import ReleaseBadge from '../components/ReleaseBadge';
import NotFound from './NotFound';
import { caseStudyBySlug, caseStudies } from '../lib/content';

export default function ProjectPage({ slug: slugProp }: { slug?: string }) {
  const params = useParams();
  const project = caseStudyBySlug(slugProp ?? params.slug ?? '');
  if (!project) return <NotFound />;
  const others = caseStudies.filter((p) => p.slug !== project.slug);

  return (
    <PageShell title={project.title}>
      <article className="max-w-3xl mx-auto px-6 py-14">
        <p className="text-xs font-mono text-tx-accent/80">Case study</p>
        <h1 className="mt-2 text-4xl font-bold text-tx-primary">{project.title}</h1>
        <p className="mt-3 text-lg text-tx-secondary">{project.summary}</p>

        <dl className="mt-6 grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
          <div>
            <dt className="text-xs text-tx-muted">Role</dt>
            <dd className="text-tx-primary">{project.role}</dd>
          </div>
          <div>
            <dt className="text-xs text-tx-muted">When</dt>
            <dd className="text-tx-primary">{project.period}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {project.url && (
            <a href={project.url} target="_blank" rel="noopener noreferrer" className="glass-accent px-4 py-2 rounded-xl text-sm font-semibold text-pink-200 hover:text-pink-100 transition-colors">
              Live site ↗
            </a>
          )}
          {project.repo && (
            <a href={`https://github.com/${project.repo}`} target="_blank" rel="noopener noreferrer" className="glass px-4 py-2 rounded-xl text-sm font-medium text-tx-secondary hover:text-tx-primary transition-colors">
              GitHub ↗
            </a>
          )}
          {project.releases && project.repo && <ReleaseBadge repo={project.repo} />}
        </div>

        {project.image && (
          <img
            src={project.image}
            alt={project.imageAlt}
            loading="eager"
            decoding="async"
            className="mt-10 w-full max-h-[480px] object-contain rounded-2xl border border-bd-primary bg-bg-surface"
          />
        )}

        <div className="prose-site mt-10" dangerouslySetInnerHTML={{ __html: project.html }} />

        {project.stack.length > 0 && (
          <div className="mt-10">
            <h2 className="text-sm font-semibold text-tx-muted uppercase tracking-wider mb-3">Built with</h2>
            <div className="flex flex-wrap gap-1.5">
              {project.stack.map((s) => (
                <span key={s} className="tag text-xs text-tx-primary px-2.5 py-1 rounded-full">{s}</span>
              ))}
            </div>
          </div>
        )}
      </article>

      {others.length > 0 && (
        <aside className="max-w-3xl mx-auto px-6 pb-10" aria-labelledby="more-projects">
          <h2 id="more-projects" className="text-sm font-semibold text-tx-muted uppercase tracking-wider mb-4">More case studies</h2>
          <ul className="grid sm:grid-cols-2 gap-4">
            {others.map((p) => (
              <li key={p.slug}>
                <Link to={`/projects/${p.slug}`} className="group block glass rounded-xl p-5 h-full">
                  <p className="font-semibold text-tx-primary group-hover:text-tx-accent transition-colors">{p.title}</p>
                  <p className="mt-1 text-sm text-tx-secondary">{p.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </PageShell>
  );
}
