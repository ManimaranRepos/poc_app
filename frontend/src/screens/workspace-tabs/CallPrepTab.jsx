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
