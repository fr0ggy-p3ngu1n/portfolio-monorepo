import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import type { NowData, Project } from '@portfolio/shared';
import { ThemeProvider } from './context/ThemeContext';
import { seedNow, seedProjects } from './lib/prerendered';
import Home from './pages/Home';
import PlaygroundPage from './pages/PlaygroundPage';

// Build-time render of the homepage, so crawlers and link previews get real
// content instead of an empty <div id="root">.
export function render(projects: Project[], now: NowData | null) {
  seedProjects(projects);
  seedNow(now);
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

// Build-time render of /playground (it needs no API data)
export function renderPlayground() {
  return renderToString(
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <MemoryRouter initialEntries={['/playground']}>
          <PlaygroundPage />
        </MemoryRouter>
      </ThemeProvider>
    </MotionConfig>,
  );
}
