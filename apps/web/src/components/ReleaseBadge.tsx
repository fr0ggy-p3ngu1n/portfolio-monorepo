import { useLatestRelease, releaseDate } from '../lib/releases';

// "v0.1.1 · Dec 10, 2026", linking to the release. Renders nothing until
// GitHub answers (or if it doesn't), so it never leaves an empty pill.
export default function ReleaseBadge({ repo, className = '' }: { repo: string; className?: string }) {
  const release = useLatestRelease(repo);
  if (!release) return null;
  return (
    <a
      href={release.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1.5 rounded-full border border-pink-500/40 bg-pink-500/10 px-2.5 py-0.5 text-xs font-medium text-tx-accent hover:bg-pink-500/20 transition-colors ${className}`}
      title="Latest release on GitHub"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-pink-500" aria-hidden="true" />
      <span className="font-mono">{release.tag}</span>
      <span className="text-tx-muted">· {releaseDate(release.date)}</span>
    </a>
  );
}
