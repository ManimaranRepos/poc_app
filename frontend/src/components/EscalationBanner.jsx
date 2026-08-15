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
