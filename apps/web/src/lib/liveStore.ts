import { useEffect, useState } from 'react';

// Live data from the API, kept current without a page reload. One shared copy
// per key per page, used by every component that asks for it:
//   - starts from the copy baked into the page at build time (if any), so the
//     first paint has real numbers, then fetches a fresh one straight away;
//   - refetches every minute (or at the store's own pace) while the tab is
//     visible, and as soon as the tab comes back into view or the connection
//     returns;
//   - if the API answers with an expired copy (`stale: true`, it's building a
//     new one in the background), asks again a few seconds later;
//   - keeps showing the last good answer if a refresh fails.
const STALE_RETRY_MS = 4_000;
const STALE_RETRIES = 3;

type Options<K, T> = {
  refreshMs?: number; // how often to refetch while visible (default 60 s)
  revisitMs?: number; // refetch on tab focus if the copy is older than this (default 20 s)
  fetcher?: (key: K) => Promise<T | null>; // instead of fetching urlFor(key) as JSON
};

type Listener<T> = (v: T | null) => void;
type Entry<T> = {
  value: T | null | undefined;
  fetchedAt: number; // 0 = only the build-time copy so far
  inFlight: Promise<void> | null;
  staleRetries: number;
  listeners: Set<Listener<T>>;
};

export function createLiveStore<K extends string, T extends object>(
  urlFor: (key: K) => string,
  seedFor: (key: K) => T | null,
  { refreshMs = 60_000, revisitMs = 20_000, fetcher }: Options<K, T> = {},
) {
  const load = fetcher ?? ((k: K) => fetch(urlFor(k), { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<T>) : null)));
  const entries = new Map<K, Entry<T>>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let watching = false;

  const entry = (k: K) => {
    let e = entries.get(k);
    if (!e) entries.set(k, (e = { value: seedFor(k) ?? undefined, fetchedAt: 0, inFlight: null, staleRetries: 0, listeners: new Set() }));
    return e;
  };

  function refresh(k: K) {
    const e = entry(k);
    e.inFlight ??= load(k)
      .catch(() => null)
      .then((v) => {
        if (v) {
          e.value = v;
          e.fetchedAt = Date.now();
        } else if (e.value === undefined) {
          e.value = null;
        }
        e.listeners.forEach((l) => l(e.value ?? null));
        if (v && (v as { stale?: boolean }).stale && e.staleRetries < STALE_RETRIES) {
          e.staleRetries++;
          setTimeout(() => e.listeners.size && refresh(k), STALE_RETRY_MS);
        } else if (v) {
          e.staleRetries = 0;
        }
      })
      .finally(() => {
        e.inFlight = null;
      });
    return e.inFlight;
  }

  const active = () => [...entries].filter(([, e]) => e.listeners.size);
  const refreshActive = (olderThan = 0) => {
    for (const [k, e] of active()) if (Date.now() - e.fetchedAt >= olderThan) refresh(k);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') refreshActive(revisitMs);
  };
  const onOnline = () => refreshActive();

  function start() {
    timer ??= setInterval(() => {
      if (document.visibilityState === 'visible') refreshActive();
    }, refreshMs);
    if (!watching) {
      document.addEventListener('visibilitychange', onVisible);
      window.addEventListener('online', onOnline);
      watching = true;
    }
  }

  function stopIfIdle() {
    if (active().length) return;
    if (timer) clearInterval(timer);
    timer = null;
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
    watching = false;
  }

  /** undefined while loading, null if unavailable or not configured */
  return function useLive(k: K): T | null | undefined {
    const [value, setValue] = useState<T | null | undefined>(() => entry(k).value);
    useEffect(() => {
      const e = entry(k);
      setValue(e.value);
      e.listeners.add(setValue);
      if (!e.fetchedAt) refresh(k);
      start();
      return () => {
        e.listeners.delete(setValue);
        stopIfIdle();
      };
    }, [k]);
    return value;
  };
}
