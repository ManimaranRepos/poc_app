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
      setState({ status: "error", message: e.message || "Search failed. Try again." });
    }
  }

  async function importPatient(externalId) {
    setImporting((prev) => ({ ...prev, [externalId]: true }));
    try {
      const result = await request(`/fhir/sync/${externalId}`, { method: "POST" });
      setImported((prev) => ({ ...prev, [externalId]: result }));
    } catch (e) {
      setImported((prev) => ({ ...prev, [externalId]: { error: e.message || "Import failed. Try again." } }));
    } finally {
      setImporting((prev) => ({ ...prev, [externalId]: false }));
    }
  }

  return (
    <div className="card">
      <h2 style={{ textTransform: "none", fontSize: 15, marginBottom: 4 }}>🔗 Sync from FHIR Server</h2>
      <p className="muted" style={{ marginTop: 0 }}>Live search against a public FHIR R4 test server (synthetic patients only).</p>
      <input
        placeholder="Patient name (e.g. Smith)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && search()}
      />
      <button disabled={state.status === "loading"} onClick={search}>
        {state.status === "loading" ? "Searching..." : "Search"}
      </button>
      {state.status === "loading" && <Loading label="Searching live FHIR server..." />}
      {state.status === "error" && <p className="error-text">{state.message}</p>}
      {state.status === "done" && state.candidates.length === 0 && <p className="muted">No matches on the server.</p>}
      {state.status === "done" && state.candidates.map((c) => {
        const result = imported[c.external_id];
        return (
          <div className="action-row" key={c.external_id}>
            {result && !result.error ? (
              <p className="muted">
                ✅ Imported (member_id {result.member_id}, {result.risk_level} risk).
              </p>
            ) : (
              <>
                <div>
                  <strong className="entity-name">{c.name}</strong>
                  <div className="muted">{c.gender || "unknown"} · DOB {c.birth_date || "unknown"}</div>
                  {result?.error ? <div className="error-text">{result.error}</div> : null}
                </div>
                <button disabled={Boolean(importing[c.external_id])} onClick={() => importPatient(c.external_id)}>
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
