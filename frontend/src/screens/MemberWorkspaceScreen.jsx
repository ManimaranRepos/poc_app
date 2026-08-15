import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import Loading from "../components/shared/Loading.jsx";
import ProfileTab from "./workspace-tabs/ProfileTab.jsx";
import SummaryTab from "./workspace-tabs/SummaryTab.jsx";
import CallPrepTab from "./workspace-tabs/CallPrepTab.jsx";
import DocumentationTab from "./workspace-tabs/DocumentationTab.jsx";
import NextBestActionsTab from "./workspace-tabs/NextBestActionsTab.jsx";
import CareGapsTab from "./workspace-tabs/CareGapsTab.jsx";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "summary", label: "Summary" },
  { id: "callprep", label: "Call Prep" },
  { id: "documentation", label: "Documentation" },
  { id: "nba", label: "Next Best Actions" },
  { id: "caregaps", label: "Care Gaps" },
];

export default function MemberWorkspaceScreen({ memberId }) {
  const request = useApi();
  const [member, setMember] = useState(null);
  const [memberError, setMemberError] = useState("");
  const [activeTab, setActiveTab] = useState("profile");
  const [currentCallId, setCurrentCallId] = useState(null);
  const [currentDocId, setCurrentDocId] = useState(null);
  const [revealedConditions, setRevealedConditions] = useState(new Set());

  const loadMember = useCallback(() => {
    if (!memberId) return;
    setMemberError("");
    request(`/members/${memberId}`)
      .then(setMember)
      .catch(() => {
        setMember(null);
        setMemberError("Could not load this member's profile. Try again.");
      });
  }, [request, memberId]);

  useEffect(() => {
    setActiveTab("profile");
    setCurrentCallId(null);
    setCurrentDocId(null);
    setRevealedConditions(new Set());
    setMember(null);
    setMemberError("");
    loadMember();
  }, [memberId, loadMember]);

  function onReveal(conditionId) {
    setRevealedConditions((prev) => new Set(prev).add(conditionId));
  }

  if (!memberId) return <p className="muted">Select a member from the Worklist to get started.</p>;
  if (memberError) {
    return (
      <div>
        <p className="error-text">{memberError}</p>
        <button className="secondary" onClick={loadMember}>Retry</button>
      </div>
    );
  }
  if (!member) return <Loading label="Loading member profile..." />;

  const d = member.demographics;

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
        <h1 className="entity-name" style={{ fontSize: 24 }}>
          {d.first_name} {d.last_name}{" "}
          <span className="badge low" style={{ fontFamily: "var(--font-ui)" }}>{d.plan_type}</span>
          {d.source_system === "fhir_sync" ? (
            <span className="badge low" style={{ fontFamily: "var(--font-ui)" }}>🔗 Synced from FHIR</span>
          ) : null}
        </h1>
      </div>
      <p className="muted">
        Programs: {(d.enrolled_programs || []).join(", ") || "None"} · Language: {d.language_preference}
      </p>

      <div style={{ display: "flex", gap: 2, borderBottom: "1px solid var(--hairline)", margin: "14px 0 16px", overflowX: "auto" }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              background: "transparent", color: activeTab === t.id ? "var(--ink)" : "var(--ink-soft)",
              borderBottom: activeTab === t.id ? "2px solid var(--provenance-system)" : "2px solid transparent",
              borderRadius: 0, padding: "9px 13px", fontSize: 12.5, fontWeight: 600, cursor: "pointer",
              whiteSpace: "nowrap", flex: "none",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "profile" && (
        <ProfileTab
          memberId={memberId}
          member={member}
          onMemberReload={loadMember}
          revealedConditions={revealedConditions}
          onReveal={onReveal}
        />
      )}
      {activeTab === "summary" && <SummaryTab memberId={memberId} />}
      {activeTab === "callprep" && (
        <CallPrepTab memberId={memberId} member={member} currentCallId={currentCallId} onCallCreated={setCurrentCallId} />
      )}
      {activeTab === "documentation" && (
        <DocumentationTab currentCallId={currentCallId} currentDocId={currentDocId} onDocCreated={setCurrentDocId} />
      )}
      {activeTab === "nba" && <NextBestActionsTab memberId={memberId} />}
      {activeTab === "caregaps" && <CareGapsTab memberId={memberId} />}
    </div>
  );
}
