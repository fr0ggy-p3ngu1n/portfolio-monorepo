import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { UpdateNowSchema, type NowData } from '@portfolio/shared';
import { adminAuth } from '../middleware/adminAuth';
import type { Bindings } from '../index';

// The homepage "Now" card. The build bakes it into the page; the browser
// refetches it on load, so an admin edit shows up without a redeploy.
const app = new Hono<{ Bindings: Bindings }>();

async function readNow(db: D1Database): Promise<NowData | null> {
  const row = await db
    .prepare('SELECT value, updatedAt FROM Setting WHERE key = ?')
    .bind('now')
    .first<{ value: string; updatedAt: string }>();
  if (!row) return null;
  const { items } = JSON.parse(row.value) as Pick<NowData, 'items'>;
  return { items, updatedAt: new Date(row.updatedAt).toISOString() };
}

app.get('/', async (c) => {
  const now = await readNow(c.env.DB);
  if (!now) return c.json({ error: 'Not found' }, 404);
  return c.json(now, 200, { 'Cache-Control': 'public, max-age=60' });
});

app.put('/', adminAuth(), zValidator('json', UpdateNowSchema), async (c) => {
  const { items } = c.req.valid('json');
  const updatedAt = new Date().toISOString();
  await c.env.DB
    .prepare(
      `INSERT INTO Setting (key, value, updatedAt) VALUES ('now', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`,
    )
    .bind(JSON.stringify({ items }), updatedAt)
    .run();
  return c.json({ items, updatedAt } satisfies NowData);
});

export default app;
