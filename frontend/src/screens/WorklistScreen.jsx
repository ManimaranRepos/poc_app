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
        <h1 style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontWeight: 500, fontSize: 22 }}>Today's outreach</h1>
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
