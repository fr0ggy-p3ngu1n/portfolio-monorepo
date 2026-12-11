import type { NowData, Project } from '@portfolio/shared';

// Data baked into the page at build time (see scripts/prerender.mjs), so the
// homepage renders immediately instead of waiting on the API. The server render
// seeds it directly; in the browser it's read from JSON script tags.
let projectSeed: Project[] | null = null;
let nowSeed: NowData | null = null;

export function seedProjects(projects: Project[]) {
  projectSeed = projects;
}

export function seedNow(now: NowData | null) {
  nowSeed = now;
}

function readScript<T>(id: string): T | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById(id);
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return null;
  }
}

export function prerenderedProjects(): Project[] | null {
  return projectSeed ?? readScript<Project[]>('prerendered-projects');
}

export function prerenderedNow(): NowData | null {
  return nowSeed ?? readScript<NowData>('prerendered-now');
}
