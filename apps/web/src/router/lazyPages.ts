import { lazy } from 'react';

// Pages that carry Markdown content (and `marked`) load on demand, so the
// homepage bundle stays small. main.tsx preloads the current page's chunk
// before the first render, so a pre-rendered page never flashes empty.
const loaders = {
  notes: () => import('../pages/NotesIndexPage'),
  note: () => import('../pages/NotePage'),
  project: () => import('../pages/ProjectPage'),
  uses: () => import('../pages/UsesPage'),
  resume: () => import('../pages/ResumePage'),
};

export const NotesIndexPage = lazy(loaders.notes);
export const NotePage = lazy(loaders.note);
export const ProjectPage = lazy(loaders.project);
export const UsesPage = lazy(loaders.uses);
export const ResumePage = lazy(loaders.resume);

export function preloadPage(pathname: string): Promise<unknown> {
  if (pathname === '/notes') return loaders.notes();
  if (pathname.startsWith('/notes/')) return loaders.note();
  if (pathname.startsWith('/projects/')) return loaders.project();
  if (pathname === '/uses') return loaders.uses();
  if (pathname === '/resume') return loaders.resume();
  return Promise.resolve();
}
