// The admin session used to be a JWT in localStorage; it's an HttpOnly
// cookie now (see the API's middleware/adminAuth.ts), which scripts can't
// read. This removes the old copy left in browsers that logged in before.
const OLD_TOKEN_KEY = 'portfolio_admin_token';

export function clearLegacyToken(): void {
  try {
    localStorage.removeItem(OLD_TOKEN_KEY);
  } catch {
    // storage blocked; nothing to clear
  }
}
