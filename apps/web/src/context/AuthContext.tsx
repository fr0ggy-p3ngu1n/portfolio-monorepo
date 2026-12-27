import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { clearLegacyToken } from '../lib/token';
import { api } from '../lib/api';

// The session itself is an HttpOnly cookie the page can't see, so whether
// we're logged in comes from asking the API (GET /api/auth/session).
// Only admin pages ask (ensureChecked), so public visitors never call it;
// `checking` is true until the first answer.
interface AuthContextType {
  isAuthenticated: boolean;
  checking: boolean;
  ensureChecked: () => void;
  login: (password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  const started = useRef(false);

  const ensureChecked = useCallback(() => {
    if (started.current) return;
    started.current = true;
    clearLegacyToken();
    api
      .get<{ ok: boolean }>('/api/auth/session')
      .then(() => setIsAuthenticated(true))
      .catch(() => setIsAuthenticated(false))
      .finally(() => setChecking(false));
  }, []);

  const login = useCallback(async (password: string) => {
    await api.post<{ ok: boolean }>('/api/auth/login', { password });
    started.current = true;
    setIsAuthenticated(true);
    setChecking(false);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/api/auth/logout', {}).catch(() => {});
    setIsAuthenticated(false);
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, checking, ensureChecked, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
