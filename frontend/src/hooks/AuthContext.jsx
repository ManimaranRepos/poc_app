import { createContext, useContext, useState, useCallback } from "react";
import { API_BASE } from "../api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authHeader, setAuthHeader] = useState(() => sessionStorage.getItem("authHeader"));
  const [loginError, setLoginError] = useState("");

  const login = useCallback(async (username, password) => {
    setLoginError("");
    const header = "Basic " + btoa(`${username}:${password}`);
    try {
      const res = await fetch(`${API_BASE}/worklist`, { headers: { Authorization: header } });
      if (res.status === 401) {
        setLoginError("Invalid username or password.");
        return false;
      }
      if (!res.ok) {
        setLoginError(`Sign-in failed (${res.status}). Try again.`);
        return false;
      }
      sessionStorage.setItem("authHeader", header);
      setAuthHeader(header);
      return true;
    } catch (e) {
      setLoginError("Could not reach the server. Try again.");
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem("authHeader");
    setAuthHeader(null);
  }, []);

  const value = { authHeader, isAuthenticated: Boolean(authHeader), loginError, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
