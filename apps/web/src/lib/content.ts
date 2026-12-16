import { marked } from 'marked';

// Notes and project case studies are Markdown files in src/content, bundled
// at build time (no database). Each starts with a small front-matter block:
//
//   ---
//   title: Fitting a board on any screen
//   date: 2026-12-10
//   tags: [flutter, accessibility]
//   ---
//
// Values are strings, except [a, b] lists. Content is ours, so marked's HTML
// output is trusted (no user input ever reaches it).

type Front = Record<string, string | string[]>;

function parse(raw: string): { front: Front; body: string } {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { front: {}, body: raw };
  const front: Front = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    const value = kv[2].trim();
    front[kv[1]] = value.startsWith('[') && value.endsWith(']')
      ? value.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
      : value.replace(/^["']|["']$/g, '');
  }
  return { front, body: m[2] };
}

const str = (f: Front, k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
const list = (f: Front, k: string) => (Array.isArray(f[k]) ? (f[k] as string[]) : []);
const slugOf = (path: string) => path.split('/').pop()!.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');

function readingMinutes(body: string) {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 230));
}

// ─── Notes ───────────────────────────────────────────────────────────────────

// Topics group the Notes page. Each note sets `topic:` in its front matter to
// one of these ids; anything else falls under the last one.
export const NOTE_TOPICS = [
  { id: 'cloudflare', label: 'Cloudflare and caching', icon: 'cloud', blurb: 'Workers, caches, deploys, and the APIs behind this site.' },
  { id: 'embedded', label: 'Embedded and WebAssembly', icon: 'chip', blurb: 'C, firmware habits, and code running where it usually can\'t.' },
  { id: 'accessibility', label: 'Accessibility and AAC', icon: 'mic', blurb: 'Sprout, read aloud, and software that has to work every time.' },
  { id: 'browsers', label: 'Browsers and media', icon: 'globe', blurb: 'Audio, embeds, and working with the browser\'s security rules.' },
] as const;
export type NoteTopic = (typeof NOTE_TOPICS)[number]['id'];
const topicOf = (v: string): NoteTopic =>
  (NOTE_TOPICS.find((t) => t.id === v)?.id ?? NOTE_TOPICS[NOTE_TOPICS.length - 1].id);

export type Note = {
  slug: string;
  title: string;
  date: string; // YYYY-MM-DD
  summary: string;
  topic: NoteTopic;
  tags: string[];
  minutes: number;
  html: string;
};

const noteFiles = import.meta.glob('../content/notes/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const notes: Note[] = Object.entries(noteFiles)
  .map(([path, raw]) => {
    const { front, body } = parse(raw);
    return {
      slug: slugOf(path),
      title: str(front, 'title'),
      date: str(front, 'date'),
      summary: str(front, 'summary'),
      topic: topicOf(str(front, 'topic')),
      tags: list(front, 'tags'),
      minutes: readingMinutes(body),
      html: marked.parse(body, { async: false }) as string,
    };
  })
  .filter((n) => n.title && n.date)
  .sort((a, b) => b.date.localeCompare(a.date));

export const noteBySlug = (slug: string) => notes.find((n) => n.slug === slug) ?? null;

// ─── Project case studies ────────────────────────────────────────────────────

export type CaseStudy = {
  slug: string;
  title: string;
  summary: string;
  role: string;
  period: string;
  url: string;
  repo: string; // "owner/name" on GitHub, or ''
  releases: boolean; // show the latest GitHub release
  image: string;
  imageAlt: string;
  stack: string[];
  order: number;
  html: string;
};

const projectFiles = import.meta.glob('../content/projects/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const caseStudies: CaseStudy[] = Object.entries(projectFiles)
  .map(([path, raw]) => {
    const { front, body } = parse(raw);
    return {
      slug: slugOf(path),
      title: str(front, 'title'),
      summary: str(front, 'summary'),
      role: str(front, 'role'),
      period: str(front, 'period'),
      url: str(front, 'url'),
      repo: str(front, 'repo'),
      releases: str(front, 'releases') === 'true',
      image: str(front, 'image'),
      imageAlt: str(front, 'imageAlt'),
      stack: list(front, 'stack'),
      order: Number(str(front, 'order')) || 99,
      html: marked.parse(body, { async: false }) as string,
    };
  })
  .filter((p) => p.title)
  .sort((a, b) => a.order - b.order);

export const caseStudyBySlug = (slug: string) => caseStudies.find((p) => p.slug === slug) ?? null;

/** Case study for a homepage project card, matched by title */
export const caseStudyForTitle = (title: string) =>
  caseStudies.find((p) => p.title.toLowerCase() === title.toLowerCase()) ?? null;

export const formatDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
