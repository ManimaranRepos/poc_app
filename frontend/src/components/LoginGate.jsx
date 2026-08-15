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
