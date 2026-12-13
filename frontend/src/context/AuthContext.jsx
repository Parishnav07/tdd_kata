import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setAuthToken, onUnauthorized } from '../api/client';

const SESSION_KEY = 'encore.session';
const AuthContext = createContext(null);

const readSession = () => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) ?? null;
  } catch {
    return null;
  }
};

/**
 * Holds the logged-in session ({ token, user }), persists it to
 * localStorage and keeps the API client's bearer token in sync.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const stored = readSession();
    setAuthToken(stored?.token ?? null);
    return stored;
  });

  const signIn = useCallback((newSession) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setAuthToken(newSession.token);
    setSession(newSession);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setAuthToken(null);
    setSession(null);
  }, []);

  // An expired/invalid token anywhere in the app logs the user out.
  useEffect(() => {
    onUnauthorized(signOut);
    return () => onUnauthorized(null);
  }, [signOut]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user?.role === 'admin',
      signIn,
      signOut,
    }),
    [session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
