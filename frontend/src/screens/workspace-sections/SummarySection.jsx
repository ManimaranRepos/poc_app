import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import Loading from "../../components/shared/Loading.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";

export default function SummarySection({ memberId }) {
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
    <section>
      <div className="section-block-header">
        <h2>AI summary</h2>
        {state.status === "done" ? <ProvenanceTag kind="ai" /> : null}
      </div>
      <button onClick={generate} disabled={state.status === "loading"}>✨ Generate AI Summary</button>
      {state.status === "loading" && <Loading label="Calling LLM for summary..." />}
      {state.status === "error" && (
        <p className="muted">Could not generate summary. Check GROQ_API_KEY is set on the backend. ({state.message})</p>
      )}
      {state.status === "done" && (
        <div className="card card--ai" style={{ marginTop: 12 }}>
          <p className="body-text"><strong>{state.summary.headline_risk_reason}</strong></p>
          <p className="muted"><strong>Key conditions:</strong> {(state.summary.key_conditions || []).join(", ")}</p>
          <p className="muted"><strong>Recent events:</strong> {(state.summary.recent_events || []).join(", ")}</p>
          <p className="muted"><strong>Medication flags:</strong> {(state.summary.medication_flags || []).join(", ")}</p>
          <p className="muted"><strong>Open care gaps:</strong> {(state.summary.open_care_gaps || []).join(", ")}</p>
          <p className="muted"><strong>Suggested call focus:</strong> {state.summary.suggested_call_focus}</p>
        </div>
      )}
    </section>
  );
}
