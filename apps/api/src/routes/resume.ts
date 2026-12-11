import { Hono } from 'hono';
import { adminAuth } from '../middleware/adminAuth';
import type { Bindings } from '../index';

const app = new Hono<{ Bindings: Bindings }>();

// ─── Public: serve resume from R2 ────────────────────────────────────────────

app.get('/', async (c) => {
  // Browsers revalidate on every download (cheap: a 304 when unchanged), so a
  // newly uploaded resume is what the next click gets. It used to be cached
  // for 7 days, which kept serving the old PDF after an upload.
  const ifNoneMatch = c.req.header('If-None-Match');
  const head = await c.env.ASSETS.head('resume.pdf');
  if (!head) return c.json({ error: 'Resume not found' }, 404);
  const headers = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'attachment; filename="Matthew Sullivan - Resume.pdf"',
    'Cache-Control': 'no-cache',
    ETag: head.httpEtag,
    'Last-Modified': head.uploaded.toUTCString(),
  };
  if (ifNoneMatch && ifNoneMatch === head.httpEtag) return new Response(null, { status: 304, headers });

  const obj = await c.env.ASSETS.get('resume.pdf');
  if (!obj) return c.json({ error: 'Resume not found' }, 404);
  return new Response(obj.body as ReadableStream, { headers });
});

// ─── Admin: what's currently live ─────────────────────────────────────────────

app.get('/info', adminAuth(), async (c) => {
  const head = await c.env.ASSETS.head('resume.pdf');
  if (!head) return c.json({ exists: false });
  return c.json({
    exists: true,
    uploaded: head.uploaded.toISOString(),
    size: head.size,
    filename: head.customMetadata?.filename ?? null,
  });
});

// ─── Admin: upload new resume ─────────────────────────────────────────────────

app.put('/', adminAuth(), async (c) => {
  const formData = await c.req.formData();
  const file = formData.get('resume') as File | null;

  if (!file) return c.json({ error: 'No file provided' }, 400);
  if (file.type !== 'application/pdf') return c.json({ error: 'File must be a PDF' }, 400);
  if (file.size > 10 * 1024 * 1024) return c.json({ error: 'File too large (max 10 MB)' }, 400);
  // The browser sets file.type from the extension; check it really is a PDF
  const magic = new TextDecoder().decode(new Uint8Array(await file.slice(0, 5).arrayBuffer()));
  if (magic !== '%PDF-') return c.json({ error: 'File must be a PDF' }, 400);

  const head = await c.env.ASSETS.put('resume.pdf', file.stream(), {
    httpMetadata: { contentType: 'application/pdf' },
    customMetadata: { filename: file.name.slice(0, 200) },
  });

  // Clear any edge copy left over from when this was cached for 7 days
  await caches.default.delete(new Request(new URL(c.req.url), { method: 'GET' }));

  return c.json({
    ok: true,
    exists: true,
    uploaded: head.uploaded.toISOString(),
    size: head.size,
    filename: head.customMetadata?.filename ?? null,
  });
});

export default app;
