import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import * as authApi from "../api/auth.js";
import { onUnauthorized } from "../api/client.js";
import { clearToken, getToken, setToken } from "../api/session.js";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "loading" while an existing token is re-validated after a reload.
  const [status, setStatus] = useState(() => (getToken() ? "loading" : "ready"));

  const resetSession = useCallback(() => {
    clearToken();
    setUser(null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    onUnauthorized(resetSession);
    return () => onUnauthorized(null);
  }, [resetSession]);

  // Restore the session from a stored token. The server, not storage,
  // decides who the user is and which role they have.
  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    authApi
      .getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (!cancelled) resetSession();
      });
    return () => {
      cancelled = true;
    };
  }, [resetSession]);

  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The local session is cleared even if the token was already revoked.
    } finally {
      resetSession();
    }
  }, [resetSession]);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const data = await authApi.changePassword(currentPassword, newPassword);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: Boolean(user?.is_staff),
      isLoading: status === "loading",
      login,
      logout,
      changePassword,
    }),
    [user, status, login, logout, changePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
