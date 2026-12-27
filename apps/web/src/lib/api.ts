
const API_URL = import.meta.env.VITE_API_URL ?? '';

export const RESUME_URL = `${API_URL}/api/resume`;

// Login intentionally returns 401 for a wrong password — that's a normal,
// inline-handled outcome (see Login.tsx), not an expired session, so it
// must not trigger the global redirect below.
const LOGIN_PATH = '/api/auth/login';
const SESSION_PATH = '/api/auth/session';

// A 401 inside the admin (session expired or logged out elsewhere) goes back
// to the login page; public pages never make authenticated requests
function handleUnauthorized(path: string) {
  if (path === LOGIN_PATH || path === SESSION_PATH) return;
  const here = window.location.pathname;
  if (here.startsWith('/admin') && here !== '/admin/login') window.location.href = '/admin/login';
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  // credentials: the admin session is an HttpOnly cookie on the API's origin
  const res = await fetch(`${API_URL}${path}`, { ...options, headers, credentials: 'include' });

  if (!res.ok) {
    if (res.status === 401) handleUnauthorized(path);
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as { error: string }).error ?? 'Request failed');
  }

  return res.json() as Promise<T>;
}

async function upload<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'PUT',
    body: formData,
    credentials: 'include',
  });
  if (!res.ok) {
    if (res.status === 401) handleUnauthorized(path);
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as { error: string }).error ?? 'Request failed');
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  upload,
};
