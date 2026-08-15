# React Frontend Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `frontend/index.html` (a 1200-line single-file vanilla JS/HTML/CSS app) as a Vite + React application with full feature parity, the approved single-screen top-tab "Care Console" layout, and the sharpened clinical visual design system — with zero backend changes.

**Architecture:** A Vite-bundled React SPA in `frontend/`, talking to the existing FastAPI backend over the same `/api/*` HTTP Basic-authenticated JSON endpoints the current app already uses. Two React Contexts (`AuthContext`, `NurseContext`) hold cross-cutting session state; a single `App.jsx` owns which of 5 top-level screens is active and which member is selected; each screen is a self-contained component that fetches its own data via a shared `useApi()` hook.

**Tech Stack:** Vite, React 18, plain JavaScript (no TypeScript), plain CSS with custom properties (no Tailwind/CSS-in-JS/component library). No router library (5 screens are plain state, not URL routes — matches the current app's lack of deep-linking). No state management library. No test framework (matches project convention — no automated tests exist for the backend or current frontend either).

**Spec:** `docs/superpowers/specs/2026-08-15-react-frontend-migration-design.md`

## Global Constraints

- Backend (`backend/`) is not modified in any task in this plan.
- No TypeScript, no CSS-in-JS, no state-management library, no router library, no test framework — all confirmed non-goals in the spec.
- Every fetch call must include the `Authorization: Basic ...` header via the shared `useApi()` hook — never call `fetch()` directly from a component.
- Color tokens: base `--paper:#EDF1F1` `--ink:#14201C`; severity `--severity-high:#C1442B` `--severity-medium:#B8790F` `--severity-low:#2F7A52`; provenance `--provenance-ai:#5B4B8A` `--provenance-system:#0F6F63` `--provenance-approved:var(--ink)`. Exact values from spec §5 — do not substitute similar-looking colors.
- Names render in upright Georgia serif (never italic). Scores/timestamps/IDs/counts render in monospace. Everything else in the system sans stack. From spec §5.
- `frontend/index.html` (the current single-file app) is replaced in place by the Vite scaffold — not kept side-by-side (confirmed with user).

---

## File Structure

```
frontend/
  package.json
  vite.config.js
  index.html                          - Vite entry HTML (NOT the old app - this is scaffolding)
  .gitignore                          - node_modules, dist
  src/
    main.jsx                          - mounts <AuthProvider><NurseProvider><App/></NurseProvider></AuthProvider>
    App.jsx                           - screen router, owns activeScreen + selectedMemberId state
    api.js                            - API_BASE resolution, apiFetch(), ApiError
    hooks/
      AuthContext.jsx                 - AuthProvider, useAuth()
      NurseContext.jsx                - NurseProvider, useNurse()
      useApi.js                       - useApi() -> authenticated request(path, opts)
    components/
      LoginGate.jsx
      Header.jsx
      EscalationBanner.jsx
      ScreenTabs.jsx
      shared/
        RiskBadge.jsx
        ProvenanceTag.jsx
        ActionRow.jsx
        Loading.jsx
    screens/
      WorklistScreen.jsx
      MemberWorkspaceScreen.jsx        - owns activeTab, member, currentCallId, currentDocId, revealedConditions
      workspace-tabs/
        ProfileTab.jsx
        SummaryTab.jsx
        CallPrepTab.jsx
        DocumentationTab.jsx
        NextBestActionsTab.jsx
        CareGapsTab.jsx
      DashboardScreen.jsx
      NurseProfileScreen.jsx
      FhirSyncScreen.jsx
    styles/
      tokens.css                      - CSS custom properties (light + dark)
      index.css                       - global element/utility styles built on tokens.css
```

`render.yaml` (repo root) is modified in the final task only.

---

## Task 1: Scaffold the Vite + React project

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/vite.config.js`
- Create: `frontend/index.html`
- Create: `frontend/.gitignore`
- Create: `frontend/src/main.jsx`
- Create: `frontend/src/App.jsx`

**Interfaces:**
- Produces: a working `npm run dev` dev server and `npm run build` producing `frontend/dist/`.

- [ ] **Step 1: Remove the old single-file app**

The old `frontend/index.html` is being replaced in place (confirmed with user, spec §9). Delete it so the new Vite `index.html` can take its place:

```bash
git rm frontend/index.html
```

- [ ] **Step 2: Create `frontend/package.json`**

```json
{
  "name": "care-console-frontend",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "vite": "^5.4.0"
  }
}
```

- [ ] **Step 3: Create `frontend/vite.config.js`**

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
```

- [ ] **Step 4: Create `frontend/.gitignore`**

```
node_modules
dist
```

- [ ] **Step 5: Create `frontend/index.html`** (Vite's entry HTML — this replaces the old single-file app's role as the served file)

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>Care Console</title>
</head>
<body>
<div id="root"></div>
<script type="module" src="/src/main.jsx"></script>
</body>
</html>
```

- [ ] **Step 6: Create a placeholder `frontend/src/App.jsx`**

```jsx
export default function App() {
  return <div style={{ padding: 24, fontFamily: "sans-serif" }}>Care Console — scaffold OK</div>;
}
```

- [ ] **Step 7: Create `frontend/src/main.jsx`**

```jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 8: Install dependencies and verify the dev server**

```bash
cd frontend && npm install
```

Run: `npm run dev`
Expected: dev server starts on `http://localhost:5173`; opening it in a browser shows "Care Console — scaffold OK". Stop the server (Ctrl+C) once confirmed.

- [ ] **Step 9: Verify the production build**

Run: `npm run build`
Expected: exits 0, creates `frontend/dist/index.html` and a `frontend/dist/assets/` directory.

- [ ] **Step 10: Commit**

```bash
git add frontend/package.json frontend/vite.config.js frontend/index.html frontend/.gitignore frontend/src/main.jsx frontend/src/App.jsx
git commit -m "Scaffold Vite + React project, replacing the single-file frontend"
```

---

## Task 2: Design tokens and global styles

**Files:**
- Create: `frontend/src/styles/tokens.css`
- Create: `frontend/src/styles/index.css`
- Modify: `frontend/src/main.jsx` (import the stylesheets)

**Interfaces:**
- Produces: CSS custom properties every later component relies on (`--paper`, `--paper-raised`, `--ink`, `--ink-soft`, `--ink-faint`, `--hairline`, `--hairline-strong`, `--severity-high/-medium/-low` + `-bg`/`-ink` variants, `--provenance-ai/-system/-approved` + `-bg`/`-ink` variants, `--font-display`, `--font-mono`, `--radius-sm/-md/-lg`); global element styles (`body`, `button`, `input`, `textarea`, `select`, `h1`-`h3`); utility classes `.card`, `.card--ai`, `.card--system`, `.card--approved`, `.risk-rail`, `.badge`, `.provenance-tag`, `.entity-name`, `.mono`, `.muted`, `.action-row`, `.loading`, `.spinner`, `.error-text`.

- [ ] **Step 1: Write `frontend/src/styles/tokens.css`**

```css
:root {
  --paper: #edf1f1;
  --paper-raised: #ffffff;
  --paper-alt: #e3e9e8;
  --ink: #14201c;
  --ink-soft: #47554e;
  --ink-faint: #86938c;
  --hairline: #d6dedc;
  --hairline-strong: #bdc8c4;

  --severity-high: #c1442b;
  --severity-high-bg: #fbeae6;
  --severity-high-ink: #6b2415;
  --severity-medium: #b8790f;
  --severity-medium-bg: #fbf1df;
  --severity-medium-ink: #63400a;
  --severity-low: #2f7a52;
  --severity-low-bg: #e5f1ea;
  --severity-low-ink: #17442c;

  --provenance-ai: #5b4b8a;
  --provenance-ai-bg: #ece9f5;
  --provenance-ai-ink: #34294f;
  --provenance-system: #0f6f63;
  --provenance-system-bg: #e1f0ec;
  --provenance-system-ink: #073f38;
  --provenance-approved: var(--ink);
  --provenance-approved-bg: var(--paper);
  --provenance-approved-ink: var(--ink-soft);

  --ink-hover: #2a3a34;
  --font-display: Georgia, "Times New Roman", serif;
  --font-mono: ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  --font-ui: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;

  --radius-lg: 10px;
  --radius-md: 8px;
  --radius-sm: 7px;
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  :root {
    --paper: #161c19;
    --paper-raised: #1e2521;
    --paper-alt: #252d29;
    --ink: #e7ece9;
    --ink-soft: #a9b5ae;
    --ink-faint: #6d7a73;
    --hairline: #323b37;
    --hairline-strong: #46514b;

    --severity-high: #e08268;
    --severity-high-bg: #3a1f16;
    --severity-high-ink: #f0bda9;
    --severity-medium: #e0ac4f;
    --severity-medium-bg: #3a2c10;
    --severity-medium-ink: #f0d29e;
    --severity-low: #6fbd8d;
    --severity-low-bg: #16301f;
    --severity-low-ink: #b9dcc4;

    --provenance-ai: #a596d6;
    --provenance-ai-bg: #2a2440;
    --provenance-ai-ink: #d3c9ef;
    --provenance-system: #4fb3a3;
    --provenance-system-bg: #10302a;
    --provenance-system-ink: #a7ddd0;

    --ink-hover: #c9d1cd;
    color-scheme: dark;
  }
}
```

- [ ] **Step 2: Write `frontend/src/styles/index.css`**

```css
@import "./tokens.css";

* { box-sizing: border-box; }

body {
  font-family: var(--font-ui);
  color: var(--ink);
  background: var(--paper);
  margin: 0;
  min-height: 100vh;
  -webkit-font-smoothing: antialiased;
}

a { color: var(--provenance-system); }

.entity-name {
  font-family: var(--font-display);
  font-style: normal;
  font-weight: 500;
}
.mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.muted { color: var(--ink-soft); font-size: 13px; line-height: 1.5; }
.error-text { color: var(--severity-high); font-size: 12.5px; min-height: 16px; margin: 8px 0 0; }

h1, h2, h3 { margin: 0; font-family: var(--font-ui); }
h2 {
  font-size: 13px; font-weight: 600; color: var(--ink-soft);
  text-transform: uppercase; letter-spacing: 0.03em;
}
h3.section-label {
  font-size: 11px; color: var(--ink-faint); text-transform: uppercase;
  letter-spacing: 0.07em; font-weight: 700; margin: 14px 0 6px;
}

button {
  background: var(--ink); color: var(--paper-raised); border: 1px solid var(--ink);
  padding: 9px 15px; border-radius: var(--radius-sm); cursor: pointer;
  font-size: 12.5px; font-weight: 500; font-family: var(--font-ui);
  transition: background 0.12s ease, transform 0.05s ease;
}
button:hover { background: var(--ink-hover); border-color: var(--ink-hover); }
button:active { transform: translateY(1px); }
button.secondary { background: var(--paper-raised); color: var(--ink); border: 1px solid var(--hairline-strong); }
button.secondary:hover { background: var(--paper-raised); border-color: var(--ink-faint); }
button.reject { background: transparent; color: var(--severity-high); border: 1px solid var(--severity-high-bg); }
button.reject:hover { background: var(--severity-high-bg); }

textarea, input, select {
  width: 100%; padding: 9px 11px; border: 1px solid var(--hairline);
  border-radius: var(--radius-sm); font-family: var(--font-ui); font-size: 13px;
  margin-bottom: 10px; background: var(--paper-raised); color: var(--ink);
}
textarea:focus, input:focus, select:focus {
  outline: none; border-color: var(--provenance-system);
  box-shadow: 0 0 0 3px var(--provenance-system-bg);
}
textarea { min-height: 74px; resize: vertical; }

.card {
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-left: 3px solid var(--hairline-strong);
  border-radius: 0 var(--radius-lg) var(--radius-lg) 0;
  padding: 18px;
  margin-bottom: 16px;
}
.card--ai { border-left: 3px dashed var(--provenance-ai); }
.card--system { border-left: 3px solid var(--provenance-system); }
.card--approved { border-left: 3px solid var(--provenance-approved); }

.provenance-tag {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 10px; font-weight: 700; letter-spacing: 0.03em; text-transform: uppercase;
  padding: 2px 9px; border-radius: 20px; flex-shrink: 0;
}
.provenance-tag--ai { background: var(--provenance-ai-bg); color: var(--provenance-ai-ink); }
.provenance-tag--system { background: var(--provenance-system-bg); color: var(--provenance-system-ink); }
.provenance-tag--approved { background: var(--provenance-approved-bg); color: var(--provenance-approved-ink); border: 1px solid var(--hairline-strong); }
.provenance-tag--ai::before { content: "◇"; }
.provenance-tag--system::before { content: "✓"; }
.provenance-tag--approved::before { content: "✓"; }

.risk-rail { align-self: stretch; border-radius: 3px; min-height: 34px; width: 4px; flex-shrink: 0; }
.risk-rail.high { background: var(--severity-high); }
.risk-rail.medium { background: var(--severity-medium); }
.risk-rail.low { background: var(--severity-low); }

.badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 700;
  letter-spacing: 0.03em; white-space: nowrap; font-family: var(--font-mono);
}
.badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.badge.high { background: var(--severity-high-bg); color: var(--severity-high); }
.badge.medium { background: var(--severity-medium-bg); color: var(--severity-medium); }
.badge.low { background: var(--severity-low-bg); color: var(--severity-low); }

.action-row {
  display: flex; justify-content: space-between; align-items: center;
  gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--hairline);
}
.action-row:last-child { border-bottom: none; }

.loading { display: flex; align-items: center; gap: 8px; color: var(--ink-soft); font-size: 13px; padding: 4px 0; }
.spinner {
  width: 13px; height: 13px; border-radius: 50%;
  border: 2px solid var(--hairline); border-top-color: var(--provenance-system);
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

::placeholder { color: var(--ink-faint); }
```

- [ ] **Step 3: Import the stylesheet in `frontend/src/main.jsx`**

Add this import as the first line:

```jsx
import "./styles/index.css";
```

- [ ] **Step 4: Verify visually**

Run: `npm run dev`
Expected: the "Care Console — scaffold OK" text now renders in the sans font on a pale grey-green (`#edf1f1`) background — confirms `index.css` is loading. Stop the server.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/styles/ frontend/src/main.jsx
git commit -m "Add design tokens and global styles for the Care Console visual system"
```

---

## Task 3: API client and auth context

**Files:**
- Create: `frontend/src/api.js`
- Create: `frontend/src/hooks/AuthContext.jsx`
- Create: `frontend/src/hooks/useApi.js`
- Create: `frontend/src/components/LoginGate.jsx`
- Modify: `frontend/src/main.jsx` (wrap `<App/>` in `<AuthProvider>`)
- Modify: `frontend/src/App.jsx` (render `LoginGate` when unauthenticated)

**Interfaces:**
- Produces: `API_BASE` (string), `apiFetch(path, authHeader, opts)` (async, throws `ApiError` with `.status`), `useAuth()` returning `{ authHeader, isAuthenticated, loginError, login(username, password), logout() }`, `useApi()` returning `async request(path, opts)`.
- Consumes: nothing (this is the foundation layer).

- [ ] **Step 1: Write `frontend/src/api.js`**

```js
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
```

- [ ] **Step 2: Write `frontend/src/hooks/AuthContext.jsx`**

```jsx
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
```

- [ ] **Step 3: Write `frontend/src/hooks/useApi.js`**

```js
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
```

- [ ] **Step 4: Write `frontend/src/components/LoginGate.jsx`**

```jsx
import { useState } from "react";
import { useAuth } from "../hooks/AuthContext.jsx";

export default function LoginGate() {
  const { login, loginError } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    await login(username, password);
    setSubmitting(false);
  }

  return (
    <div className="card" style={{ maxWidth: 380, margin: "9vh auto", textAlign: "center" }}>
      <div
        style={{
          width: 48, height: 48, borderRadius: 14, margin: "0 auto 14px",
          background: "var(--provenance-system-bg)", color: "var(--provenance-system)",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
        }}
      >
        🔒
      </div>
      <h2 style={{ fontSize: 20, textTransform: "none", color: "var(--ink)", fontFamily: "var(--font-display)" }}>
        Sign in to continue
      </h2>
      <p className="muted" style={{ margin: "6px 0 18px" }}>
        This demo contains synthetic member data and requires the credentials shared with you.
      </p>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Username" autoComplete="username" style={{ textAlign: "left" }}
          value={username} onChange={(e) => setUsername(e.target.value)}
        />
        <input
          placeholder="Password" type="password" autoComplete="current-password" style={{ textAlign: "left" }}
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" disabled={submitting} style={{ width: "100%", padding: 10, marginTop: 4 }}>
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <p className="error-text">{loginError}</p>
    </div>
  );
}
```

- [ ] **Step 5: Wrap `App` in `AuthProvider` in `frontend/src/main.jsx`**

```jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./hooks/AuthContext.jsx";
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
```

- [ ] **Step 6: Render `LoginGate` conditionally in `frontend/src/App.jsx`**

```jsx
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <LoginGate />;

  return <div style={{ padding: 24 }}>Signed in — screens come next.</div>;
}
```

- [ ] **Step 7: Verify against the real deployed backend**

Run: `npm run dev`, open `http://localhost:5173`.
Expected: the login card renders (icon, "Sign in to continue", two inputs, Sign in button). Enter a wrong password and submit — expect "Invalid username or password." to appear. Enter the real demo credentials — expect the screen to switch to "Signed in — screens come next." and `sessionStorage.getItem("authHeader")` (check via browser devtools console) to hold a `Basic ...` value. Reload the page — expect it to stay signed in (session persisted). Stop the server.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/api.js frontend/src/hooks/AuthContext.jsx frontend/src/hooks/useApi.js frontend/src/components/LoginGate.jsx frontend/src/main.jsx frontend/src/App.jsx
git commit -m "Add API client, auth context, and login screen"
```

---

## Task 4: Nurse context and shared presentational components

**Files:**
- Create: `frontend/src/hooks/NurseContext.jsx`
- Create: `frontend/src/components/shared/RiskBadge.jsx`
- Create: `frontend/src/components/shared/ProvenanceTag.jsx`
- Create: `frontend/src/components/shared/ActionRow.jsx`
- Create: `frontend/src/components/shared/Loading.jsx`
- Modify: `frontend/src/main.jsx` (wrap in `NurseProvider`)
- Modify: `frontend/src/App.jsx` (temporary rendering of each shared component for visual verification)

**Interfaces:**
- Produces: `useNurse()` returning `{ nurseId, setNurseId }`; `<RiskBadge level="high|medium|low" score={number} />`; `<ProvenanceTag kind="ai|system|approved" />`; `<ActionRow title={string} subtitle={string} badge={ReactNode} onClick={fn} />`; `<Loading label={string} />`.
- Consumes: nothing new.

- [ ] **Step 1: Write `frontend/src/hooks/NurseContext.jsx`**

```jsx
import { createContext, useContext, useState, useCallback } from "react";

const NurseContext = createContext(null);

export function NurseProvider({ children }) {
  const [nurseId, setNurseIdState] = useState(() => Number(sessionStorage.getItem("nurseId")) || 1);

  const setNurseId = useCallback((id) => {
    const n = Number(id);
    sessionStorage.setItem("nurseId", String(n));
    setNurseIdState(n);
  }, []);

  return <NurseContext.Provider value={{ nurseId, setNurseId }}>{children}</NurseContext.Provider>;
}

export function useNurse() {
  const ctx = useContext(NurseContext);
  if (!ctx) throw new Error("useNurse must be used within NurseProvider");
  return ctx;
}
```

- [ ] **Step 2: Write `frontend/src/components/shared/RiskBadge.jsx`**

```jsx
export default function RiskBadge({ level, score }) {
  const safeLevel = level || "medium";
  return (
    <span className={`badge ${safeLevel}`}>
      {score != null ? score : safeLevel.toUpperCase()}
    </span>
  );
}
```

- [ ] **Step 3: Write `frontend/src/components/shared/ProvenanceTag.jsx`**

```jsx
const LABELS = { ai: "AI-drafted", system: "System", approved: "Nurse-approved" };

export default function ProvenanceTag({ kind }) {
  return <span className={`provenance-tag provenance-tag--${kind}`}>{LABELS[kind]}</span>;
}
```

- [ ] **Step 4: Write `frontend/src/components/shared/ActionRow.jsx`**

```jsx
export default function ActionRow({ title, subtitle, badge, onClick }) {
  return (
    <div className="action-row" onClick={onClick} style={onClick ? { cursor: "pointer" } : undefined}>
      <div>
        <strong>{title}</strong>
        {subtitle ? <div className="muted">{subtitle}</div> : null}
      </div>
      {badge}
    </div>
  );
}
```

- [ ] **Step 5: Write `frontend/src/components/shared/Loading.jsx`**

```jsx
export default function Loading({ label = "Loading..." }) {
  return (
    <div className="loading">
      <span className="spinner" />
      {label}
    </div>
  );
}
```

- [ ] **Step 6: Wrap `App` in `NurseProvider` in `frontend/src/main.jsx`**

```jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./hooks/AuthContext.jsx";
import { NurseProvider } from "./hooks/NurseContext.jsx";
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <NurseProvider>
        <App />
      </NurseProvider>
    </AuthProvider>
  </React.StrictMode>
);
```

- [ ] **Step 7: Temporarily render every shared component in `App.jsx` to verify visually**

```jsx
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import RiskBadge from "./components/shared/RiskBadge.jsx";
import ProvenanceTag from "./components/shared/ProvenanceTag.jsx";
import ActionRow from "./components/shared/ActionRow.jsx";
import Loading from "./components/shared/Loading.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <LoginGate />;

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12, maxWidth: 400 }}>
      <div className="card card--ai">
        <RiskBadge level="high" score={88} /> <RiskBadge level="medium" score={60} /> <RiskBadge level="low" score={15} />
        <ProvenanceTag kind="ai" /> <ProvenanceTag kind="system" /> <ProvenanceTag kind="approved" />
      </div>
      <ActionRow title="Maria Lopez" subtitle="outreach - scheduled" badge={<RiskBadge level="high" score={88} />} />
      <Loading label="Verifying shared components..." />
    </div>
  );
}
```

- [ ] **Step 8: Verify visually**

Run: `npm run dev`, sign in.
Expected: a card with a dashed violet left border showing three colored risk badges (coral/amber/green) and three provenance tags (violet "◇ AI-DRAFTED", teal "✓ SYSTEM", ink "✓ NURSE-APPROVED"), an action row for "Maria Lopez", and a spinner with loading text. Stop the server.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/hooks/NurseContext.jsx frontend/src/components/shared/ frontend/src/main.jsx frontend/src/App.jsx
git commit -m "Add nurse context and shared presentational components"
```

---

## Task 5: Header and escalation banner

**Files:**
- Create: `frontend/src/components/Header.jsx`
- Create: `frontend/src/components/EscalationBanner.jsx`
- Modify: `frontend/src/App.jsx` (render `Header` and `EscalationBanner`, remove Task 4's temporary verification block)

**Interfaces:**
- Produces: `<Header/>` (no props — reads `useAuth`/`useNurse`/`useApi` itself), `<EscalationBanner/>` (same).
- Consumes: `useApi()` (Task 3), `useAuth()` (Task 3), `useNurse()` (Task 4), `ProvenanceTag` (Task 4).

Backend endpoints used: `GET /api/nurses` -> `{nurses: [{nurse_id, name, role, team}]}`; `POST /api/site-views` -> `{views: number}`; `GET /api/escalations?status=open` -> `{escalations: [{alert_id, member_id, first_name, last_name, matched_phrases, trigger_snippet}]}`; `PUT /api/escalations/{alert_id}/acknowledge` body `{nurse_id}`.

- [ ] **Step 1: Write `frontend/src/components/Header.jsx`**

```jsx
import { useEffect, useState } from "react";
import { useApi } from "../hooks/useApi.js";
import { useAuth } from "../hooks/AuthContext.jsx";
import { useNurse } from "../hooks/NurseContext.jsx";

export default function Header() {
  const request = useApi();
  const { logout } = useAuth();
  const { nurseId, setNurseId } = useNurse();
  const [nurses, setNurses] = useState([]);
  const [views, setViews] = useState(null);

  useEffect(() => {
    request("/nurses").then((d) => setNurses(d.nurses)).catch(() => {});
  }, [request]);

  useEffect(() => {
    request("/site-views", { method: "POST" })
      .then((d) => setViews(d.views))
      .catch(() => {});
  }, [request]);

  const current = nurses.find((n) => n.nurse_id === nurseId);

  return (
    <header
      style={{
        background: "var(--paper-raised)", borderBottom: "1px solid var(--hairline)",
        padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
        <span
          style={{
            width: 26, height: 26, borderRadius: 6, background: "var(--provenance-system)",
            display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14,
          }}
        >
          🩺
        </span>
        <h1 style={{ fontSize: 18, fontWeight: 500, fontFamily: "var(--font-display)" }}>Care Console</h1>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {current ? (
          <span className="muted" style={{ fontSize: 13 }}>
            {current.name}
            {current.team ? ` · ${current.team}` : ""}
          </span>
        ) : null}
        <select
          aria-label="Switch nurse" value={nurseId} onChange={(e) => setNurseId(e.target.value)}
          style={{ width: "auto", margin: 0, padding: "5px 8px", fontSize: 12.5 }}
        >
          {nurses.map((n) => (
            <option key={n.nurse_id} value={n.nurse_id}>{n.name}</option>
          ))}
        </select>
        {views != null ? (
          <span
            className="mono"
            style={{
              fontSize: 12, color: "var(--ink-soft)", background: "var(--paper-alt)",
              border: "1px solid var(--hairline)", borderRadius: 999, padding: "5px 11px",
            }}
          >
            👁 {views.toLocaleString()} views
          </span>
        ) : null}
        <button className="secondary" onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Write `frontend/src/components/EscalationBanner.jsx`**

```jsx
import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import { useNurse } from "../hooks/NurseContext.jsx";
import ProvenanceTag from "./shared/ProvenanceTag.jsx";

export default function EscalationBanner() {
  const request = useApi();
  const { nurseId } = useNurse();
  const [escalations, setEscalations] = useState([]);

  const load = useCallback(() => {
    request("/escalations?status=open")
      .then((d) => setEscalations(d.escalations))
      .catch(() => setEscalations([]));
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  async function acknowledge(alertId) {
    await request(`/escalations/${alertId}/acknowledge`, {
      method: "PUT",
      body: JSON.stringify({ nurse_id: nurseId }),
    });
    load();
  }

  if (!escalations.length) return null;

  return (
    <div style={{ padding: "0 24px", marginTop: 12 }}>
      <div className="card" style={{ borderColor: "var(--severity-high)", borderLeft: "3px solid var(--severity-high)", background: "var(--severity-high-bg)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <h2 style={{ color: "var(--severity-high-ink)", textTransform: "none", fontSize: 14 }}>
            🚨 {escalations.length} Urgent Escalation{escalations.length > 1 ? "s" : ""}
          </h2>
          <ProvenanceTag kind="system" />
        </div>
        <p className="muted" style={{ marginTop: -4 }}>
          Deterministic keyword screening on the transcript, not an LLM judgment call.
        </p>
        {escalations.map((e) => (
          <div className="action-row" key={e.alert_id}>
            <div>
              <strong>{e.first_name} {e.last_name}</strong>
              <div className="muted">
                {(e.matched_phrases || []).join(", ")} — "{(e.trigger_snippet || "").slice(0, 140)}
                {(e.trigger_snippet || "").length > 140 ? "…" : ""}"
              </div>
            </div>
            <button onClick={() => acknowledge(e.alert_id)}>Acknowledge</button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Render both in `App.jsx`, removing Task 4's temporary verification block**

```jsx
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import Header from "./components/Header.jsx";
import EscalationBanner from "./components/EscalationBanner.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <LoginGate />;

  return (
    <>
      <Header />
      <EscalationBanner />
      <div style={{ padding: 24 }}>Screen tabs come next.</div>
    </>
  );
}
```

- [ ] **Step 4: Verify against the real backend**

Run: `npm run dev`, sign in.
Expected: header shows the Care Console wordmark, current nurse's name/team, a nurse dropdown populated with real names from `/api/nurses`, a "👁 N views" badge that increments on reload, and a Sign out button that logs you out. If any crisis escalations are currently open in the database, a coral-bordered banner appears below the header with an Acknowledge button that removes it from the list on click.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/Header.jsx frontend/src/components/EscalationBanner.jsx frontend/src/App.jsx
git commit -m "Add header (nurse switcher, view counter) and crisis escalation banner"
```

---

## Task 6: Screen tabs and app shell routing

**Files:**
- Create: `frontend/src/components/ScreenTabs.jsx`
- Modify: `frontend/src/App.jsx` (own `activeScreen` + `selectedMemberId` state, render the active screen)

**Interfaces:**
- Produces: `<ScreenTabs active={string} onChange={fn} />`; `App.jsx` now owns `activeScreen` (`"worklist"|"member"|"dashboard"|"nurseProfile"|"fhirSync"`) and `selectedMemberId` (number|null), passed to screens as props in later tasks.
- Consumes: nothing new.

- [ ] **Step 1: Write `frontend/src/components/ScreenTabs.jsx`**

```jsx
const SCREENS = [
  { id: "worklist", label: "Worklist" },
  { id: "member", label: "Member workspace" },
  { id: "dashboard", label: "Dashboard" },
  { id: "nurseProfile", label: "Nurse Profile" },
  { id: "fhirSync", label: "FHIR Sync" },
];

export default function ScreenTabs({ active, onChange }) {
  return (
    <nav
      style={{
        display: "flex", gap: 24, padding: "0 24px", background: "var(--paper-raised)",
        borderBottom: "1px solid var(--hairline)", overflowX: "auto",
      }}
    >
      {SCREENS.map((s) => (
        <button
          key={s.id}
          onClick={() => onChange(s.id)}
          style={{
            background: "none", border: "none", color: active === s.id ? "var(--ink)" : "var(--ink-faint)",
            borderBottom: active === s.id ? "2px solid var(--provenance-system)" : "2px solid transparent",
            borderRadius: 0, padding: "12px 2px", fontSize: 13, fontWeight: 500, cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          {s.label}
        </button>
      ))}
    </nav>
  );
}
```

- [ ] **Step 2: Wire routing state into `App.jsx`**

```jsx
import { useState, useCallback } from "react";
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import Header from "./components/Header.jsx";
import EscalationBanner from "./components/EscalationBanner.jsx";
import ScreenTabs from "./components/ScreenTabs.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();
  const [activeScreen, setActiveScreen] = useState("worklist");
  const [selectedMemberId, setSelectedMemberId] = useState(null);

  const selectMember = useCallback((memberId) => {
    setSelectedMemberId(memberId);
    setActiveScreen("member");
  }, []);

  if (!isAuthenticated) return <LoginGate />;

  return (
    <>
      <Header />
      <EscalationBanner />
      <ScreenTabs active={activeScreen} onChange={setActiveScreen} />
      <main style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        {activeScreen === "worklist" && <div className="muted">Worklist screen comes next. selectMember is wired: {String(typeof selectMember)}</div>}
        {activeScreen === "member" && <div className="muted">Member workspace screen comes next. selectedMemberId={String(selectedMemberId)}</div>}
        {activeScreen === "dashboard" && <div className="muted">Dashboard screen comes next.</div>}
        {activeScreen === "nurseProfile" && <div className="muted">Nurse Profile screen comes next.</div>}
        {activeScreen === "fhirSync" && <div className="muted">FHIR Sync screen comes next.</div>}
      </main>
    </>
  );
}
```

- [ ] **Step 3: Verify visually**

Run: `npm run dev`, sign in.
Expected: a tab strip with 5 tabs appears below the escalation banner; clicking each one switches the placeholder text below and underlines the active tab in teal.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/ScreenTabs.jsx frontend/src/App.jsx
git commit -m "Add top-level screen tabs and routing state"
```

---

## Task 7: Worklist screen

**Files:**
- Create: `frontend/src/screens/WorklistScreen.jsx`
- Modify: `frontend/src/App.jsx` (render `WorklistScreen` for the "worklist" tab)

**Interfaces:**
- Produces: `<WorklistScreen onSelectMember={fn} />`.
- Consumes: `useApi()`, `RiskBadge` (Task 4).

Backend endpoint: `GET /api/worklist` -> `{worklist: [{member_id, first_name, last_name, plan_type, source_system, overall_risk_score, risk_level, reason}]}`.

- [ ] **Step 1: Write `frontend/src/screens/WorklistScreen.jsx`**

```jsx
import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import RiskBadge from "../components/shared/RiskBadge.jsx";

export default function WorklistScreen({ onSelectMember }) {
  const request = useApi();
  const [worklist, setWorklist] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    request("/worklist")
      .then((d) => setWorklist(d.worklist))
      .catch((e) => setError(e.message));
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <p className="muted">Could not load the worklist. ({error})</p>;
  if (worklist === null) return <p className="muted">Loading...</p>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 18 }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>Today's outreach</h1>
        <span className="mono muted">{worklist.length} members</span>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {worklist.map((m) => (
          <div
            key={m.member_id}
            style={{
              display: "grid", gridTemplateColumns: "4px 1fr auto auto", alignItems: "center", gap: 16,
              background: "var(--paper-raised)", border: "1px solid var(--hairline)",
              borderRadius: "var(--radius-lg)", padding: "14px 18px",
            }}
          >
            <div className={`risk-rail ${m.risk_level}`} />
            <div>
              <div className="entity-name" style={{ fontSize: 16 }}>{m.first_name} {m.last_name}</div>
              <div className="muted" style={{ marginTop: 3 }}>
                {m.reason}
                {m.source_system === "fhir_sync" ? " · 🔗 FHIR" : ""}
              </div>
            </div>
            <RiskBadge level={m.risk_level} score={m.overall_risk_score} />
            <button onClick={() => onSelectMember(m.member_id)}>Start call</button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Render it from `App.jsx`**

Replace the `activeScreen === "worklist"` line with:

```jsx
{activeScreen === "worklist" && <WorklistScreen onSelectMember={selectMember} />}
```

Add the import: `import WorklistScreen from "./screens/WorklistScreen.jsx";`

- [ ] **Step 3: Verify against the real backend**

Run: `npm run dev`, sign in, stay on the Worklist tab.
Expected: real members render as rows with a colored risk-rail (coral/amber/green matching their risk level), serif name, reason text, mono risk-score badge, and a "Start call" button. Clicking "Start call" on any row switches to the Member workspace tab (confirm via the placeholder text there showing the right `selectedMemberId`).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/WorklistScreen.jsx frontend/src/App.jsx
git commit -m "Add Worklist screen"
```

---

## Task 8: Member workspace shell + Profile tab

**Files:**
- Create: `frontend/src/screens/MemberWorkspaceScreen.jsx`
- Create: `frontend/src/screens/workspace-tabs/ProfileTab.jsx`
- Modify: `frontend/src/App.jsx` (render `MemberWorkspaceScreen` for the "member" tab)

**Interfaces:**
- Produces: `<MemberWorkspaceScreen memberId={number|null} />` (owns `activeTab`, `member`, `currentCallId`/`setCurrentCallId`, `currentDocId`/`setCurrentDocId`, `revealedConditions`/`setRevealedConditions`, all passed to child tabs as props); `<ProfileTab member={obj} onMemberReload={fn} revealedConditions={Set} onReveal={fn} />`.
- Consumes: `useApi()`, `useNurse()`, `RiskBadge`, `ProvenanceTag`, `ActionRow`, `Loading`.

Backend endpoints: `GET /api/members/{id}` -> `{demographics: {...}, conditions: [...], admissions: [...], medications: [...], open_care_gaps: [...], care_plans: [...], latest_risk_score: {...}|null, recent_calls: [...]}`; `PUT /api/members/{id}/consent` body `{consent_to_contact, do_not_call, preferred_contact_time, nurse_id}`; `POST /api/conditions/{id}/reveal` body `{nurse_id}`.

- [ ] **Step 1: Write `frontend/src/screens/MemberWorkspaceScreen.jsx`**

```jsx
import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import Loading from "../components/shared/Loading.jsx";
import ProfileTab from "./workspace-tabs/ProfileTab.jsx";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "summary", label: "Summary" },
  { id: "callprep", label: "Call Prep" },
  { id: "documentation", label: "Documentation" },
  { id: "nba", label: "Next Best Actions" },
  { id: "caregaps", label: "Care Gaps" },
];

export default function MemberWorkspaceScreen({ memberId }) {
  const request = useApi();
  const [member, setMember] = useState(null);
  const [activeTab, setActiveTab] = useState("profile");
  const [currentCallId, setCurrentCallId] = useState(null);
  const [currentDocId, setCurrentDocId] = useState(null);
  const [revealedConditions, setRevealedConditions] = useState(new Set());

  const loadMember = useCallback(() => {
    if (!memberId) return;
    request(`/members/${memberId}`).then(setMember).catch(() => setMember(null));
  }, [request, memberId]);

  useEffect(() => {
    setActiveTab("profile");
    setCurrentCallId(null);
    setCurrentDocId(null);
    setRevealedConditions(new Set());
    loadMember();
  }, [memberId, loadMember]);

  function onReveal(conditionId) {
    setRevealedConditions((prev) => new Set(prev).add(conditionId));
  }

  if (!memberId) return <p className="muted">Select a member from the Worklist to get started.</p>;
  if (!member) return <Loading label="Loading member profile..." />;

  const d = member.demographics;

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
        <h1 className="entity-name" style={{ fontSize: 24 }}>
          {d.first_name} {d.last_name}{" "}
          <span className="badge low" style={{ fontFamily: "var(--font-ui)" }}>{d.plan_type}</span>
          {d.source_system === "fhir_sync" ? (
            <span className="badge low" style={{ fontFamily: "var(--font-ui)" }}>🔗 Synced from FHIR</span>
          ) : null}
        </h1>
      </div>
      <p className="muted">
        Programs: {(d.enrolled_programs || []).join(", ") || "None"} · Language: {d.language_preference}
      </p>

      <div style={{ display: "flex", gap: 2, borderBottom: "1px solid var(--hairline)", margin: "14px 0 16px", overflowX: "auto" }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              background: "transparent", color: activeTab === t.id ? "var(--ink)" : "var(--ink-soft)",
              borderBottom: activeTab === t.id ? "2px solid var(--provenance-system)" : "2px solid transparent",
              borderRadius: 0, padding: "9px 13px", fontSize: 12.5, fontWeight: 600, cursor: "pointer",
              whiteSpace: "nowrap", flex: "none",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "profile" && (
        <ProfileTab member={member} onMemberReload={loadMember} revealedConditions={revealedConditions} onReveal={onReveal} />
      )}
      {activeTab === "summary" && <p className="muted">Summary tab comes in the next task.</p>}
      {activeTab === "callprep" && <p className="muted">Call Prep tab comes in the next task.</p>}
      {activeTab === "documentation" && <p className="muted">Documentation tab comes in the next task.</p>}
      {activeTab === "nba" && <p className="muted">Next Best Actions tab comes in the next task.</p>}
      {activeTab === "caregaps" && <p className="muted">Care Gaps tab comes in the next task.</p>}
    </div>
  );
}
```

- [ ] **Step 2: Write `frontend/src/screens/workspace-tabs/ProfileTab.jsx`**

```jsx
import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";

export default function ProfileTab({ member, onMemberReload, revealedConditions, onReveal }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const d = member.demographics;
  const conditions = member.conditions || [];
  const medications = member.medications || [];
  const admissions = member.admissions || [];
  const carePlans = member.care_plans || [];
  const recentCalls = member.recent_calls || [];
  const risk = member.latest_risk_score;
  const addressParts = [d.address_line1, d.city, d.state, d.zip].filter(Boolean);

  const [editingConsent, setEditingConsent] = useState(false);
  const [consentTime, setConsentTime] = useState(d.preferred_contact_time || "anytime");
  const [contactable, setContactable] = useState(Boolean(d.consent_to_contact));
  const [doNotCall, setDoNotCall] = useState(Boolean(d.do_not_call));

  async function saveConsent() {
    await request(`/members/${member.demographics.member_id ?? ""}/consent`.replace("//", "/"), {
      method: "PUT",
      body: JSON.stringify({
        consent_to_contact: contactable,
        do_not_call: doNotCall,
        preferred_contact_time: consentTime,
        nurse_id: nurseId,
      }),
    });
    setEditingConsent(false);
    onMemberReload();
  }

  async function reveal(conditionId) {
    await request(`/conditions/${conditionId}/reveal`, {
      method: "POST",
      body: JSON.stringify({ nurse_id: nurseId }),
    });
    onReveal(conditionId);
  }

  return (
    <div>
      <h3 className="section-label">Demographics</h3>
      <p className="muted">DOB: {d.dob || "—"} · Gender: {d.gender || "—"}</p>
      <p className="muted">{addressParts.length ? addressParts.join(", ") : "No address on file"}</p>
      <p className="muted">Phone: {d.phone || "—"} · PCP: {d.pcp_name || "—"}</p>
      <p className="muted">Member since {d.member_since ? String(d.member_since).slice(0, 10) : "—"}</p>

      <h3 className="section-label">Latest Risk Assessment</h3>
      {risk ? (
        <p className="muted">
          <span className={`badge ${risk.risk_level}`}>{(risk.risk_level || "").toUpperCase()}</span>{" "}
          score {risk.overall_risk_score} — {risk.reason}
        </p>
      ) : (
        <p className="muted">No risk score on file.</p>
      )}

      <h3 className="section-label">Care Plans ({carePlans.length})</h3>
      {carePlans.length ? (
        carePlans.map((cp, i) => (
          <div className="action-row" key={i}>
            <div><strong>{cp.program_name}</strong><div className="muted">{cp.goals || "No goals on file"}</div></div>
            <span className={`badge ${cp.status === "active" ? "low" : "medium"}`}>{cp.status}</span>
          </div>
        ))
      ) : (
        <p className="muted">Not enrolled in any care plan.</p>
      )}

      <h3 className="section-label">Contact Preferences</h3>
      {!editingConsent ? (
        <>
          <p className="muted">
            Contactable: <strong>{d.consent_to_contact ? "Yes" : "No"}</strong>
            {d.do_not_call ? <> · <span className="badge high">DO NOT CALL</span></> : null}
            {" "}· Preferred time: <strong>{d.preferred_contact_time || "anytime"}</strong>
          </p>
          <button className="secondary" onClick={() => setEditingConsent(true)}>Edit</button>
        </>
      ) : (
        <div>
          <label className="muted" style={{ display: "block", marginBottom: 4 }}>Preferred contact time</label>
          <select value={consentTime} onChange={(e) => setConsentTime(e.target.value)}>
            {["anytime", "morning", "afternoon", "evening"].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <input type="checkbox" id="consent-contactable" style={{ width: "auto" }} checked={contactable} onChange={(e) => setContactable(e.target.checked)} />
            <label htmlFor="consent-contactable">Consent to contact on file</label>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <input type="checkbox" id="consent-dnc" style={{ width: "auto" }} checked={doNotCall} onChange={(e) => setDoNotCall(e.target.checked)} />
            <label htmlFor="consent-dnc">Do Not Call</label>
          </div>
          <button onClick={saveConsent}>Save</button>{" "}
          <button className="secondary" onClick={() => setEditingConsent(false)}>Cancel</button>
        </div>
      )}

      <div className="card card--system" style={{ margin: "14px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <h3 className="section-label" style={{ margin: 0 }}>Medications ({medications.length})</h3>
          <ProvenanceTag kind="system" />
        </div>
        {medications.length ? (
          medications.map((m, i) => (
            <div className="action-row" key={i}>
              <div><strong>{m.drug_name}</strong><div className="muted">{m.dosage || "—"}</div></div>
              <span className={`badge ${m.adherence_status === "adherent" ? "low" : "high"}`}>{m.adherence_status}</span>
            </div>
          ))
        ) : (
          <p className="muted">No medications on file.</p>
        )}
      </div>

      <h3 className="section-label">Conditions ({conditions.length})</h3>
      {conditions.length ? (
        conditions.map((c) => {
          if (c.is_sensitive && !revealedConditions.has(c.condition_id)) {
            return (
              <div className="action-row" key={c.condition_id}>
                <div><strong>🔒 Sensitive condition</strong><div className="muted">{c.sensitive_category || "restricted"} · masked by default</div></div>
                <button className="secondary" onClick={() => reveal(c.condition_id)}>Reveal</button>
              </div>
            );
          }
          return (
            <div className="action-row" key={c.condition_id}>
              <div>
                <strong>{c.description}</strong>
                <div className="muted">
                  {c.icd_code || "—"} · diagnosed {c.diagnosed_date || "unknown"}
                  {c.is_sensitive ? ` · ${c.sensitive_category}` : ""}
                </div>
              </div>
              <span className={`badge ${c.status === "active" ? "high" : "low"}`}>{c.status}</span>
            </div>
          );
        })
      ) : (
        <p className="muted">No conditions on file.</p>
      )}

      <h3 className="section-label">Admissions / Encounters ({admissions.length})</h3>
      {admissions.length ? (
        admissions.map((a, i) => (
          <div className="action-row" key={i}>
            <div>
              <strong>{a.primary_diagnosis || a.admission_type}</strong>
              <div className="muted">{a.facility || "—"} · {a.admit_date}{a.discharge_date ? ` – ${a.discharge_date}` : ""}</div>
            </div>
            <span className="badge low">{a.admission_type}</span>
          </div>
        ))
      ) : (
        <p className="muted">No admissions on file.</p>
      )}

      <h3 className="section-label">Call History ({recentCalls.length})</h3>
      {recentCalls.length ? (
        recentCalls.map((c) => (
          <div className="action-row" key={c.call_id}>
            <div>
              <strong>{c.call_type || "Call"}</strong>
              <div className="muted">{c.nurse_name || "Unassigned"} · {c.scheduled_at ? String(c.scheduled_at).slice(0, 10) : "unscheduled"}</div>
            </div>
            <span className={`badge ${c.status === "completed" ? "low" : "medium"}`}>{c.status}</span>
          </div>
        ))
      ) : (
        <p className="muted">No calls on record.</p>
      )}
    </div>
  );
}
```

**Note on Step 2:** `member.demographics` does not include a `member_id` field (confirmed from `backend/main.py`'s `get_member_context()` — it returns `first_name`/`last_name`/etc. but not `member_id` itself). Fix this before wiring the consent PUT request — see Step 3.

- [ ] **Step 3: Fix the member-id reference — pass `memberId` down explicitly**

`ProfileTab` needs the member's ID for the consent PUT call, but it isn't in `member.demographics`. Update `MemberWorkspaceScreen.jsx` to pass `memberId` as a prop, and update `ProfileTab.jsx` to use it instead of the broken `member.demographics.member_id` reference:

In `MemberWorkspaceScreen.jsx`, change:
```jsx
{activeTab === "profile" && (
  <ProfileTab member={member} onMemberReload={loadMember} revealedConditions={revealedConditions} onReveal={onReveal} />
)}
```
to:
```jsx
{activeTab === "profile" && (
  <ProfileTab memberId={memberId} member={member} onMemberReload={loadMember} revealedConditions={revealedConditions} onReveal={onReveal} />
)}
```

In `ProfileTab.jsx`, change the function signature:
```jsx
export default function ProfileTab({ memberId, member, onMemberReload, revealedConditions, onReveal }) {
```
and change `saveConsent`'s request line to:
```jsx
await request(`/members/${memberId}/consent`, {
```

- [ ] **Step 4: Render `MemberWorkspaceScreen` from `App.jsx`**

Replace the `activeScreen === "member"` line with:

```jsx
{activeScreen === "member" && <MemberWorkspaceScreen memberId={selectedMemberId} />}
```

Add the import: `import MemberWorkspaceScreen from "./screens/MemberWorkspaceScreen.jsx";`

- [ ] **Step 5: Verify against the real backend**

Run: `npm run dev`, sign in, click "Start call" on a worklist member.
Expected: the member workspace card renders with the serif member name, plan-type/FHIR badges, 6 sub-tabs, and the Profile tab active by default showing demographics, risk assessment, care plans, contact preferences (with a working Edit/Save/Cancel flow), a teal-bordered Medications card, conditions (with Reveal buttons on any sensitive/masked ones — confirm clicking Reveal shows the real condition and stays revealed while you're on this member), admissions, and call history.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/screens/MemberWorkspaceScreen.jsx frontend/src/screens/workspace-tabs/ProfileTab.jsx frontend/src/App.jsx
git commit -m "Add Member workspace screen shell and Profile tab"
```

---

## Task 9: Summary tab

**Files:**
- Create: `frontend/src/screens/workspace-tabs/SummaryTab.jsx`
- Modify: `frontend/src/screens/MemberWorkspaceScreen.jsx` (render `SummaryTab`)

**Interfaces:**
- Produces: `<SummaryTab memberId={number} />`.
- Consumes: `useApi()`, `ProvenanceTag`, `Loading`.

Backend endpoint: `GET /api/members/{id}/summary` -> `{member_id, summary: {headline_risk_reason, key_conditions: [], recent_events: [], medication_flags: [], open_care_gaps: [], suggested_call_focus}}`.

- [ ] **Step 1: Write `frontend/src/screens/workspace-tabs/SummaryTab.jsx`**

```jsx
import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import Loading from "../../components/shared/Loading.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";

export default function SummaryTab({ memberId }) {
  const request = useApi();
  const [state, setState] = useState({ status: "idle" });

  async function generate() {
    setState({ status: "loading" });
    try {
      const data = await request(`/members/${memberId}/summary`);
      setState({ status: "done", summary: data.summary });
    } catch (e) {
      setState({ status: "error", message: e.message });
    }
  }

  return (
    <div>
      <button onClick={generate} disabled={state.status === "loading"}>✨ Generate AI Summary</button>
      {state.status === "loading" && <Loading label="Calling LLM for summary..." />}
      {state.status === "error" && (
        <p className="muted">Could not generate summary. Check GROQ_API_KEY is set on the backend. ({state.message})</p>
      )}
      {state.status === "done" && (
        <div className="card card--ai" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <h3 className="section-label" style={{ margin: 0 }}>Summary</h3>
            <ProvenanceTag kind="ai" />
          </div>
          <p><strong>{state.summary.headline_risk_reason}</strong></p>
          <p><strong>Key conditions:</strong> {(state.summary.key_conditions || []).join(", ")}</p>
          <p><strong>Recent events:</strong> {(state.summary.recent_events || []).join(", ")}</p>
          <p><strong>Medication flags:</strong> {(state.summary.medication_flags || []).join(", ")}</p>
          <p><strong>Open care gaps:</strong> {(state.summary.open_care_gaps || []).join(", ")}</p>
          <p><strong>Suggested call focus:</strong> {state.summary.suggested_call_focus}</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Render it in `MemberWorkspaceScreen.jsx`**

Add the import: `import SummaryTab from "./workspace-tabs/SummaryTab.jsx";`

Replace:
```jsx
{activeTab === "summary" && <p className="muted">Summary tab comes in the next task.</p>}
```
with:
```jsx
{activeTab === "summary" && <SummaryTab memberId={memberId} />}
```

- [ ] **Step 3: Verify against the real backend**

Switch to the Summary tab for a member, click "Generate AI Summary".
Expected: a loading spinner, then a violet-dashed card with `ProvenanceTag kind="ai"` and the real LLM-generated summary fields.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/workspace-tabs/SummaryTab.jsx frontend/src/screens/MemberWorkspaceScreen.jsx
git commit -m "Add Summary tab"
```

---

## Task 10: Call Prep tab (including dual-agent perspectives)

**Files:**
- Create: `frontend/src/screens/workspace-tabs/CallPrepTab.jsx`
- Modify: `frontend/src/screens/MemberWorkspaceScreen.jsx` (render `CallPrepTab`, pass `currentCallId`/`setCurrentCallId`)

**Interfaces:**
- Produces: `<CallPrepTab memberId={number} member={obj} currentCallId={number|null} onCallCreated={fn} />`.
- Consumes: `useApi()`, `useNurse()`, `ProvenanceTag`, `Loading`.

Backend endpoints: `POST /api/calls` body `{member_id, nurse_id, call_type, call_purpose}` -> `{call_id}` (403 if member has `do_not_call`/no consent); `POST /api/calls/{call_id}/call-prep` -> `{call_id, prep: {purpose_of_call, recommended_questions: [], likely_concerns: [], estimated_duration_minutes, call_script, patient_perspective: {likely_patient_concerns, probable_barriers, emotional_state_guess, communication_approach}|null, clinical_perspective: {clinical_priorities, medication_safety_flags, indicated_actions}|null}}`.

- [ ] **Step 1: Write `frontend/src/screens/workspace-tabs/CallPrepTab.jsx`**

```jsx
import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

function DualLensPanel({ patientView, clinicalView }) {
  if (!patientView && !clinicalView) return null;
  return (
    <details style={{ marginTop: 14 }}>
      <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>
        🧠 How this was generated (dual-agent analysis)
      </summary>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginTop: 10 }}>
        <div>
          <h3 className="section-label">🙋 Patient-perspective agent</h3>
          {patientView ? (
            <>
              <p className="muted"><strong>Likely concerns:</strong> {(patientView.likely_patient_concerns || []).join(", ") || "—"}</p>
              <p className="muted"><strong>Probable barriers:</strong> {(patientView.probable_barriers || []).join(", ") || "—"}</p>
              <p className="muted"><strong>Emotional state:</strong> {patientView.emotional_state_guess || "—"}</p>
              <p className="muted"><strong>Suggested approach:</strong> {patientView.communication_approach || "—"}</p>
            </>
          ) : (
            <p className="muted">Not available.</p>
          )}
        </div>
        <div>
          <h3 className="section-label">🩺 Clinical-perspective agent</h3>
          {clinicalView ? (
            <>
              <p className="muted"><strong>Priorities:</strong> {(clinicalView.clinical_priorities || []).join(", ") || "—"}</p>
              <p className="muted"><strong>Medication safety:</strong> {(clinicalView.medication_safety_flags || []).join(", ") || "—"}</p>
              <p className="muted"><strong>Indicated actions:</strong> {(clinicalView.indicated_actions || []).join(", ") || "—"}</p>
            </>
          ) : (
            <p className="muted">Not available.</p>
          )}
        </div>
      </div>
    </details>
  );
}

export default function CallPrepTab({ memberId, member, currentCallId, onCallCreated }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [purpose, setPurpose] = useState("Outreach call");
  const [state, setState] = useState({ status: "idle" });

  async function start() {
    setState({ status: "loading" });
    try {
      const call = await request("/calls", {
        method: "POST",
        body: JSON.stringify({ member_id: memberId, nurse_id: nurseId, call_type: "outreach", call_purpose: purpose }),
      });
      onCallCreated(call.call_id);
      const data = await request(`/calls/${call.call_id}/call-prep`, { method: "POST" });
      setState({ status: "done", prep: data.prep, callId: call.call_id });
    } catch (e) {
      setState({ status: "error", message: e.message });
    }
  }

  const lang = member?.demographics?.language_preference;
  const showLang = lang && lang.toLowerCase() !== "english";

  return (
    <div>
      <input placeholder="Call purpose (e.g. Post-discharge follow-up)" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      <button onClick={start} disabled={state.status === "loading"}>📋 Generate Call Prep + Script</button>
      {state.status === "loading" && <Loading label="Creating call + generating prep..." />}
      {state.status === "error" && <p className="muted">Could not generate call prep. ({state.message})</p>}
      {state.status === "done" && (
        <div className="card card--ai" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <h3 className="section-label" style={{ margin: 0 }}>Call prep</h3>
            <ProvenanceTag kind="ai" />
          </div>
          <p><strong>Purpose:</strong> {state.prep.purpose_of_call}</p>
          <p><strong>Recommended questions:</strong></p>
          <ul>{(state.prep.recommended_questions || []).map((q, i) => <li key={i}>{q}</li>)}</ul>
          <p><strong>Likely concerns:</strong> {(state.prep.likely_concerns || []).join(", ")}</p>
          <p><strong>Est. duration:</strong> {state.prep.estimated_duration_minutes} min</p>
          <h3 className="section-label">Script{showLang ? ` (in ${lang})` : ""}</h3>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 12.5, background: "var(--paper-alt)", border: "1px solid var(--hairline)", padding: 12, borderRadius: "var(--radius-md)" }}>
            {JSON.stringify(state.prep.call_script, null, 2)}
          </pre>
          <p className="muted">call_id = {currentCallId} (used for documentation step below)</p>
          <DualLensPanel patientView={state.prep.patient_perspective} clinicalView={state.prep.clinical_perspective} />
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Wire `currentCallId`/`setCurrentCallId` through `MemberWorkspaceScreen.jsx`**

Add the import: `import CallPrepTab from "./workspace-tabs/CallPrepTab.jsx";`

Replace:
```jsx
{activeTab === "callprep" && <p className="muted">Call Prep tab comes in the next task.</p>}
```
with:
```jsx
{activeTab === "callprep" && (
  <CallPrepTab memberId={memberId} member={member} currentCallId={currentCallId} onCallCreated={setCurrentCallId} />
)}
```

- [ ] **Step 3: Verify against the real backend**

Switch to Call Prep for a member with consent to contact, click "Generate Call Prep + Script".
Expected: a violet-dashed "AI-drafted" card with purpose, recommended questions, likely concerns, duration, a JSON call script, and a "🧠 How this was generated" expandable panel showing both the patient-perspective and clinical-perspective analyses side by side. For a member with `do_not_call` set or no consent, expect the error message from the backend's 403 response to surface.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/workspace-tabs/CallPrepTab.jsx frontend/src/screens/MemberWorkspaceScreen.jsx
git commit -m "Add Call Prep tab with dual-agent perspective display"
```

---

## Task 11: Documentation tab (with live approve-state flip)

**Files:**
- Create: `frontend/src/screens/workspace-tabs/DocumentationTab.jsx`
- Modify: `frontend/src/screens/MemberWorkspaceScreen.jsx` (render `DocumentationTab`, pass `currentCallId`/`currentDocId`/`setCurrentDocId`)

**Interfaces:**
- Produces: `<DocumentationTab currentCallId={number|null} currentDocId={number|null} onDocCreated={fn} />`.
- Consumes: `useApi()`, `useNurse()`, `ProvenanceTag`, `Loading`.

Backend endpoints: `POST /api/calls/{call_id}/transcript` body `{lines: [{speaker, line_order, text}]}`; `POST /api/calls/{call_id}/generate-documentation` -> `{doc_id, draft: {soap_subjective, soap_objective, soap_assessment, soap_plan}}`; `PUT /api/documentation/{doc_id}` body `{soap_subjective, soap_objective, soap_assessment, soap_plan, nurse_id, nurse_edited: true}`.

- [ ] **Step 1: Write `frontend/src/screens/workspace-tabs/DocumentationTab.jsx`**

```jsx
import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

export default function DocumentationTab({ currentCallId, currentDocId, onDocCreated }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [transcript, setTranscript] = useState("");
  const [state, setState] = useState({ status: "idle" });
  const [soap, setSoap] = useState({ s: "", o: "", a: "", p: "" });
  const [provenance, setProvenance] = useState("ai");
  const [approveStatus, setApproveStatus] = useState("");

  async function generate() {
    if (!currentCallId) {
      setState({ status: "error", message: "Generate call prep first (creates the call record)." });
      return;
    }
    setState({ status: "loading" });
    try {
      const text = transcript.trim();
      if (text) {
        const lines = text.split("\n").filter(Boolean).map((line, i) => {
          const [speaker, ...rest] = line.split(":");
          return { speaker: speaker.trim().toLowerCase(), line_order: i + 1, text: rest.join(":").trim() };
        });
        await request(`/calls/${currentCallId}/transcript`, { method: "POST", body: JSON.stringify({ lines }) });
      }
      const data = await request(`/calls/${currentCallId}/generate-documentation`, { method: "POST" });
      onDocCreated(data.doc_id);
      setSoap({
        s: data.draft.soap_subjective || "",
        o: data.draft.soap_objective || "",
        a: data.draft.soap_assessment || "",
        p: data.draft.soap_plan || "",
      });
      setProvenance("ai");
      setApproveStatus("");
      setState({ status: "done" });
    } catch (e) {
      setState({ status: "error", message: e.message });
    }
  }

  async function approve() {
    await request(`/documentation/${currentDocId}`, {
      method: "PUT",
      body: JSON.stringify({
        soap_subjective: soap.s,
        soap_objective: soap.o,
        soap_assessment: soap.a,
        soap_plan: soap.p,
        nurse_id: nurseId,
        nurse_edited: true,
      }),
    });
    setProvenance("approved");
    setApproveStatus("✅ Approved and saved to the system of record.");
  }

  return (
    <div>
      <textarea
        rows={4} placeholder="Paste or type call transcript here (nurse: ... / member: ...)"
        value={transcript} onChange={(e) => setTranscript(e.target.value)}
      />
      <p className="muted" style={{ margin: "-4px 0 10px", fontSize: 11.5 }}>
        This field is designed to be populated by a live medical speech-to-text service (e.g.{" "}
        <a href="https://aws.amazon.com/transcribe/medical/" target="_blank" rel="noopener noreferrer">AWS Transcribe Medical</a>
        ) in production — manual entry here stands in for that integration in this POC.
      </p>
      <button onClick={generate} disabled={state.status === "loading"}>📝 Generate SOAP Note Draft</button>
      {state.status === "loading" && <Loading label="Drafting SOAP note..." />}
      {state.status === "error" && <p className="muted">{state.message}</p>}
      {state.status === "done" && (
        <div className={`card card--${provenance}`} style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <h3 className="section-label" style={{ margin: 0 }}>Documentation</h3>
            <ProvenanceTag kind={provenance} />
          </div>
          <h3 className="section-label">Subjective</h3>
          <textarea value={soap.s} onChange={(e) => setSoap({ ...soap, s: e.target.value })} />
          <h3 className="section-label">Objective</h3>
          <textarea value={soap.o} onChange={(e) => setSoap({ ...soap, o: e.target.value })} />
          <h3 className="section-label">Assessment</h3>
          <textarea value={soap.a} onChange={(e) => setSoap({ ...soap, a: e.target.value })} />
          <h3 className="section-label">Plan</h3>
          <textarea value={soap.p} onChange={(e) => setSoap({ ...soap, p: e.target.value })} />
          <button onClick={approve}>✅ Approve & Save (Nurse Review)</button>
          <p className="muted">{approveStatus}</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Render it in `MemberWorkspaceScreen.jsx`**

Add the import: `import DocumentationTab from "./workspace-tabs/DocumentationTab.jsx";`

Replace:
```jsx
{activeTab === "documentation" && <p className="muted">Documentation tab comes in the next task.</p>}
```
with:
```jsx
{activeTab === "documentation" && (
  <DocumentationTab currentCallId={currentCallId} currentDocId={currentDocId} onDocCreated={setCurrentDocId} />
)}
```

- [ ] **Step 3: Verify against the real backend**

After generating call prep for a member (Task 10), switch to Documentation, paste a sample transcript (e.g. `nurse: Hi, checking in.\nmember: I'm doing okay.`), click "Generate SOAP Note Draft".
Expected: a violet-dashed "AI-drafted" card with four editable SOAP textareas pre-filled from the real LLM draft. Edit a field, click "Approve & Save" — expect the card border to flip from dashed violet to solid ink and the tag to change to "✓ NURSE-APPROVED" without losing your edits, plus the confirmation message.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/workspace-tabs/DocumentationTab.jsx frontend/src/screens/MemberWorkspaceScreen.jsx
git commit -m "Add Documentation tab with live AI-drafted -> Nurse-approved provenance flip"
```

---

## Task 12: Next Best Actions tab

**Files:**
- Create: `frontend/src/screens/workspace-tabs/NextBestActionsTab.jsx`
- Modify: `frontend/src/screens/MemberWorkspaceScreen.jsx` (render `NextBestActionsTab`)

**Interfaces:**
- Produces: `<NextBestActionsTab memberId={number} />`.
- Consumes: `useApi()`, `useNurse()`, `ProvenanceTag`, `Loading`.

Backend endpoints: `GET /api/members/{id}/next-best-actions` -> `{actions: [{action_id, action_type, priority, reasoning, description, status, outcome, outcome_notes}]}`; `POST /api/members/{id}/next-best-actions` -> same shape (regenerates); `PUT /api/next-best-actions/{id}` body `{status: "accepted"|"rejected", nurse_id}`; `PUT /api/next-best-actions/{id}/outcome` body `{outcome: "completed"|"not_completed"|"no_show", nurse_id}`.

- [ ] **Step 1: Write `frontend/src/screens/workspace-tabs/NextBestActionsTab.jsx`**

```jsx
import { useEffect, useState, useCallback } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

export default function NextBestActionsTab({ memberId }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [actions, setActions] = useState(null);
  const [loadingLabel, setLoadingLabel] = useState("Loading recommendations...");

  const loadExisting = useCallback(async () => {
    setLoadingLabel("Loading recommendations...");
    setActions(null);
    try {
      const data = await request(`/members/${memberId}/next-best-actions`);
      setActions(data.actions);
    } catch (e) {
      setActions([]);
    }
  }, [request, memberId]);

  useEffect(() => {
    loadExisting();
  }, [loadExisting]);

  async function regenerate() {
    setLoadingLabel("Generating recommendations...");
    setActions(null);
    const data = await request(`/members/${memberId}/next-best-actions`, { method: "POST" });
    setActions(data.actions);
  }

  async function resolve(actionId, status) {
    await request(`/next-best-actions/${actionId}`, {
      method: "PUT",
      body: JSON.stringify({ status, nurse_id: nurseId }),
    });
    loadExisting();
  }

  async function recordOutcome(actionId, outcome) {
    await request(`/next-best-actions/${actionId}/outcome`, {
      method: "PUT",
      body: JSON.stringify({ outcome, nurse_id: nurseId }),
    });
    loadExisting();
  }

  return (
    <div>
      <button onClick={regenerate}>🎯 Get / Refresh Recommendations</button>
      {actions === null && <Loading label={loadingLabel} />}
      {actions !== null && actions.length === 0 && (
        <p className="muted">No recommendations yet. Click the button to generate.</p>
      )}
      {actions !== null && actions.length > 0 && (
        <div className="card card--ai" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <h3 className="section-label" style={{ margin: 0 }}>Next best actions</h3>
            <ProvenanceTag kind="ai" />
          </div>
          {actions.map((a) => (
            <div className="action-row" key={a.action_id}>
              <div>
                <strong>{a.action_type}</strong> <span className={`badge ${a.priority}`}>{a.priority}</span>
                <div className="muted">{a.reasoning || a.description || ""}</div>
                {a.status === "accepted" && a.outcome ? (
                  <div className="muted">
                    Outcome: <strong>{a.outcome.replace(/_/g, " ")}</strong>{a.outcome_notes ? ` — ${a.outcome_notes}` : ""}
                  </div>
                ) : null}
              </div>
              <div>
                {(!a.status || a.status === "pending") && (
                  <>
                    <button onClick={() => resolve(a.action_id, "accepted")}>Accept</button>{" "}
                    <button className="reject" onClick={() => resolve(a.action_id, "rejected")}>Reject</button>
                  </>
                )}
                {a.status === "accepted" && !a.outcome && (
                  <>
                    <button className="secondary" onClick={() => recordOutcome(a.action_id, "completed")}>✅ Completed</button>{" "}
                    <button className="secondary" onClick={() => recordOutcome(a.action_id, "not_completed")}>Not done</button>{" "}
                    <button className="secondary" onClick={() => recordOutcome(a.action_id, "no_show")}>No-show</button>
                  </>
                )}
                {a.status && a.status !== "pending" && (a.status !== "accepted" || a.outcome) && (
                  <span className="muted">{a.status}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Render it in `MemberWorkspaceScreen.jsx`**

Add the import: `import NextBestActionsTab from "./workspace-tabs/NextBestActionsTab.jsx";`

Replace:
```jsx
{activeTab === "nba" && <p className="muted">Next Best Actions tab comes in the next task.</p>}
```
with:
```jsx
{activeTab === "nba" && <NextBestActionsTab memberId={memberId} />}
```

- [ ] **Step 3: Verify against the real backend**

Switch to Next Best Actions, click "Get / Refresh Recommendations".
Expected: a violet-dashed card lists real recommendations with priority badges. Click Accept on one — expect it to reload and show "✅ Completed / Not done / No-show" buttons instead of Accept/Reject. Click "✅ Completed" — expect it to show the outcome text. Click Reject on another — expect it to show "rejected" as plain text.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/workspace-tabs/NextBestActionsTab.jsx frontend/src/screens/MemberWorkspaceScreen.jsx
git commit -m "Add Next Best Actions tab"
```

---

## Task 13: Care Gaps tab

**Files:**
- Create: `frontend/src/screens/workspace-tabs/CareGapsTab.jsx`
- Modify: `frontend/src/screens/MemberWorkspaceScreen.jsx` (render `CareGapsTab`)

**Interfaces:**
- Produces: `<CareGapsTab memberId={number} />`.
- Consumes: `useApi()`, `ProvenanceTag`, `Loading`.

Backend endpoint: `GET /api/care-gaps?member_id={id}` -> `{care_gaps: [{gap_type, measure_name, due_date, priority}]}`.

- [ ] **Step 1: Write `frontend/src/screens/workspace-tabs/CareGapsTab.jsx`**

```jsx
import { useEffect, useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

export default function CareGapsTab({ memberId }) {
  const request = useApi();
  const [gaps, setGaps] = useState(null);

  useEffect(() => {
    setGaps(null);
    request(`/care-gaps?member_id=${memberId}`)
      .then((d) => setGaps(d.care_gaps))
      .catch(() => setGaps([]));
  }, [request, memberId]);

  if (gaps === null) return <Loading label="Loading..." />;

  return (
    <div className="card card--system">
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <h3 className="section-label" style={{ margin: 0 }}>Open care gaps</h3>
        <ProvenanceTag kind="system" />
      </div>
      {gaps.length ? (
        gaps.map((g, i) => (
          <div className="action-row" key={i}>
            <div><strong>{g.gap_type}</strong><div className="muted">{g.measure_name} · due {g.due_date}</div></div>
            <span className={`badge ${g.priority}`}>{g.priority}</span>
          </div>
        ))
      ) : (
        <p className="muted">No open care gaps.</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Render it in `MemberWorkspaceScreen.jsx`**

Add the import: `import CareGapsTab from "./workspace-tabs/CareGapsTab.jsx";`

Replace:
```jsx
{activeTab === "caregaps" && <p className="muted">Care Gaps tab comes in the next task.</p>}
```
with:
```jsx
{activeTab === "caregaps" && <CareGapsTab memberId={memberId} />}
```

- [ ] **Step 3: Verify against the real backend**

Switch to Care Gaps for a member with open gaps.
Expected: a teal-solid-bordered "System" card lists real care gaps with due dates and priority badges.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/workspace-tabs/CareGapsTab.jsx frontend/src/screens/MemberWorkspaceScreen.jsx
git commit -m "Add Care Gaps tab"
```

---

## Task 14: Dashboard screen

**Files:**
- Create: `frontend/src/screens/DashboardScreen.jsx`
- Modify: `frontend/src/App.jsx` (render `DashboardScreen`)

**Interfaces:**
- Produces: `<DashboardScreen onSelectMember={fn} />`.
- Consumes: `useApi()`, `ActionRow`, `RiskBadge`, `Loading`.

Backend endpoints: `GET /api/dashboard` -> `{calls_completed, avg_handling_time_seconds, high_risk_members, open_care_gaps, pending_next_best_actions, accepted_next_best_actions, open_escalations, action_completion_rate_pct}`; drill-down data from `GET /api/worklist` (filter `risk_level === "high"`), `GET /api/care-gaps`, `GET /api/next-best-actions?status=pending|accepted`, `GET /api/escalations?status=open`.

Per spec §4, this does NOT add the mockup's fabricated week-over-week deltas or the acceptance-by-type/risk-mix bar charts — those need backend aggregation this plan doesn't add.

- [ ] **Step 1: Write `frontend/src/screens/DashboardScreen.jsx`**

```jsx
import { useEffect, useState } from "react";
import { useApi } from "../hooks/useApi.js";
import ActionRow from "../components/shared/ActionRow.jsx";
import RiskBadge from "../components/shared/RiskBadge.jsx";
import Loading from "../components/shared/Loading.jsx";

export default function DashboardScreen({ onSelectMember }) {
  const request = useApi();
  const [dashboard, setDashboard] = useState(null);
  const [openPanel, setOpenPanel] = useState(null);
  const [panelRows, setPanelRows] = useState(null);

  useEffect(() => {
    request("/dashboard").then(setDashboard).catch(() => {});
  }, [request]);

  async function togglePanel(kind) {
    if (openPanel === kind) {
      setOpenPanel(null);
      setPanelRows(null);
      return;
    }
    setOpenPanel(kind);
    setPanelRows(null);
    if (kind === "high_risk") {
      const d = await request("/worklist");
      setPanelRows(
        d.worklist
          .filter((m) => m.risk_level === "high")
          .map((m) => ({ id: m.member_id, title: `${m.first_name} ${m.last_name}`, subtitle: m.reason, badge: <RiskBadge level="high" score={m.overall_risk_score} /> }))
      );
    } else if (kind === "care_gaps") {
      const d = await request("/care-gaps");
      setPanelRows(d.care_gaps.map((g) => ({ id: g.member_id, title: `${g.first_name} ${g.last_name}`, subtitle: `${g.gap_type} · due ${g.due_date}`, badge: <span className={`badge ${g.priority}`}>{g.priority}</span> })));
    } else if (kind === "pending_actions" || kind === "accepted_actions") {
      const status = kind === "pending_actions" ? "pending" : "accepted";
      const d = await request(`/next-best-actions?status=${status}`);
      setPanelRows(d.actions.map((a) => ({ id: a.member_id, title: `${a.first_name} ${a.last_name}`, subtitle: a.action_type, badge: <span className={`badge ${a.priority}`}>{a.priority}</span> })));
    } else if (kind === "escalations") {
      const d = await request("/escalations?status=open");
      setPanelRows(d.escalations.map((e) => ({ id: e.member_id, title: `${e.first_name} ${e.last_name}`, subtitle: (e.matched_phrases || []).join(", "), badge: <span className="badge high">OPEN</span> })));
    }
  }

  if (!dashboard) return <Loading label="Loading dashboard..." />;

  const tiles = [
    { key: "calls", icon: "📞", value: dashboard.calls_completed, label: "Calls Completed" },
    { key: "high_risk", icon: "⚠️", value: dashboard.high_risk_members, label: "High-Risk Members", clickable: true },
    { key: "care_gaps", icon: "📋", value: dashboard.open_care_gaps, label: "Open Care Gaps", clickable: true },
    { key: "pending_actions", icon: "⏳", value: dashboard.pending_next_best_actions, label: "Pending Actions", clickable: true },
    { key: "accepted_actions", icon: "✅", value: dashboard.accepted_next_best_actions, label: "Accepted Actions", clickable: true },
    { key: "handling_time", icon: "⏱️", value: dashboard.avg_handling_time_seconds ? `${Math.round(dashboard.avg_handling_time_seconds / 60)}m` : "—", label: "Avg Handling Time" },
    { key: "escalations", icon: "🚨", value: dashboard.open_escalations, label: "Open Escalations", clickable: true },
    { key: "completion_rate", icon: "📈", value: dashboard.action_completion_rate_pct != null ? `${dashboard.action_completion_rate_pct}%` : "—", label: "Completion Rate" },
  ];

  return (
    <div>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, marginBottom: 18 }}>Team dashboard</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 20 }}>
        {tiles.map((t) => (
          <div
            key={t.key}
            onClick={t.clickable ? () => togglePanel(t.key) : undefined}
            className="card"
            style={{
              margin: 0, cursor: t.clickable ? "pointer" : "default",
              borderLeft: openPanel === t.key ? "3px solid var(--provenance-system)" : "3px solid var(--hairline-strong)",
            }}
          >
            <div className="muted" style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.03em" }}>{t.icon} {t.label}</div>
            <div className="mono" style={{ fontSize: 28, fontWeight: 500, marginTop: 6 }}>{t.value}</div>
          </div>
        ))}
      </div>
      {openPanel && (
        <div className="card">
          {panelRows === null && <Loading label="Loading details..." />}
          {panelRows !== null && panelRows.length === 0 && <p className="muted">Nothing to show.</p>}
          {panelRows !== null && panelRows.map((r, i) => (
            <ActionRow key={i} title={r.title} subtitle={r.subtitle} badge={r.badge} onClick={() => onSelectMember(r.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Render it from `App.jsx`**

Replace the `activeScreen === "dashboard"` line with:

```jsx
{activeScreen === "dashboard" && <DashboardScreen onSelectMember={selectMember} />}
```

Add the import: `import DashboardScreen from "./screens/DashboardScreen.jsx";`

- [ ] **Step 3: Verify against the real backend**

Switch to Dashboard.
Expected: 8 stat cards with mono numeric values from the real `/api/dashboard` response. Click "High-Risk Members" — expect a panel below listing real high-risk members with their reasons; clicking a name switches to that member's workspace. Click the tile again — panel closes.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/DashboardScreen.jsx frontend/src/App.jsx
git commit -m "Add Dashboard screen with drill-down panels"
```

---

## Task 15: Nurse Profile screen

**Files:**
- Create: `frontend/src/screens/NurseProfileScreen.jsx`
- Modify: `frontend/src/App.jsx` (render `NurseProfileScreen`)

**Interfaces:**
- Produces: `<NurseProfileScreen onSelectMember={fn} />`.
- Consumes: `useApi()`, `useNurse()`, `ActionRow`, `Loading`.

Backend endpoint: `GET /api/nurses/{id}` -> `{nurse_id, name, email, role, team, stats: {calls_total, calls_completed, actions_accepted, actions_rejected, documentation_approved}, recent_calls: [{call_id, member_id, first_name, last_name, call_type, status, scheduled_at}]}`.

- [ ] **Step 1: Write `frontend/src/screens/NurseProfileScreen.jsx`**

```jsx
import { useEffect, useState } from "react";
import { useApi } from "../hooks/useApi.js";
import { useNurse } from "../hooks/NurseContext.jsx";
import ActionRow from "../components/shared/ActionRow.jsx";
import Loading from "../components/shared/Loading.jsx";

export default function NurseProfileScreen({ onSelectMember }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    setProfile(null);
    request(`/nurses/${nurseId}`).then(setProfile).catch(() => setProfile(null));
  }, [request, nurseId]);

  if (!profile) return <Loading label="Loading nurse profile..." />;

  const s = profile.stats;

  return (
    <div className="card">
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <div
          style={{
            width: 38, height: 38, borderRadius: "50%", background: "var(--provenance-ai)", color: "white",
            display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13,
          }}
        >
          {(profile.name || "").split(" ").map((p) => p.charAt(0)).join("").toUpperCase()}
        </div>
        <div>
          <div className="entity-name" style={{ fontSize: 15 }}>{profile.name}</div>
          <div className="muted">{profile.role}{profile.team ? ` · ${profile.team}` : ""}</div>
        </div>
      </div>
      <p className="muted">{profile.email}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6 }}>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.calls_total}</div><div className="muted">Calls Handled</div></div>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.calls_completed}</div><div className="muted">Calls Completed</div></div>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.actions_accepted}</div><div className="muted">Actions Accepted</div></div>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.actions_rejected}</div><div className="muted">Actions Rejected</div></div>
        <div style={{ gridColumn: "1 / -1" }}><div className="mono" style={{ fontSize: 15 }}>{s.documentation_approved}</div><div className="muted">Documentation Approved</div></div>
      </div>
      <h3 className="section-label" style={{ marginTop: 14 }}>Recent Calls</h3>
      {(profile.recent_calls || []).length ? (
        profile.recent_calls.map((c) => (
          <ActionRow
            key={c.call_id}
            title={`${c.first_name} ${c.last_name}`}
            subtitle={`${c.call_type || "Call"} · ${c.scheduled_at ? String(c.scheduled_at).slice(0, 10) : "unscheduled"}`}
            badge={<span className={`badge ${c.status === "completed" ? "low" : "medium"}`}>{c.status}</span>}
            onClick={() => onSelectMember(c.member_id)}
          />
        ))
      ) : (
        <p className="muted">No calls yet.</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Render it from `App.jsx`**

Replace the `activeScreen === "nurseProfile"` line with:

```jsx
{activeScreen === "nurseProfile" && <NurseProfileScreen onSelectMember={selectMember} />}
```

Add the import: `import NurseProfileScreen from "./screens/NurseProfileScreen.jsx";`

- [ ] **Step 3: Verify against the real backend**

Switch to Nurse Profile. Switch the nurse dropdown in the header to a different nurse.
Expected: the violet avatar, serif name, stats grid (mono numbers), and recent-calls list all update to match the newly selected nurse. Clicking a recent-call row jumps to that member's workspace.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/NurseProfileScreen.jsx frontend/src/App.jsx
git commit -m "Add Nurse Profile screen"
```

---

## Task 16: FHIR Sync screen

**Files:**
- Create: `frontend/src/screens/FhirSyncScreen.jsx`
- Modify: `frontend/src/App.jsx` (render `FhirSyncScreen`)

**Interfaces:**
- Produces: `<FhirSyncScreen />`.
- Consumes: `useApi()`.

Backend endpoints: `GET /api/fhir/search?name={name}` -> `{candidates: [{external_id, name, gender, birth_date}]}`; `POST /api/fhir/sync/{external_id}` -> `{member_id, risk_level, ...}`.

- [ ] **Step 1: Write `frontend/src/screens/FhirSyncScreen.jsx`**

```jsx
import { useState } from "react";
import { useApi } from "../hooks/useApi.js";
import Loading from "../components/shared/Loading.jsx";

export default function FhirSyncScreen() {
  const request = useApi();
  const [name, setName] = useState("");
  const [state, setState] = useState({ status: "idle" });
  const [importing, setImporting] = useState({});
  const [imported, setImported] = useState({});

  async function search() {
    if (!name.trim()) {
      setState({ status: "error", message: "Enter a name to search." });
      return;
    }
    setState({ status: "loading" });
    try {
      const data = await request(`/fhir/search?name=${encodeURIComponent(name.trim())}`);
      setState({ status: "done", candidates: data.candidates });
    } catch (e) {
      setState({ status: "error", message: e.message });
    }
  }

  async function importPatient(externalId) {
    setImporting((prev) => ({ ...prev, [externalId]: true }));
    try {
      const result = await request(`/fhir/sync/${externalId}`, { method: "POST" });
      setImported((prev) => ({ ...prev, [externalId]: result }));
    } catch (e) {
      setImported((prev) => ({ ...prev, [externalId]: { error: e.message } }));
    } finally {
      setImporting((prev) => ({ ...prev, [externalId]: false }));
    }
  }

  return (
    <div className="card">
      <h2 style={{ textTransform: "none", fontSize: 15, marginBottom: 4 }}>🔗 Sync from FHIR Server</h2>
      <p className="muted" style={{ marginTop: 0 }}>Live search against a public FHIR R4 test server (synthetic patients only).</p>
      <input
        placeholder="Patient name (e.g. Smith)" value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && search()}
      />
      <button onClick={search}>Search</button>
      {state.status === "loading" && <Loading label="Searching live FHIR server..." />}
      {state.status === "error" && <p className="muted">{state.message}</p>}
      {state.status === "done" && state.candidates.length === 0 && <p className="muted">No matches on the server.</p>}
      {state.status === "done" && state.candidates.map((c) => {
        const result = imported[c.external_id];
        return (
          <div className="action-row" key={c.external_id}>
            {result && !result.error ? (
              <p className="muted">✅ Imported (member_id {result.member_id}, {result.risk_level} risk).</p>
            ) : (
              <>
                <div>
                  <strong>{c.name}</strong>
                  <div className="muted">{c.gender || "unknown"} · DOB {c.birth_date || "unknown"}</div>
                  {result?.error ? <div className="error-text">{result.error}</div> : null}
                </div>
                <button disabled={importing[c.external_id]} onClick={() => importPatient(c.external_id)}>
                  {importing[c.external_id] ? "Importing..." : result?.error ? "Retry" : "Import"}
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Render it from `App.jsx`**

Replace the `activeScreen === "fhirSync"` line with:

```jsx
{activeScreen === "fhirSync" && <FhirSyncScreen />}
```

Add the import: `import FhirSyncScreen from "./screens/FhirSyncScreen.jsx";`

- [ ] **Step 3: Verify against the real backend**

Switch to FHIR Sync, search a common surname (e.g. "Smith").
Expected: real candidates from the live SMART Health IT sandbox appear with Import buttons. Click Import on one — expect "Importing..." then a success message with the real new `member_id`. Switch to Worklist — expect the newly imported member to appear.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/screens/FhirSyncScreen.jsx frontend/src/App.jsx
git commit -m "Add FHIR Sync screen"
```

---

## Task 17: Deploy to Render

**Files:**
- Modify: `render.yaml`

**Interfaces:**
- Consumes: the built `frontend/dist/` directory from Task 1's build config (unchanged since).

- [ ] **Step 1: Update the frontend service config in `render.yaml`**

Change:
```yaml
  - type: web
    name: poc-app-frontend
    runtime: static
    rootDir: frontend
    buildCommand: "true"
    staticPublishPath: .
```
to:
```yaml
  - type: web
    name: poc-app-frontend
    runtime: static
    rootDir: frontend
    buildCommand: "npm install && npm run build"
    staticPublishPath: dist
```

- [ ] **Step 2: Verify the build one more time locally**

Run: `cd frontend && npm run build`
Expected: exits 0, `frontend/dist/index.html` and `frontend/dist/assets/*.js` exist.

- [ ] **Step 3: Commit and push**

```bash
git add render.yaml
git commit -m "Point Render's frontend static site at the Vite build output"
git push
```

- [ ] **Step 4: Verify the live deploy**

After Render finishes redeploying `poc-app-frontend` (check via `curl -s -o /dev/null -w "%{http_code}" https://poc-app-frontend.onrender.com` until it returns 200, or watch the Render dashboard), open `https://poc-app-frontend.onrender.com` in a browser. Sign in with the real demo credentials and click through all 5 screens end-to-end: Worklist → Start call on a member → all 6 Member workspace tabs → Dashboard → drill into a tile → Nurse Profile → switch nurse → FHIR Sync → search and import a patient.

---

## Self-Review Notes

**Spec coverage:** §3 backend-unchanged (no task touches `backend/`) ✓. §4 screen architecture, all 5 screens + escalation banner + collapsible-cards-dropped (Tasks 5–7, 14–16; no collapse/toggle code was written anywhere) ✓. §5 visual design system, tokens.css has every named color/type value from the spec verbatim (Task 2) ✓. §6 component structure, every file in the spec's tree exists in a task (Tasks 1–16) ✓. §7 auth handling, sessionStorage key `authHeader`, 401→logout (Task 3) ✓. §8 deployment, exact `buildCommand`/`staticPublishPath` change (Task 17) ✓. §9 migration approach, old `index.html` removed in Task 1 Step 1, not kept side-by-side ✓. §10 open risk about sequencing screen-by-screen — reflected in the 17-task ordering (infra first, then one screen/tab per task) ✓.

**Placeholder scan:** no "TBD"/"add error handling"/"similar to Task N" found — every step has complete, runnable code.

**Type consistency fix applied during review:** `ProfileTab.jsx`'s first draft referenced `member.demographics.member_id`, which doesn't exist in the backend's `get_member_context()` response (confirmed against `backend/main.py:185-211` — demographics has no `member_id` field). Task 8 Step 3 corrects this by threading `memberId` down as an explicit prop instead, and this is the prop name used consistently by every subsequent tab (Tasks 9–13 all take `memberId` directly, not `member.demographics.member_id`).

**Other consistency checks:** `useApi()` return signature (`async (path, opts) => data`) is identical in every consuming task. `useNurse()`'s `{nurseId, setNurseId}` shape is identical everywhere it's used (Header, ProfileTab, CallPrepTab, DocumentationTab, NextBestActionsTab, EscalationBanner, NurseProfileScreen). `ProvenanceTag`'s `kind` prop values (`"ai"|"system"|"approved"`) match the CSS class suffixes in `index.css` (`.card--ai`/`.card--system`/`.card--approved`, `.provenance-tag--ai`/etc.) in every task that uses them.
