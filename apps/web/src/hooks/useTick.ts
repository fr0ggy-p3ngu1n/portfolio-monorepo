import { useEffect, useState } from 'react';

// Re-renders every `ms` while the tab is visible (and right away when it comes
// back), so "5 min ago" style labels keep counting without new data. One
// shared timer per interval, however many components use it.
const clocks = new Map<number, { listeners: Set<() => void>; timer: ReturnType<typeof setInterval> | null }>();

function clock(ms: number) {
  let c = clocks.get(ms);
  if (!c) clocks.set(ms, (c = { listeners: new Set(), timer: null }));
  return c;
}

const onVisible = () => {
  if (document.visibilityState === 'visible') clocks.forEach((c) => c.listeners.forEach((l) => l()));
};

export function useTick(ms = 30_000) {
  const [, setN] = useState(0);
  useEffect(() => {
    const c = clock(ms);
    const bump = () => setN((n) => n + 1);
    c.listeners.add(bump);
    c.timer ??= setInterval(() => {
      if (document.visibilityState === 'visible') c.listeners.forEach((l) => l());
    }, ms);
    if (c.listeners.size === 1) document.addEventListener('visibilitychange', onVisible);
    return () => {
      c.listeners.delete(bump);
      if (!c.listeners.size && c.timer) {
        clearInterval(c.timer);
        c.timer = null;
      }
      if (![...clocks.values()].some((x) => x.listeners.size)) document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms]);
}
