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
const IGNORE = /cloudflareinsights/;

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
  try {
    const res = await fetch(API + path, { headers: { 'User-Agent': 'portfolio-smoke-test' } });
    const ct = res.headers.get('content-type') ?? '';
    if (!res.ok || !ct.startsWith(type)) fail(`${path}: ${res.status} ${ct}`);
    else ok(`${path} ${res.status}`);
  } catch (err) {
    fail(`${path}: ${err.message}`);
  }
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
for (const path of PAGES) {
  errors.length = 0;
  const res = await page.goto(SITE + path, { waitUntil: 'networkidle', timeout: 45_000 }).catch((e) => fail(`${path}: ${e.message}`));
  if (!res) continue;
  if (!res.ok()) { fail(`${path}: HTTP ${res.status()}`); continue; }
  if (!(await page.locator('h1, h2').first().isVisible().catch(() => false))) fail(`${path}: no heading`);
  if (path === '/notes') notePath = await page.locator('a[href^="/notes/"]').first().getAttribute('href').catch(() => null);
  if (errors.length) fail(`${path}: ${errors.join(' | ')}`);
  else ok(path);
}
if (notePath) {
  errors.length = 0;
  const res = await page.goto(SITE + notePath, { waitUntil: 'networkidle' });
  if (!res?.ok() || errors.length) fail(`${notePath}: ${res?.status()} ${errors.join(' | ')}`);
  else ok(notePath);
} else fail('/notes: no note links');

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
