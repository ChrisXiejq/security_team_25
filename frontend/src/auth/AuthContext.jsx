import { createContext, useContext, useMemo, useState, useEffect } from "react";
import { setAuthToken } from "../api/client";

const AuthContext = createContext(null);

const TOKEN_KEY = "nav_demo_token";
const ROLE_KEY = "nav_demo_role";

function decodeTokenSubject(token) {
  if (!token) return "user";
  try {
    const payload = token.split(".")[1];
    if (!payload) return "user";
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const parsed = JSON.parse(atob(padded));
    return parsed?.sub || "user";
  } catch {
    return "user";
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_KEY));
  const [username, setUsername] = useState(() => decodeTokenSubject(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const login = (accessToken, userRole) => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(ROLE_KEY, userRole);
    setToken(accessToken);
    setRole(userRole);
    setUsername(decodeTokenSubject(accessToken));
    setAuthToken(accessToken);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    setToken(null);
    setRole(null);
    setUsername("user");
    setAuthToken(null);
  };

  const value = useMemo(
    () => ({
      token,
      role,
      username,
      isAdmin: role === "admin",
      login,
      logout,
      isAuthenticated: Boolean(token),
    }),
    [token, role, username]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
