import { createLiveStore } from './liveStore';

// Latest GitHub release for a repo ("owner/name"), fetched from the visitor's
// browser: GitHub's unauthenticated limit is 60 requests an hour per IP, which
// a Worker's shared egress IPs would blow through (see lib/typing.ts).
// One copy per repo per page, shared by every component that asks, and
// rechecked every 30 minutes without a reload (liveStore.ts).
export type Release = { tag: string; date: string; url: string };

const cache = new Map<string, Promise<Release | null>>();

export function loadRelease(repo: string): Promise<Release | null> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return Promise.resolve(null);
  let p = cache.get(repo);
  if (!p) {
    p = fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { tag_name?: string; published_at?: string; html_url?: string } | null) =>
        j?.tag_name && j.published_at && j.html_url?.startsWith(`https://github.com/${repo}/`)
          ? { tag: j.tag_name, date: j.published_at, url: j.html_url }
          : null,
      )
      .catch(() => null);
    cache.set(repo, p);
    p.then((r) => { if (!r) cache.delete(repo); });
  }
  return p;
}

const useLiveRelease = createLiveStore<string, Release>(() => '', () => null, {
  refreshMs: 30 * 60_000,
  revisitMs: 15 * 60_000,
  fetcher: (repo) => {
    cache.delete(repo); // the module cache is only for one-off callers
    return loadRelease(repo);
  },
});

export function useLatestRelease(repo: string | null | undefined): Release | null {
  return useLiveRelease(repo || '') ?? null;
}

export const releaseDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
