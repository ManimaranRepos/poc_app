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
