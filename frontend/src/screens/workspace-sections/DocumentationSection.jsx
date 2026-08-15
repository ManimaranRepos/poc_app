import { useState, useEffect } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

export default function DocumentationSection({ currentCallId, currentDocId, onDocCreated, prefillTranscript }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [transcript, setTranscript] = useState("");

  // "Copy to transcript" from the Call Prep section's live notes bumps
  // prefillTranscript.version — sync it in without clobbering manual edits
  // the nurse makes afterward (only fires on an actual copy action).
  useEffect(() => {
    if (prefillTranscript && prefillTranscript.version > 0) {
      setTranscript(prefillTranscript.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillTranscript?.version]);
  const [state, setState] = useState({ status: "idle" });
  const [soap, setSoap] = useState({ s: "", o: "", a: "", p: "" });
  const [provenance, setProvenance] = useState("ai");
  const [approveStatus, setApproveStatus] = useState("");
  const [approveError, setApproveError] = useState("");
  const [approving, setApproving] = useState(false);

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
    setApproving(true);
    setApproveError("");
    try {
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
    } catch (e) {
      setApproveError("Could not save this approval. Try again.");
    } finally {
      setApproving(false);
    }
  }

  return (
    <section>
      <div className="section-block-header">
        <h2>Documentation</h2>
        {state.status === "done" ? <ProvenanceTag kind={provenance} /> : null}
      </div>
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
          <h3 className="section-label">Subjective</h3>
          <textarea value={soap.s} onChange={(e) => setSoap({ ...soap, s: e.target.value })} />
          <h3 className="section-label">Objective</h3>
          <textarea value={soap.o} onChange={(e) => setSoap({ ...soap, o: e.target.value })} />
          <h3 className="section-label">Assessment</h3>
          <textarea value={soap.a} onChange={(e) => setSoap({ ...soap, a: e.target.value })} />
          <h3 className="section-label">Plan</h3>
          <textarea value={soap.p} onChange={(e) => setSoap({ ...soap, p: e.target.value })} />
          <button onClick={approve} disabled={approving}>✅ Approve & Save (Nurse Review)</button>
          {approveError ? <p className="error-text">{approveError}</p> : null}
          <p className="muted">{approveStatus}</p>
        </div>
      )}
    </section>
  );
}
