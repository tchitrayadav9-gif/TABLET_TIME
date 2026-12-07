import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setApiAccessToken, setUnauthorizedHandler } from '../api/axios';
import { connectSocket, disconnectSocket } from '../utils/socketClient';

const AuthContext = createContext(null);

const ALLOWED_ROLES = ['caregiver', 'admin'];

export function getHomeRouteForRole(role) {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'caregiver') return '/caregiver/dashboard';
  return '/login';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setApiAccessToken(null);
    disconnectSocket();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const res = await api.post('/auth/refresh', { portal: 'caregiver-admin' });
        const { accessToken, user: loggedUser } = res.data.data;
        if (active && ALLOWED_ROLES.includes(loggedUser?.role)) {
          setApiAccessToken(accessToken);
          connectSocket(accessToken);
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
    if (!ALLOWED_ROLES.includes(loggedUser?.role)) {
      throw new Error('Only caregiver and admin accounts are permitted on this portal.');
    }
    setApiAccessToken(accessToken);
    connectSocket(accessToken);
    setUser(loggedUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        setAuthenticatedSession,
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
