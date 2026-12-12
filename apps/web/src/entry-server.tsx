import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import type { GamingStats, MusicStats, NowData, Project } from '@portfolio/shared';
import { ThemeProvider } from './context/ThemeContext';
import { seedNow, seedProjects, seedStats } from './lib/prerendered';
import Home from './pages/Home';
import PlaygroundPage from './pages/PlaygroundPage';
import NotesIndexPage from './pages/NotesIndexPage';
import NotePage from './pages/NotePage';
import ProjectPage from './pages/ProjectPage';
import UsesPage from './pages/UsesPage';
import ResumePage from './pages/ResumePage';
import { notes, caseStudies } from './lib/content';

// Build-time render of the homepage, so crawlers and link previews get real
// content instead of an empty <div id="root">.
export function render(projects: Project[], now: NowData | null, music: MusicStats | null = null, gaming: GamingStats | null = null) {
  seedProjects(projects);
  seedNow(now);
  seedStats(music, gaming);
  return renderToString(
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <MemoryRouter>
          <Home />
        </MemoryRouter>
      </ThemeProvider>
    </MotionConfig>,
  );
}

// Every page other than the homepage, with its head tags, for the prerender
// script (pages + sitemap). Adding a Markdown note or case study adds a page.
export type PageInfo = { path: string; title: string; description: string; type?: 'article'; date?: string };

export function pages(): PageInfo[] {
  return [
    {
      path: '/playground',
      title: 'Playground',
      description: 'Live demos running on the same stack as matthewsullivan.dev: a link-preview card maker on Cloudflare Workers, C compiled to WebAssembly, GitHub activity, typing stats and live server stats.',
    },
    { path: '/notes', title: 'Notes', description: "Write-ups of problems I've run into while building things, and what I did about them." },
    ...notes.map((n) => ({ path: `/notes/${n.slug}`, title: n.title, description: n.summary, type: 'article' as const, date: n.date })),
    ...caseStudies.map((p) => ({ path: `/projects/${p.slug}`, title: `${p.title}: case study`, description: p.summary })),
    { path: '/uses', title: 'Uses', description: 'The hardware, software and services behind my work.' },
    { path: '/resume', title: 'Resume', description: 'Resume of Matthew Sullivan, Lead Full Stack Developer: experience, skills, education and projects.' },
  ];
}

function pageElement(path: string) {
  if (path === '/playground') return <PlaygroundPage />;
  if (path === '/notes') return <NotesIndexPage />;
  if (path.startsWith('/notes/')) return <NotePage slug={path.slice('/notes/'.length)} />;
  if (path.startsWith('/projects/')) return <ProjectPage slug={path.slice('/projects/'.length)} />;
  if (path === '/uses') return <UsesPage />;
  if (path === '/resume') return <ResumePage />;
  throw new Error(`No page for ${path}`);
}

export function renderPage(path: string) {
  return renderToString(
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <MemoryRouter initialEntries={[path]}>{pageElement(path)}</MemoryRouter>
      </ThemeProvider>
    </MotionConfig>,
  );
}
