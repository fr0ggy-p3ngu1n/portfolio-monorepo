// Runs after `vite build`. Renders the homepage to static HTML and writes the
// three HTML entry points Cloudflare Pages serves:
//   dist/index.html        — "/" with the homepage pre-rendered, projects and the Now card inlined
//   dist/playground.html   — /playground pre-rendered, with its own title and description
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
const { render, renderPlayground } = await import(pathToFileURL(path.join(serverOut, 'entry-server.js')).href);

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

const shell = await readFile(path.join(dist, 'index.html'), 'utf8');
if (!shell.includes('<div id="root"></div>')) throw new Error('prerender: root div not found in dist/index.html');

const appHtml = render(projects, now);
// Escape "<" so project text can't close the script tag early.
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const page = shell.replace(
  '<div id="root"></div>',
  `<div id="root">${appHtml}</div>\n    <script type="application/json" id="prerendered-projects">${json(projects)}</script>` +
    (now ? `\n    <script type="application/json" id="prerendered-now">${json(now)}</script>` : ''),
);

await writeFile(path.join(dist, 'index.html'), page);
// /playground: same shell with its own head tags (homepage-only JSON-LD dropped)
const PG_TITLE = 'Playground · Matthew Sullivan';
const PG_DESC = 'Live demos running on the same stack as matthewsullivan.dev: a link-preview card maker on Cloudflare Workers, C compiled to WebAssembly, GitHub activity, and live server stats.';
let pgHead = shell
  .replace(/<title>[^<]*<\/title>/, `<title>${PG_TITLE}</title>`)
  .replace(/(<meta name="description" content=")[^"]*"/, `$1${PG_DESC}"`)
  .replace(/(<link rel="canonical" href=")[^"]*"/, '$1https://matthewsullivan.dev/playground"')
  .replace(/(<meta property="og:url"\s+content=")[^"]*"/, '$1https://matthewsullivan.dev/playground"')
  .replace(/(<meta (?:property="og:title"|name="twitter:title")\s+content=")[^"]*"/g, `$1${PG_TITLE}"`)
  .replace(/(<meta (?:property="og:description"|name="twitter:description")\s+content=")[^"]*"/g, `$1${PG_DESC}"`)
  .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '');
for (const needle of [PG_TITLE, 'https://matthewsullivan.dev/playground"']) {
  if (!pgHead.includes(needle)) throw new Error(`prerender: playground head swap failed (${needle})`);
}
let pgHtml = '';
try {
  pgHtml = renderPlayground();
} catch (err) {
  console.warn(`prerender: /playground render failed (${err.message}); serving the empty shell`);
}
// playground.html, which Pages serves at /playground (no trailing-slash redirect)
await writeFile(path.join(dist, 'playground.html'), pgHead.replace('<div id="root"></div>', `<div id="root">${pgHtml}</div>`));
await mkdir(path.join(dist, 'admin'), { recursive: true });
await writeFile(path.join(dist, 'admin', 'index.html'), shell);
await writeFile(path.join(dist, '404.html'), shell);
await rm(serverOut, { recursive: true, force: true });

console.log(`prerender: homepage rendered (${(appHtml.length / 1024).toFixed(0)} KB, ${projects.length} projects, Now card ${now ? 'from API' : 'fallback'}; /playground ${(pgHtml.length / 1024).toFixed(0)} KB)`);
