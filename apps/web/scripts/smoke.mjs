// Smoke test for the live site, run by the deploy workflow after each deploy
// (and by hand: `pnpm --filter web smoke`, or SITE_URL=http://localhost:4173).
// Loads the main pages in Chromium and fails on a bad status, a missing
// heading, an uncaught error or a console error (CSP blocks show up there);
// opens the hidden game; and checks the API routes the cards depend on.
import { chromium } from 'playwright';

const SITE = (process.env.SITE_URL ?? 'https://matthewsullivan.dev').replace(/\/$/, '');
const API = (process.env.API_URL ?? 'https://api.matthewsullivan.dev').replace(/\/$/, '');
const PAGES = ['/', '/playground', '/notes', '/uses', '/resume'];
// Third-party noise that isn't ours to fix
// cloudflareinsights: blocked by our own abort. "loopback address space":
// on GitHub's runners api.github.com can resolve to a local address, and
// Chrome's local-network protection then blocks the page's (optional)
// release and CI badges. Visitors never see it; the site handles a failed
// GitHub call by leaving those badges out.
const IGNORE = /cloudflareinsights|loopback` address space/;

const failures = [];
const fail = (msg) => { failures.push(msg); console.error(`FAIL ${msg}`); };
const ok = (msg) => console.log(`ok   ${msg}`);

// API routes behind the cards
for (const [path, type] of [
  ['/api/health', 'application/json'],
  ['/api/projects', 'application/json'],
  ['/api/now', 'application/json'],
  ['/api/gaming', 'application/json'],
  ['/api/music', 'application/json'],
  ['/api/activity', 'application/json'],
  ['/api/og/card?title=Smoke%20test', 'image/png'],
]) {
  let problem = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) { console.log(`retry ${path}: ${problem}`); await new Promise((r) => setTimeout(r, 15_000)); }
    try {
      const res = await fetch(API + path, { headers: { 'User-Agent': 'portfolio-smoke-test' } });
      const ct = res.headers.get('content-type') ?? '';
      problem = !res.ok || !ct.startsWith(type) ? `${res.status} ${ct}` : null;
      if (!problem && path === '/api/gaming' && (await res.json()).fallback) {
        console.log('note /api/gaming: Steam failed, served the last good answer');
      }
    } catch (err) {
      problem = err.message;
    }
    if (!problem) break;
  }
  if (problem) fail(`${path}: ${problem}`);
  else ok(path);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
// "Failed to load resource" console lines carry no URL, so requests are
// judged by the events below instead
page.on('console', (m) => m.type() === 'error' && !/^Failed to load resource/.test(m.text()) && !IGNORE.test(m.text()) && errors.push(`console: ${m.text()}`));
const ours = (url) => url.startsWith(SITE) || url.startsWith(API);
page.on('requestfailed', (r) => ours(r.url()) && errors.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
page.on('response', (r) => ours(r.url()) && r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url()}`));

// The newest note, from the Notes page
let notePath = null;
/** Problems loading one page, or [] */
async function loadPage(path) {
  errors.length = 0;
  let res;
  try {
    res = await page.goto(SITE + path, { waitUntil: 'networkidle', timeout: 45_000 });
  } catch (e) {
    return [e.message];
  }
  if (!res?.ok()) return [`HTTP ${res?.status()}`];
  const problems = [...errors];
  if (!(await page.locator('h1, h2').first().isVisible().catch(() => false))) problems.push('no heading');
  return problems;
}

// A failure is retried once, 15 s later: a deploy still rolling out or one
// slow upstream call shouldn't fail the run, but a real outage does
async function checkPage(path) {
  let problems = await loadPage(path);
  if (problems.length) {
    console.log(`retry ${path}: ${problems.join(' | ')}`);
    await page.waitForTimeout(15_000);
    problems = await loadPage(path);
  }
  if (problems.length) fail(`${path}: ${problems.join(' | ')}`);
  else ok(path);
}

for (const path of PAGES) {
  await checkPage(path);
  if (path === '/notes') notePath = await page.locator('a[href^="/notes/"]').first().getAttribute('href').catch(() => null);
}
if (notePath) await checkPage(notePath);
else fail('/notes: no note links');

// The game: hold the Gamer card, check it opens and renders, close it
try {
  errors.length = 0;
  await page.goto(SITE + '/', { waitUntil: 'networkidle' });
  const card = page.getByText('Hold to summon the Ring Runner').first();
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 20, box.y + 5);
  await page.mouse.down();
  await page.waitForTimeout(2200);
  await page.mouse.up();
  await page.getByRole('dialog', { name: /Road to Mordor/ }).waitFor({ timeout: 8000 });
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  if (errors.length) fail(`game: ${errors.join(' | ')}`);
  else ok('game opens, starts and closes');
} catch (err) {
  fail(`game: ${err.message}`);
}

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nAll checks passed');
