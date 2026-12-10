import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { registerClientCallbacks, setAccessToken } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [coldStartSlow, setColdStartSlow] = useState(false);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    try {
      localStorage.removeItem('bm_has_session');
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    registerClientCallbacks({
      coldStartHandler: (isSlow) => setColdStartSlow(isSlow),
      authFailureHandler: clearSession,
    });

    let active = true;
    let hasSessionHint = false;
    try {
      hasSessionHint = localStorage.getItem('bm_has_session') === '1';
    } catch {
      hasSessionHint = false;
    }

    if (!hasSessionHint) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    (async () => {
      try {
        const res = await authApi.refresh();
        if (active && res.data?.accessToken) {
          setAccessToken(res.data.accessToken);
          setUser(res.data.user);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    try {
      localStorage.setItem('bm_has_session', '1');
    } catch {
      // ignore
    }
    return res.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    try {
      localStorage.setItem('bm_has_session', '1');
    } catch {
      // ignore
    }
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const res = await authApi.getMe();
    setUser(res.data.user);
    return res.data.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        coldStartSlow,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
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
