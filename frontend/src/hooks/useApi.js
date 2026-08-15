import { useCallback } from "react";
import { useAuth } from "./AuthContext.jsx";
import { apiFetch, ApiError } from "../api.js";

export function useApi() {
  const { authHeader, logout } = useAuth();
  return useCallback(
    async (path, opts) => {
      try {
        return await apiFetch(path, authHeader, opts);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) logout();
        throw e;
      }
    },
    [authHeader, logout]
  );
}
