import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, checking, ensureChecked } = useAuth();
  useEffect(ensureChecked, [ensureChecked]);

  // Still asking the API whether the session cookie is valid
  if (checking) {
    return <div className="min-h-screen bg-bg-base" aria-busy="true" />;
  }
  // An expired session gets a 401 from the API, which also lands here
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
