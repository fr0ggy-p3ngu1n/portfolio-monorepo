import { Link } from 'react-router-dom';
import PageShell from '../components/layout/PageShell';
import { RESUME_URL } from '../lib/api';
import resumeHtml from '../content/resume.html?raw';

// The resume as a web page (searchable, always current), with the PDF one
// click away. Body copied from the PDF source by scripts/sync-resume.mjs;
// contact details are deliberately left off the public page.
const tagline = resumeHtml.match(/<!-- tagline: (.*?) -->/)?.[1].replace(/&amp;/g, '&') ?? '';

export default function ResumePage() {
  return (
    <PageShell title="Resume">
      <section className="max-w-3xl mx-auto px-6 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-tx-accent/80 mb-2">Resume</p>
            <h1 className="text-4xl font-bold text-tx-primary">Matthew Sullivan</h1>
            {tagline && <p className="mt-2 text-lg text-tx-secondary">{tagline}</p>}
            <p className="mt-1 text-sm text-tx-muted">Gilbert, Arizona</p>
          </div>
          <a
            href={RESUME_URL}
            download="Matthew Sullivan - Resume.pdf"
            className="glass-accent px-5 py-2.5 rounded-xl text-sm font-semibold text-pink-200 hover:text-pink-100 transition-colors"
          >
            Download PDF
          </a>
        </div>
        <p className="mt-4 text-sm text-tx-secondary">
          <a href="https://www.linkedin.com/in/mlsulli" target="_blank" rel="noopener noreferrer" className="text-tx-accent hover:underline">LinkedIn ↗</a>
          <span className="mx-2 text-tx-muted">·</span>
          <a href="https://github.com/fr0ggy-p3ngu1n" target="_blank" rel="noopener noreferrer" className="text-tx-accent hover:underline">GitHub ↗</a>
          <span className="mx-2 text-tx-muted">·</span>
          <Link to="/#contact" className="text-tx-accent hover:underline">Get in touch</Link>
        </p>
        <div className="resume-body mt-6" dangerouslySetInnerHTML={{ __html: resumeHtml }} />
      </section>
    </PageShell>
  );
}
