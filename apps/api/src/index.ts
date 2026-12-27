import { Hono, type Context } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { cors } from './middleware/cors';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import contactRoutes from './routes/contact';
import resumeRoutes      from './routes/resume';
import leaderboardRoutes from './routes/leaderboard';
import analyticsRoutes   from './routes/analytics';
import statusRoutes      from './routes/status';
import activityRoutes    from './routes/activity';
import nowRoutes         from './routes/now';
import musicRoutes       from './routes/music';
import gamingRoutes, { trackSteamSession } from './routes/gaming';

export type Bindings = {
  DB: D1Database;
  ASSETS: R2Bucket;
  JWT_SECRET: string;
  ADMIN_PASSWORD_HASH: string;
  RESEND_API_KEY: string;
  CONTACT_EMAIL: string;
  CLOUDFLARE_API_TOKEN: string;
  CLOUDFLARE_ACCOUNT_ID: string;
  CONTACT_LIMIT: RateLimit;
  LEADERBOARD_LIMIT: RateLimit;
  STATUS_LIMIT: RateLimit;
  // Link-preview renderer, its own Worker (apps/og) to keep this one small
  OG: Fetcher;
  ACTIVITY_LIMIT: RateLimit;
  MUSIC_LIMIT: RateLimit;
  GAMING_LIMIT: RateLimit;
  // Steam (routes/gaming.ts): API key secret + SteamID64 var
  STEAM_API_KEY?: string;
  STEAM_ID?: string;
  // Last.fm (routes/music.ts): API key secret + username var
  LASTFM_API_KEY?: string;
  LASTFM_USER?: string;
  // Fine-grained GitHub token, public repositories read-only (routes/activity.ts)
  GITHUB_TOKEN?: string;
  // Set by the deploy workflow (wrangler deploy --var)
  GIT_SHA?: string;
  DEPLOYED_AT?: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', cors);
// nosniff, frame-deny, etc. CORP stays cross-origin: the site, link-preview
// crawlers and other sites load the OG images and resume from this origin
app.use('*', secureHeaders({ crossOriginResourcePolicy: 'cross-origin' }));

app.get('/api/health', (c) => c.json({ ok: true }));

app.route('/api/auth', authRoutes);
app.route('/api/projects', projectRoutes);
app.route('/api/contact', contactRoutes);
app.route('/api/resume', resumeRoutes);
// Forwarded to portfolio-og, and cached here at the edge (a Worker with no
// route of its own can't rely on the Cache API). Re-wrapped so the headers
// above can be added.
const og = async (c: Context<{ Bindings: Bindings }>) => {
  const cache = caches.default;
  const key = new Request(c.req.url, { method: 'GET' });
  if (c.req.method === 'GET') {
    const hit = await cache.match(key);
    if (hit) {
      const res = new Response(hit.body, hit);
      res.headers.set('X-Cache', 'HIT');
      return res;
    }
  }
  const upstream = await c.env.OG.fetch(c.req.raw);
  const res = new Response(upstream.body, upstream);
  if (c.req.method === 'GET' && res.ok && /public/.test(res.headers.get('cache-control') ?? '')) {
    c.executionCtx.waitUntil(cache.put(key, res.clone()));
  }
  return res;
};
app.all('/api/og', og);
app.all('/api/og/*', og);
app.route('/api/leaderboard', leaderboardRoutes);
app.route('/api/analytics',   analyticsRoutes);
app.route('/api/status',      statusRoutes);
app.route('/api/activity',    activityRoutes);
app.route('/api/now',         nowRoutes);
app.route('/api/music',       musicRoutes);
app.route('/api/gaming',      gamingRoutes);

// Cron trigger (wrangler.toml): every 5 minutes, note whether a Steam game is
// being played, so the Gaming card can say how long the session has run
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(trackSteamSession(env).catch((err) => console.error('steam session cron:', err instanceof Error ? err.message : err)));
  },
};
