import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import { useNurse } from "../hooks/NurseContext.jsx";
import ActionRow from "../components/shared/ActionRow.jsx";
import Loading from "../components/shared/Loading.jsx";

export default function NurseProfileScreen({ onSelectMember }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setProfile(null);
    setError(null);
    request(`/nurses/${nurseId}`)
      .then(setProfile)
      .catch((e) => setError(e.message));
  }, [request, nurseId]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div>
        <p className="error-text">Could not load the nurse profile. ({error})</p>
        <button className="secondary" onClick={load}>Retry</button>
      </div>
    );
  }

  if (!profile) return <Loading label="Loading nurse profile..." />;

  const s = profile.stats;

  return (
    <div className="card">
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <div
          style={{
            width: 38, height: 38, borderRadius: "50%", background: "var(--provenance-ai)", color: "white",
            display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13,
          }}
        >
          {(profile.name || "").split(" ").map((p) => p.charAt(0)).join("").toUpperCase()}
        </div>
        <div>
          <div className="entity-name" style={{ fontSize: 15 }}>{profile.name}</div>
          <div className="muted">{profile.role}{profile.team ? ` · ${profile.team}` : ""}</div>
        </div>
      </div>
      <p className="muted">{profile.email}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6 }}>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.calls_total}</div><div className="muted">Calls Handled</div></div>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.calls_completed}</div><div className="muted">Calls Completed</div></div>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.actions_accepted}</div><div className="muted">Actions Accepted</div></div>
        <div><div className="mono" style={{ fontSize: 15 }}>{s.actions_rejected}</div><div className="muted">Actions Rejected</div></div>
        <div style={{ gridColumn: "1 / -1" }}><div className="mono" style={{ fontSize: 15 }}>{s.documentation_approved}</div><div className="muted">Documentation Approved</div></div>
      </div>
      <h3 className="section-label" style={{ marginTop: 14 }}>Recent Calls</h3>
      {(profile.recent_calls || []).length ? (
        profile.recent_calls.map((c) => (
          <ActionRow
            key={c.call_id}
            title={<span className="entity-name">{c.first_name} {c.last_name}</span>}
            subtitle={`${c.call_type || "Call"} · ${c.scheduled_at ? String(c.scheduled_at).slice(0, 10) : "unscheduled"}`}
            badge={<span className={`badge ${c.status === "completed" ? "low" : "medium"}`}>{c.status}</span>}
            onClick={() => onSelectMember(c.member_id)}
          />
        ))
      ) : (
        <p className="muted">No calls yet.</p>
      )}
    </div>
  );
}
