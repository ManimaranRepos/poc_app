// Override with ?api=https://your-backend.onrender.com/api for one-off testing,
// same convention the previous single-file app used.
export const API_BASE = new URLSearchParams(window.location.search).get("api")
  || (window.location.hostname === "localhost"
      ? "http://localhost:8000/api"
      : "https://poc-app-backend.onrender.com/api");

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch(path, authHeader, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    ...opts,
  });
  if (!res.ok) {
    let detail = `${path} failed: ${res.status}`;
    try {
      const body = await res.json();
      if (body && body.detail) detail = body.detail;
    } catch (_) {
      // response body wasn't JSON - keep the generic message
    }
    throw new ApiError(detail, res.status);
  }
  return res.json();
}
