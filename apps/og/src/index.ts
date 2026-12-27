import { Hono } from 'hono';
import ogRoutes from './routes/og';

// Link-preview images (satori + resvg), split out of portfolio-api so the
// main Worker stays well under the 3 MB free-plan size limit: the renderer
// and its WebAssembly are about half of what the API used to ship.
//
// Not on any route or domain of its own: portfolio-api forwards /api/og/*
// here through a service binding (OG), so the public URLs didn't change.
// CORS and the secure headers are added by portfolio-api on the way out.

export type Bindings = {
  OG_LIMIT: RateLimit;
};

const app = new Hono<{ Bindings: Bindings }>();
app.route('/api/og', ogRoutes);
app.notFound((c) => c.json({ error: 'Not found' }, 404));

export default app;
