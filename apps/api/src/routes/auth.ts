import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { setCookie, deleteCookie } from 'hono/cookie';
import { verifyPassword, createToken } from '../lib/auth';
import { adminAuth, SESSION_COOKIE } from '../middleware/adminAuth';
import { createPrismaClient } from '../lib/prisma';
import type { Bindings } from '../index';

const app = new Hono<{ Bindings: Bindings }>();

const loginSchema = z.object({
  password: z.string().min(1, 'Password is required').max(256, 'Password is too long'),
});

const SESSION_SECONDS = 24 * 60 * 60; // matches the JWT's exp (lib/auth.ts)
const COOKIE = { path: '/api', httpOnly: true, secure: true, sameSite: 'Strict' } as const;

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

app.post('/login', zValidator('json', loginSchema), async (c) => {
  const { password } = c.req.valid('json');
  const db = createPrismaClient(c.env.DB);
  const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
  const windowStart = new Date(Date.now() - WINDOW_MS);

  // Opportunistic cleanup — no cron trigger needed, just prune anything
  // outside the window whenever a login attempt happens to come in.
  await db.loginAttempt.deleteMany({ where: { attemptedAt: { lt: windowStart } } });

  const recentAttempts = await db.loginAttempt.count({
    where: { ip, attemptedAt: { gte: windowStart } },
  });
  if (recentAttempts >= MAX_ATTEMPTS) {
    return c.json({ error: 'Too many attempts. Try again in a few minutes.' }, 429);
  }

  const isValid = await verifyPassword(password, c.env.ADMIN_PASSWORD_HASH);
  if (!isValid) {
    await db.loginAttempt.create({ data: { ip } });
    return c.json({ error: 'Invalid password' }, 401);
  }

  // Successful login clears this IP's recent failures.
  await db.loginAttempt.deleteMany({ where: { ip } });

  // The token goes in an HttpOnly cookie, never in the response body, so no
  // page script can read it
  const token = await createToken(c.env.JWT_SECRET);
  setCookie(c, SESSION_COOKIE, token, { ...COOKIE, maxAge: SESSION_SECONDS });
  return c.json({ ok: true, expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000).toISOString() });
});

// Whether this browser has a live session, and until when
app.get('/session', adminAuth(), (c) => {
  const { exp } = c.get('jwtPayload') as { exp: number };
  return c.json({ ok: true, expiresAt: new Date(exp * 1000).toISOString() }, 200, { 'Cache-Control': 'no-store' });
});

app.post('/logout', (c) => {
  deleteCookie(c, SESSION_COOKIE, COOKIE);
  return c.json({ ok: true });
});

export default app;
