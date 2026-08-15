import { useEffect, useState, useCallback } from "react";
import { useApi } from "../hooks/useApi.js";
import Loading from "../components/shared/Loading.jsx";
import RiskBadge from "../components/shared/RiskBadge.jsx";
import SummarySection from "./workspace-sections/SummarySection.jsx";
import CallPrepSection from "./workspace-sections/CallPrepSection.jsx";
import DocumentationSection from "./workspace-sections/DocumentationSection.jsx";
import NextBestActionsSection from "./workspace-sections/NextBestActionsSection.jsx";
import ProfileSection from "./workspace-sections/ProfileSection.jsx";
import CareGapsSection from "./workspace-sections/CareGapsSection.jsx";
import MedicationsSection from "./workspace-sections/MedicationsSection.jsx";
import ConditionsSection from "./workspace-sections/ConditionsSection.jsx";

// One continuous scrolling page per member (no sub-tabs). All sections mount
// together and stay mounted for the whole visit, which is what fixes the old
// bug: switching between sub-tabs used to unmount/remount components and
// silently discard in-progress nurse edits (SOAP text, generated call prep).
// The workspace-main/workspace-side columns are keyed on memberId so a fresh
// member visit still gets fresh section state, without any unmounting while
// the nurse works within a single member's visit.
export default function MemberWorkspaceScreen({ memberId }) {
  const request = useApi();
  const [member, setMember] = useState(null);
  const [memberError, setMemberError] = useState("");
  const [currentCallId, setCurrentCallId] = useState(null);
  const [currentDocId, setCurrentDocId] = useState(null);
  const [revealedConditions, setRevealedConditions] = useState(new Set());
  const [transcriptPrefill, setTranscriptPrefill] = useState({ text: "", version: 0 });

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
    setCurrentCallId(null);
    setCurrentDocId(null);
    setRevealedConditions(new Set());
    setTranscriptPrefill({ text: "", version: 0 });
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
  const risk = member.latest_risk_score;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 }}>
        <div>
          <h1 className="entity-name" style={{ fontSize: 26 }}>{d.first_name} {d.last_name}</h1>
          <p className="muted" style={{ marginTop: 4 }}>
            {d.plan_type || "—"}
            <span style={{ margin: "0 6px", color: "var(--hairline-strong)" }}>·</span>
            {(d.enrolled_programs || []).join(", ") || "No program"}
            <span style={{ margin: "0 6px", color: "var(--hairline-strong)" }}>·</span>
            {d.language_preference || "English"}
            {d.source_system === "fhir_sync" ? (
              <span className="badge low" style={{ marginLeft: 8, fontFamily: "var(--font-ui)" }}>🔗 Synced from FHIR</span>
            ) : null}
          </p>
        </div>
        {risk ? <RiskBadge level={risk.risk_level} score={risk.overall_risk_score} /> : null}
      </div>

      <div className="workspace-grid">
        <div className="workspace-main" key={`main-${memberId}`}>
          <SummarySection memberId={memberId} />
          <CallPrepSection
            memberId={memberId}
            member={member}
            currentCallId={currentCallId}
            onCallCreated={setCurrentCallId}
            onCopyToTranscript={(text) => setTranscriptPrefill((prev) => ({ text, version: prev.version + 1 }))}
          />
          <DocumentationSection
            currentCallId={currentCallId}
            currentDocId={currentDocId}
            onDocCreated={setCurrentDocId}
            prefillTranscript={transcriptPrefill}
          />
          <NextBestActionsSection memberId={memberId} />
          <ProfileSection memberId={memberId} member={member} onMemberReload={loadMember} />
        </div>

        <div className="workspace-side" key={`side-${memberId}`}>
          <CareGapsSection memberId={memberId} />
          <MedicationsSection member={member} />
          <ConditionsSection member={member} revealedConditions={revealedConditions} onReveal={onReveal} />
        </div>
      </div>
    </div>
  );
}
