// Edge-cached JSON sections, shared by every visitor, served
// stale-while-revalidate: a copy younger than `ttl` is returned as is; an
// older one (up to `maxStale`) is returned right away while a fresh copy is
// built in the background, so a visitor never waits on Last.fm or Steam just
// because a section expired. Only a missing (or very old) copy blocks.
//
// Age is checked in code (x-stored-at), because Cloudflare keeps Cache API
// entries longer than max-age (see routes/activity.ts).

const LOCK_MS = 30_000;

export function sectionCache(ctx: ExecutionContext, origin: string, prefix: string) {
  const cache = caches.default;
  const keyFor = (name: string) => new Request(`${origin}/api/${prefix}/_cache/${name}`, { method: 'GET' });
  const ageOf = (res: Response | undefined) => Date.now() - Number(res?.headers.get('x-stored-at')); // NaN if missing
  let servedStale = false;

  const store = (name: string, value: unknown, maxStale: number) =>
    cache.put(keyFor(name), new Response(JSON.stringify(value), {
      headers: { 'content-type': 'application/json', 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${maxStale}` },
    }));

  // One background rebuild per section at a time (per data center; good enough)
  async function revalidate<T>(name: string, maxStale: number, build: () => Promise<T>) {
    const lock = keyFor(`${name}.refreshing`);
    if (ageOf(await cache.match(lock)) < LOCK_MS) return;
    await cache.put(lock, new Response('1', { headers: { 'x-stored-at': String(Date.now()), 'cache-control': `public, max-age=${LOCK_MS / 1000}` } }));
    try {
      await store(name, await build(), maxStale);
    } catch (err) {
      // Keep serving the stale copy; the next request past the lock retries
      console.error(`${prefix} refresh ${name}:`, err instanceof Error ? err.message : err);
    } finally {
      await cache.delete(lock);
    }
  }

  return {
    async section<T>(name: string, ttl: number, maxStale: number, build: () => Promise<T>): Promise<T> {
      const hit = await cache.match(keyFor(name));
      const age = ageOf(hit);
      if (hit && age < ttl * 1000) return hit.json() as Promise<T>;
      if (hit && age < maxStale * 1000) {
        servedStale = true;
        ctx.waitUntil(revalidate(name, maxStale, build));
        return hit.json() as Promise<T>;
      }
      const value = await build();
      ctx.waitUntil(store(name, value, maxStale));
      return value;
    },
    /** A cached section's value if it's younger than ttl, without rebuilding it */
    async peek<T>(name: string, ttl: number): Promise<T | null> {
      const hit = await cache.match(keyFor(name));
      return hit && ageOf(hit) < ttl * 1000 ? (hit.json() as Promise<T>) : null;
    },
    /** True if any section in this response came from a stale copy */
    get stale() {
      return servedStale;
    },
  };
}
