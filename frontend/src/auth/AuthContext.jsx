import { createContext, useContext, useMemo, useState, useEffect } from "react";
import { setAuthToken } from "../api/client";

const AuthContext = createContext(null);

const TOKEN_KEY = "nav_demo_token";
const ROLE_KEY = "nav_demo_role";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_KEY));

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const login = (accessToken, userRole) => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(ROLE_KEY, userRole);
    setToken(accessToken);
    setRole(userRole);
    setAuthToken(accessToken);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    setToken(null);
    setRole(null);
    setAuthToken(null);
  };

  const value = useMemo(
    () => ({
      token,
      role,
      isAdmin: role === "admin",
      login,
      logout,
      isAuthenticated: Boolean(token),
    }),
    [token, role]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
