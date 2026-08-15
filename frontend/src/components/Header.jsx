import { useEffect, useState } from "react";
import { useApi } from "../hooks/useApi.js";
import { useAuth } from "../hooks/AuthContext.jsx";
import { useNurse } from "../hooks/NurseContext.jsx";

export default function Header({ onOpenNurseProfile, onOpenFhirSync }) {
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
        <h1 style={{ fontSize: 18, fontWeight: 500, fontFamily: "var(--font-display)", fontStyle: "italic" }}>Care Console</h1>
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
        <button
          type="button"
          className="secondary"
          aria-label="Nurse profile"
          title="Nurse profile"
          onClick={onOpenNurseProfile}
          style={{ padding: "7px 10px", fontSize: 14, lineHeight: 1 }}
        >
          👤
        </button>
        <button
          type="button"
          className="secondary"
          aria-label="FHIR sync"
          title="FHIR sync"
          onClick={onOpenFhirSync}
          style={{ padding: "7px 10px", fontSize: 14, lineHeight: 1 }}
        >
          🔗
        </button>
        <button className="secondary" onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}
