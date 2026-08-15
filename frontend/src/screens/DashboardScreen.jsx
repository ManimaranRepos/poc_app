import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import ActionRow from "../components/shared/ActionRow.jsx";
import RiskBadge from "../components/shared/RiskBadge.jsx";
import Loading from "../components/shared/Loading.jsx";

export default function DashboardScreen({ onSelectMember }) {
  const request = useApi();
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState(null);
  const [openPanel, setOpenPanel] = useState(null);
  const [panelRows, setPanelRows] = useState(null);
  const [panelError, setPanelError] = useState(null);

  const load = useCallback(() => {
    setDashboard(null);
    setError(null);
    request("/dashboard")
      .then(setDashboard)
      .catch((e) => setError(e.message));
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  async function loadPanel(kind) {
    setPanelRows(null);
    setPanelError(null);
    try {
      if (kind === "high_risk") {
        const d = await request("/worklist");
        setPanelRows(
          d.worklist
            .filter((m) => m.risk_level === "high")
            .map((m) => ({ id: m.member_id, title: <span className="entity-name">{m.first_name} {m.last_name}</span>, subtitle: m.reason, badge: <RiskBadge level="high" score={m.overall_risk_score} /> }))
        );
      } else if (kind === "care_gaps") {
        const d = await request("/care-gaps");
        setPanelRows(d.care_gaps.map((g) => ({ id: g.member_id, title: <span className="entity-name">{g.first_name} {g.last_name}</span>, subtitle: `${g.gap_type} · due ${g.due_date}`, badge: <span className={`badge ${g.priority}`}>{g.priority}</span> })));
      } else if (kind === "pending_actions" || kind === "accepted_actions") {
        const status = kind === "pending_actions" ? "pending" : "accepted";
        const d = await request(`/next-best-actions?status=${status}`);
        setPanelRows(d.actions.map((a) => ({ id: a.member_id, title: <span className="entity-name">{a.first_name} {a.last_name}</span>, subtitle: a.action_type, badge: <span className={`badge ${a.priority}`}>{a.priority}</span> })));
      } else if (kind === "escalations") {
        const d = await request("/escalations?status=open");
        setPanelRows(d.escalations.map((e) => ({ id: e.member_id, title: <span className="entity-name">{e.first_name} {e.last_name}</span>, subtitle: (e.matched_phrases || []).join(", "), badge: <span className="badge high">OPEN</span> })));
      }
    } catch (e) {
      setPanelRows([]);
      setPanelError(e.message || "Could not load details.");
    }
  }

  function togglePanel(kind) {
    if (openPanel === kind) {
      setOpenPanel(null);
      setPanelRows(null);
      setPanelError(null);
      return;
    }
    setOpenPanel(kind);
    loadPanel(kind);
  }

  if (error) {
    return (
      <div>
        <p className="error-text">Could not load the dashboard. ({error})</p>
        <button className="secondary" onClick={load}>Retry</button>
      </div>
    );
  }

  if (dashboard === null) return <Loading label="Loading dashboard..." />;

  const tiles = [
    { key: "calls", icon: "📞", value: dashboard.calls_completed, label: "Calls Completed" },
    { key: "high_risk", icon: "⚠️", value: dashboard.high_risk_members, label: "High-Risk Members", clickable: true },
    { key: "care_gaps", icon: "📋", value: dashboard.open_care_gaps, label: "Open Care Gaps", clickable: true },
    { key: "pending_actions", icon: "⏳", value: dashboard.pending_next_best_actions, label: "Pending Actions", clickable: true },
    { key: "accepted_actions", icon: "✅", value: dashboard.accepted_next_best_actions, label: "Accepted Actions", clickable: true },
    { key: "handling_time", icon: "⏱️", value: dashboard.avg_handling_time_seconds ? `${Math.round(dashboard.avg_handling_time_seconds / 60)}m` : "—", label: "Avg Handling Time" },
    { key: "escalations", icon: "🚨", value: dashboard.open_escalations, label: "Open Escalations", clickable: true },
    { key: "completion_rate", icon: "📈", value: dashboard.action_completion_rate_pct != null ? `${dashboard.action_completion_rate_pct}%` : "—", label: "Completion Rate" },
  ];

  return (
    <div>
      <h1 style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontWeight: 500, fontSize: 22, marginBottom: 18 }}>Team dashboard</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 20 }}>
        {tiles.map((t) => (
          <div
            key={t.key}
            onClick={t.clickable ? () => togglePanel(t.key) : undefined}
            className={`card dashboard-tile${t.clickable ? " clickable" : ""}`}
            style={{
              margin: 0, padding: "16px 18px",
              borderLeft: openPanel === t.key ? "3px solid var(--provenance-system)" : "3px solid var(--hairline-strong)",
            }}
          >
            <div className="muted" style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.03em" }}>{t.icon} {t.label}</div>
            <div className="mono" style={{ fontSize: 28, fontWeight: 500, marginTop: 6 }}>{t.value}</div>
          </div>
        ))}
      </div>
      {openPanel && (
        <div className="card">
          {panelRows === null && <Loading label="Loading details..." />}
          {panelError && (
            <div>
              <p className="error-text">{panelError}</p>
              <button className="secondary" onClick={() => loadPanel(openPanel)}>Retry</button>
            </div>
          )}
          {panelRows !== null && !panelError && panelRows.length === 0 && <p className="muted">Nothing to show.</p>}
          {panelRows !== null && !panelError && panelRows.map((r, i) => (
            <ActionRow key={i} title={r.title} subtitle={r.subtitle} badge={r.badge} onClick={() => onSelectMember(r.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
