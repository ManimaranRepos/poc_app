import { useEffect, useState, useCallback } from "react";
import { useApi } from "../../hooks/useApi.js";
import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";
import Loading from "../../components/shared/Loading.jsx";

export default function CareGapsTab({ memberId }) {
  const request = useApi();
  const [gaps, setGaps] = useState(null);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(() => {
    setGaps(null);
    setLoadError("");
    request(`/care-gaps?member_id=${memberId}`)
      .then((d) => setGaps(d.care_gaps || []))
      .catch(() => {
        setGaps([]);
        setLoadError("Could not load care gaps. Try again.");
      });
  }, [request, memberId]);

  useEffect(() => {
    load();
  }, [load]);

  if (gaps === null) return <Loading label="Loading..." />;

  return (
    <div className="card card--system">
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <h3 className="section-label" style={{ margin: 0 }}>Open care gaps</h3>
        <ProvenanceTag kind="system" />
      </div>
      {loadError ? (
        <div>
          <p className="error-text">{loadError}</p>
          <button className="secondary" onClick={load}>Retry</button>
        </div>
      ) : gaps.length ? (
        gaps.map((g, i) => (
          <div className="action-row" key={i}>
            <div><strong>{g.gap_type}</strong><div className="muted">{g.measure_name} · due {g.due_date}</div></div>
            <span className={`badge ${g.priority}`}>{g.priority}</span>
          </div>
        ))
      ) : (
        <p className="muted">No open care gaps.</p>
      )}
    </div>
  );
}
