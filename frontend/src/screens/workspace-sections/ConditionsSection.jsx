import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";

// Sensitive-condition masking: behavioral health/substance-use conditions are
// hidden by default; revealing one is an explicit, audit-logged action
// (POST /conditions/{id}/reveal). This is a real privacy gate, not decorative.
export default function ConditionsSection({ member, revealedConditions, onReveal }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const conditions = member.conditions || [];
  const [revealError, setRevealError] = useState("");

  async function reveal(conditionId) {
    setRevealError("");
    try {
      await request(`/conditions/${conditionId}/reveal`, {
        method: "POST",
        body: JSON.stringify({ nurse_id: nurseId }),
      });
      onReveal(conditionId);
    } catch (e) {
      setRevealError("Could not reveal that condition. Try again.");
    }
  }

  return (
    <section>
      <div className="section-block-header">
        <h2>Conditions</h2>
        <ProvenanceTag kind="system" />
      </div>
      <div className="card card--system">
        {revealError ? <p className="error-text">{revealError}</p> : null}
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
      </div>
    </section>
  );
}
