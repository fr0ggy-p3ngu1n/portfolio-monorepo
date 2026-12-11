// Which projects have a case study, without loading any Markdown: the glob is
// lazy, so only file names end up in the main bundle (the text and `marked`
// load with the case study page itself; see lib/content.ts).
const projectFiles = import.meta.glob('../content/projects/*.md', { query: '?raw', import: 'default' });

const slugs = new Set(Object.keys(projectFiles).map((p) => p.split('/').pop()!.replace(/\.md$/, '')));

export const slugify = (title: string) =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Case study slug for a homepage project card (file name = slugified title) */
export const caseStudySlugForTitle = (title: string) => (slugs.has(slugify(title)) ? slugify(title) : null);

/** "owner/name" from a GitHub repo URL */
export const githubRepo = (url: string | null | undefined) =>
  url?.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1] ?? null;
