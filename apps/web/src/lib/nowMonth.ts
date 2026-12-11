// "Dec 2026" for the Now card's "Updated" label. UTC so the build-time render
// and the browser agree.
export function nowMonth(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
