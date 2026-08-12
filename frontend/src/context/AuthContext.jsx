import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  loginRequest,
  registerRequest,
  logoutRequest,
  refreshRequest,
  getMeRequest,
} from '../api/auth.api';
import { setAccessToken, setOnRefreshFailure } from '../api/axiosClient';

const AuthContext = createContext(null);

/**
 * AuthProvider is the single source of truth for "who is logged in".
 * It:
 *  1. On first mount, silently tries to refresh (using the httpOnly
 *     cookie) so a page reload doesn't log the user out.
 *  2. Exposes login/register/logout functions that update both the
 *     axios in-memory access token AND this component's state.
 *  3. Registers a callback so axiosClient can force a logout if a
 *     refresh ever fails (e.g. refresh token expired/revoked).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true); // true until initial refresh check finishes

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnRefreshFailure(clearSession);
  }, [clearSession]);

  useEffect(() => {
    async function bootstrap() {
      try {
        const { data } = await refreshRequest();
        setAccessToken(data.accessToken);
        const me = await getMeRequest();
        setUser(me.data.user);
      } catch {
        clearSession();
      } finally {
        setIsLoading(false);
      }
    }
    bootstrap();
  }, [clearSession]);

  const register = async ({ fullName, email, password }) => {
    const { data } = await registerRequest({ fullName, email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const login = async ({ email, password }) => {
    const { data } = await loginRequest({ email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await logoutRequest();
    } finally {
      clearSession();
    }
  };

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
