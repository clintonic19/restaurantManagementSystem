import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { api, setToken } from "@/lib/api";

const USER_KEY = "rms_user";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);

  const login = useCallback(async (username, password) => {
    setLoading(true);
    try {
      const res = await api("/api/auth/login", {
        method: "POST",
        auth: false,
        body: { username, password },
      });
      const { token, user: loggedInUser } = res.data;
      setToken(token);
      localStorage.setItem(USER_KEY, JSON.stringify(loggedInUser));
      setUser(loggedInUser);
      return loggedInUser;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST", auth: true });
    } catch {
      // ignore network errors on logout
    }
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const isAdmin = user?.role === "admin";
  const isStaff = user?.role === "staff";

  const value = useMemo(
    () => ({ user, loading, login, logout, isAdmin, isStaff }),
    [user, loading, login, logout, isAdmin, isStaff]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
