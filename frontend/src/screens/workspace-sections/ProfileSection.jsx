import { useState } from "react";
import { useApi } from "../../hooks/useApi.js";
import { useNurse } from "../../hooks/NurseContext.jsx";

// Everything from the old standalone "Profile" tab that isn't Medications or
// Conditions (those moved to the sidebar): demographics, risk assessment,
// care plans, consent/DNC editing, admissions, and call history. The mockup
// doesn't show a Profile section at all, but this functionality has to stay
// reachable, so it lives here as the last section in the main column.
export default function ProfileSection({ memberId, member, onMemberReload }) {
  const request = useApi();
  const { nurseId } = useNurse();
  const d = member.demographics;
  const admissions = member.admissions || [];
  const carePlans = member.care_plans || [];
  const recentCalls = member.recent_calls || [];
  const risk = member.latest_risk_score;
  const addressParts = [d.address_line1, d.city, d.state, d.zip].filter(Boolean);

  const [editingConsent, setEditingConsent] = useState(false);
  const [consentTime, setConsentTime] = useState(d.preferred_contact_time || "anytime");
  const [contactable, setContactable] = useState(Boolean(d.consent_to_contact));
  const [doNotCall, setDoNotCall] = useState(Boolean(d.do_not_call));
  const [consentError, setConsentError] = useState("");

  function openConsentEditor() {
    setConsentTime(d.preferred_contact_time || "anytime");
    setContactable(Boolean(d.consent_to_contact));
    setDoNotCall(Boolean(d.do_not_call));
    setConsentError("");
    setEditingConsent(true);
  }

  async function saveConsent() {
    setConsentError("");
    try {
      await request(`/members/${memberId}/consent`, {
        method: "PUT",
        body: JSON.stringify({
          consent_to_contact: contactable,
          do_not_call: doNotCall,
          preferred_contact_time: consentTime,
          nurse_id: nurseId,
        }),
      });
      setEditingConsent(false);
      onMemberReload();
    } catch (e) {
      setConsentError("Could not save contact preferences. Try again.");
    }
  }

  return (
    <section>
      <div className="section-block-header">
        <h2>Profile</h2>
      </div>
      <div className="card">
        <h3 className="section-label">Demographics</h3>
        <p className="muted">DOB: {d.dob || "—"} · Gender: {d.gender || "—"}</p>
        <p className="muted">{addressParts.length ? addressParts.join(", ") : "No address on file"}</p>
        <p className="muted">Phone: {d.phone || "—"} · PCP: {d.pcp_name || "—"}</p>
        <p className="muted">Member since {d.member_since ? String(d.member_since).slice(0, 10) : "—"}</p>

        <h3 className="section-label">Latest Risk Assessment</h3>
        {risk ? (
          <p className="muted">
            <span className={`badge ${risk.risk_level}`}>{(risk.risk_level || "").toUpperCase()}</span>{" "}
            score {risk.overall_risk_score} — {risk.reason}
          </p>
        ) : (
          <p className="muted">No risk score on file.</p>
        )}

        <h3 className="section-label">Care Plans ({carePlans.length})</h3>
        {carePlans.length ? (
          carePlans.map((cp, i) => (
            <div className="action-row" key={i}>
              <div><strong>{cp.program_name}</strong><div className="muted">{cp.goals || "No goals on file"}</div></div>
              <span className={`badge ${cp.status === "active" ? "low" : "medium"}`}>{cp.status}</span>
            </div>
          ))
        ) : (
          <p className="muted">Not enrolled in any care plan.</p>
        )}

        <h3 className="section-label">Contact Preferences</h3>
        {!editingConsent ? (
          <>
            <p className="muted">
              Contactable: <strong>{d.consent_to_contact ? "Yes" : "No"}</strong>
              {d.do_not_call ? <> · <span className="badge high">DO NOT CALL</span></> : null}
              {" "}· Preferred time: <strong>{d.preferred_contact_time || "anytime"}</strong>
            </p>
            <button className="secondary" onClick={openConsentEditor}>Edit</button>
          </>
        ) : (
          <div>
            {consentError ? <p className="error-text">{consentError}</p> : null}
            <label className="muted" style={{ display: "block", marginBottom: 4 }}>Preferred contact time</label>
            <select value={consentTime} onChange={(e) => setConsentTime(e.target.value)}>
              {["anytime", "morning", "afternoon", "evening"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <input type="checkbox" id="consent-contactable" style={{ width: "auto" }} checked={contactable} onChange={(e) => setContactable(e.target.checked)} />
              <label htmlFor="consent-contactable">Consent to contact on file</label>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <input type="checkbox" id="consent-dnc" style={{ width: "auto" }} checked={doNotCall} onChange={(e) => setDoNotCall(e.target.checked)} />
              <label htmlFor="consent-dnc">Do Not Call</label>
            </div>
            <button onClick={saveConsent}>Save</button>{" "}
            <button className="secondary" onClick={() => setEditingConsent(false)}>Cancel</button>
          </div>
        )}

        <h3 className="section-label">Admissions / Encounters ({admissions.length})</h3>
        {admissions.length ? (
          admissions.map((a, i) => (
            <div className="action-row" key={i}>
              <div>
                <strong>{a.primary_diagnosis || a.admission_type}</strong>
                <div className="muted">{a.facility || "—"} · {a.admit_date}{a.discharge_date ? ` – ${a.discharge_date}` : ""}</div>
              </div>
              <span className="badge low">{a.admission_type}</span>
            </div>
          ))
        ) : (
          <p className="muted">No admissions on file.</p>
        )}

        <h3 className="section-label">Call History ({recentCalls.length})</h3>
        {recentCalls.length ? (
          recentCalls.map((c) => (
            <div className="action-row" key={c.call_id}>
              <div>
                <strong>{c.call_type || "Call"}</strong>
                <div className="muted">{c.nurse_name || "Unassigned"} · {c.scheduled_at ? String(c.scheduled_at).slice(0, 10) : "unscheduled"}</div>
              </div>
              <span className={`badge ${c.status === "completed" ? "low" : "medium"}`}>{c.status}</span>
            </div>
          ))
        ) : (
          <p className="muted">No calls on record.</p>
        )}
      </div>
    </section>
  );
}
