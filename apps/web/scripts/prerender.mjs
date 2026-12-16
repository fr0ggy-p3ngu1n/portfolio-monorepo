// Runs after `vite build`. Renders the homepage to static HTML and writes the
// three HTML entry points Cloudflare Pages serves:
//   dist/index.html        — "/" with the homepage pre-rendered, projects, the Now card and music/gaming snapshots inlined
//   dist/<path>.html       — every other page (pages() in entry-server.tsx) pre-rendered with its own head tags
//   dist/sitemap.xml       — generated from the same page list
//   dist/admin/index.html  — empty app shell for /admin/* (see public/_redirects)
//   dist/404.html          — empty app shell; Pages serves it with a 404 status
import { build, loadEnv } from 'vite';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const serverOut = path.join(root, 'dist-server');

const env = loadEnv('production', root, 'VITE_');
const apiUrl = process.env.VITE_API_URL ?? env.VITE_API_URL;

await build({
  root,
  logLevel: 'warn',
  build: {
    ssr: 'src/entry-server.tsx',
    outDir: serverOut,
    emptyOutDir: true,
  },
});
const { render, pages, renderPage } = await import(pathToFileURL(path.join(serverOut, 'entry-server.js')).href);

let projects = [];
try {
  const res = await fetch(`${apiUrl}/api/projects`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  projects = await res.json();
} catch (err) {
  // Don't fail the deploy over this: the page still fetches projects at runtime.
  console.warn(`prerender: couldn't load projects from ${apiUrl} (${err.message}); rendering without them`);
}

// The Now card (edited in admin). Same deal: the page refetches it at runtime.
let now = null;
try {
  const res = await fetch(`${apiUrl}/api/now`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  now = await res.json();
} catch (err) {
  console.warn(`prerender: couldn't load the Now card from ${apiUrl} (${err.message}); using the built-in fallback`);
}

// Music (Last.fm) and gaming (Steam) snapshots, so those cards paint with real
// numbers; the page swaps in live data as soon as it loads (lib/liveStore.ts).
// The daily deploy-web cron keeps them from getting more than a day old.
async function snapshot(url, label) {
  try {
    const res = await fetch(url, { headers: { Origin: 'https://matthewsullivan.dev' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { stale: _stale, ...data } = await res.json();
    return data;
  } catch (err) {
    console.warn(`prerender: couldn't load ${label} from ${apiUrl} (${err.message}); the card loads it at runtime`);
    return null;
  }
}
const [music, gaming] = await Promise.all([
  snapshot(`${apiUrl}/api/music?period=1month`, 'music stats'),
  snapshot(`${apiUrl}/api/gaming`, 'gaming stats'),
]);

const shell = await readFile(path.join(dist, 'index.html'), 'utf8');
if (!shell.includes('<div id="root"></div>')) throw new Error('prerender: root div not found in dist/index.html');

const appHtml = render(projects, now, music, gaming);
// Escape "<" so project text can't close the script tag early.
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const statsScripts =
  (music ? `\n    <script type="application/json" id="prerendered-music">${json(music)}</script>` : '') +
  (gaming ? `\n    <script type="application/json" id="prerendered-gaming">${json(gaming)}</script>` : '');
const page = shell.replace(
  '<div id="root"></div>',
  `<div id="root">${appHtml}</div>\n    <script type="application/json" id="prerendered-projects">${json(projects)}</script>` +
    (now ? `\n    <script type="application/json" id="prerendered-now">${json(now)}</script>` : '') +
    statsScripts,
);

await writeFile(path.join(dist, 'index.html'), page);
// Every other page: the same shell with its own head tags (the homepage-only
// JSON-LD dropped), written as <path>.html, which Pages serves at <path>.
const SITE = 'https://matthewsullivan.dev';
const esc = (v) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function withHead(page) {
  const title = `${page.title} · Matthew Sullivan`;
  const url = SITE + page.path;
  const head = shell
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*"/, `$1${esc(page.description)}"`)
    .replace(/(<link rel="canonical" href=")[^"]*"/, `$1${url}"`)
    .replace(/(<meta property="og:url"\s+content=")[^"]*"/, `$1${url}"`)
    .replace(/(<meta property="og:type"\s+content=")[^"]*"/, `$1${page.type === 'article' ? 'article' : 'website'}"`)
    .replace(/(<meta (?:property="og:title"|name="twitter:title")\s+content=")[^"]*"/g, `$1${esc(title)}"`)
    .replace(/(<meta (?:property="og:description"|name="twitter:description")\s+content=")[^"]*"/g, `$1${esc(page.description)}"`)
    .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '');
  if (!head.includes(`<title>${esc(title)}</title>`) || !head.includes(`href="${url}"`)) {
    throw new Error(`prerender: head swap failed for ${page.path}`);
  }
  return head;
}

const pageList = pages();
let rendered = 0;
for (const page of pageList) {
  let html = '';
  try {
    html = renderPage(page.path);
    rendered++;
  } catch (err) {
    console.warn(`prerender: ${page.path} render failed (${err.message}); serving the empty shell`);
  }
  const file = path.join(dist, `${page.path.slice(1)}.html`);
  await mkdir(path.dirname(file), { recursive: true });
  // /playground has the music and gaming cards too; /uses shows Steam hours
  const extra = page.path === '/playground' || page.path === '/uses' ? statsScripts : '';
  await writeFile(file, withHead(page).replace('<div id="root"></div>', `<div id="root">${html}</div>${extra}`));
}

// Sitemap from the same list, so new notes and case studies appear in it
const today = new Date().toISOString().slice(0, 10);
const urls = [
  { loc: `${SITE}/`, lastmod: today, priority: '1.0' },
  ...pageList.map((p) => ({ loc: SITE + p.path, lastmod: p.date ?? today, priority: p.path.split('/').length > 2 ? '0.6' : '0.5' })),
  { loc: `${SITE}/brand/`, priority: '0.3' },
];
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n${u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ''}    <priority>${u.priority}</priority>\n  </url>`).join('\n')}
</urlset>
`);

await mkdir(path.join(dist, 'admin'), { recursive: true });
await writeFile(path.join(dist, 'admin', 'index.html'), shell);
await writeFile(path.join(dist, '404.html'), shell);
await rm(serverOut, { recursive: true, force: true });

console.log(`prerender: homepage rendered (${(appHtml.length / 1024).toFixed(0)} KB, ${projects.length} projects, Now card ${now ? 'from API' : 'fallback'}, music ${music ? 'snapshot' : 'none'}, gaming ${gaming ? 'snapshot' : 'none'}; ${rendered}/${pageList.length} other pages, sitemap ${urls.length} URLs)`);
