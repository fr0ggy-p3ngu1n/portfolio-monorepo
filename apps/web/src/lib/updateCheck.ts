// Picks up a new deploy without the visitor reloading. Live data (music,
// gaming, typing, activity, Now, projects) already refreshes on its own; this
// covers the site's code and pages. Every 5 min while the tab is visible (and
// when it comes back into view) /version.json is checked; once it names a
// newer build, the next click on a link inside the site is left to the
// browser as a normal page load instead of an in-app navigation, so the new
// version arrives at a moment the visitor chose to change pages anyway.
// Nothing reloads under them, so an album playing or a game in progress is
// never cut off.
const CHECK_MS = 5 * 60_000;
let pending = false;
let lastCheck = 0;

async function check() {
  if (pending || Date.now() - lastCheck < 30_000) return;
  lastCheck = Date.now();
  try {
    const r = await fetch('/version.json', { cache: 'no-store' });
    if (!r.ok) return;
    const { build } = (await r.json()) as { build?: string };
    if (build && build !== __BUILD_TIME__) pending = true;
  } catch {
    // offline or mid-deploy; try again next time
  }
}

function onClick(e: MouseEvent) {
  if (!pending || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  if (url.pathname === location.pathname && url.search === location.search) return; // same page (#section links)
  // Stop the router seeing the click; the browser follows the link itself
  e.stopPropagation();
}

export function startUpdateCheck() {
  setInterval(() => {
    if (document.visibilityState === 'visible') void check();
  }, CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check();
  });
  window.addEventListener('click', onClick, true);
}
