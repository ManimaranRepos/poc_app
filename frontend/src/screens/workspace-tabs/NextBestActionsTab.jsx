import { useEffect, useState, useCallback } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

export default function NextBestActionsTab({ memberId }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [actions, setActions] = useState(null);
  const [loadingLabel, setLoadingLabel] = useState("Loading recommendations...");
  const [loadError, setLoadError] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const [busyIds, setBusyIds] = useState(new Set());
  const [actionErrors, setActionErrors] = useState({});

  const loadExisting = useCallback(async () => {
    setLoadingLabel("Loading recommendations...");
    setLoadError("");
    setActions(null);
    try {
      const data = await request(`/members/${memberId}/next-best-actions`);
      setActions(data.actions || []);
    } catch (e) {
      setActions([]);
      setLoadError("Could not load recommendations. Try again.");
    }
  }, [request, memberId]);

  useEffect(() => {
    loadExisting();
  }, [loadExisting]);

  async function regenerate() {
    setRegenerating(true);
    setLoadError("");
    setLoadingLabel("Generating recommendations...");
    const previous = actions;
    setActions(null);
    try {
      const data = await request(`/members/${memberId}/next-best-actions`, { method: "POST" });
      setActions(data.actions || []);
    } catch (e) {
      setActions(previous ?? []);
      setLoadError("Could not generate recommendations. Try again.");
    } finally {
      setRegenerating(false);
    }
  }

  function markBusy(actionId, busy) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(actionId);
      else next.delete(actionId);
      return next;
    });
  }

  async function resolve(actionId, status) {
    setActionErrors((prev) => ({ ...prev, [actionId]: "" }));
    markBusy(actionId, true);
    try {
      await request(`/next-best-actions/${actionId}`, {
        method: "PUT",
        body: JSON.stringify({ status, nurse_id: nurseId }),
      });
      markBusy(actionId, false);
      await loadExisting();
    } catch (e) {
      markBusy(actionId, false);
      setActionErrors((prev) => ({ ...prev, [actionId]: "Could not update this action. Try again." }));
    }
  }

  async function recordOutcome(actionId, outcome) {
    setActionErrors((prev) => ({ ...prev, [actionId]: "" }));
    markBusy(actionId, true);
    try {
      await request(`/next-best-actions/${actionId}/outcome`, {
        method: "PUT",
        body: JSON.stringify({ outcome, nurse_id: nurseId }),
      });
      markBusy(actionId, false);
      await loadExisting();
    } catch (e) {
      markBusy(actionId, false);
      setActionErrors((prev) => ({ ...prev, [actionId]: "Could not record that outcome. Try again." }));
    }
  }

  return (
    <div>
      <button onClick={regenerate} disabled={regenerating}>🎯 Get / Refresh Recommendations</button>
      {loadError ? <p className="error-text">{loadError}</p> : null}
      {actions === null && <Loading label={loadingLabel} />}
      {actions !== null && actions.length === 0 && (
        <p className="muted">No recommendations yet. Click the button to generate.</p>
      )}
      {actions !== null && actions.length > 0 && (
        <div className="card card--ai" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <h3 className="section-label" style={{ margin: 0 }}>Next best actions</h3>
            <ProvenanceTag kind="ai" />
          </div>
          {actions.map((a) => {
            const busy = busyIds.has(a.action_id);
            return (
              <div className="action-row" key={a.action_id}>
                <div>
                  <strong>{a.action_type}</strong> <span className={`badge ${a.priority}`}>{a.priority}</span>
                  <div className="muted">{a.reasoning || a.description || ""}</div>
                  {a.status === "accepted" && a.outcome ? (
                    <div className="muted">
                      Outcome: <strong>{a.outcome.replace(/_/g, " ")}</strong>{a.outcome_notes ? ` — ${a.outcome_notes}` : ""}
                    </div>
                  ) : null}
                  {actionErrors[a.action_id] ? <p className="error-text">{actionErrors[a.action_id]}</p> : null}
                </div>
                <div>
                  {(!a.status || a.status === "pending") && (
                    <>
                      <button onClick={() => resolve(a.action_id, "accepted")} disabled={busy}>Accept</button>{" "}
                      <button className="reject" onClick={() => resolve(a.action_id, "rejected")} disabled={busy}>Reject</button>
                    </>
                  )}
                  {a.status === "accepted" && !a.outcome && (
                    <>
                      <button className="secondary" onClick={() => recordOutcome(a.action_id, "completed")} disabled={busy}>✅ Completed</button>{" "}
                      <button className="secondary" onClick={() => recordOutcome(a.action_id, "not_completed")} disabled={busy}>Not done</button>{" "}
                      <button className="secondary" onClick={() => recordOutcome(a.action_id, "no_show")} disabled={busy}>No-show</button>
                    </>
                  )}
                  {a.status && a.status !== "pending" && (a.status !== "accepted" || a.outcome) && (
                    <span className="muted">{a.status}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
