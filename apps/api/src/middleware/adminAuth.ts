import { jwt } from 'hono/jwt';
import type { MiddlewareHandler } from 'hono';
import type { Bindings } from '../index';

// The admin session is a JWT in an HttpOnly cookie (set by POST
// /api/auth/login), so page scripts can never read it. SameSite=Strict keeps
// other sites from sending it; matthewsullivan.dev and api.matthewsullivan.dev
// are the same site, so the admin's own requests carry it.
export const SESSION_COOKIE = 'admin_session';

/** Hono's JWT middleware reading the session cookie. Call as adminAuth(). */
export const adminAuth = (): MiddlewareHandler<{ Bindings: Bindings }> => {
  return async (c, next) => {
    const jwtMiddleware = jwt({ secret: c.env.JWT_SECRET, alg: 'HS256', cookie: SESSION_COOKIE });
    return jwtMiddleware(c, next);
  };
};
