import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setApiAccessToken, setUnauthorizedHandler } from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setApiAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const res = await api.post('/auth/refresh', { portal: 'patient' });
        const { accessToken, user: loggedUser } = res.data.data;
        if (active && loggedUser?.role === 'patient') {
          setApiAccessToken(accessToken);
          setUser(loggedUser);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const setAuthenticatedSession = useCallback(({ accessToken, user: loggedUser }) => {
    if (loggedUser?.role !== 'patient') {
      throw new Error('Only patient accounts are permitted on this portal.');
    }
    setApiAccessToken(accessToken);
    setUser(loggedUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        setAuthenticatedSession,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
