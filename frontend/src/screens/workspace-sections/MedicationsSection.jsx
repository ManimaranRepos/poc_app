import ProvenanceTag from "../../components/shared/ProvenanceTag.jsx";

export default function MedicationsSection({ member }) {
  const medications = member.medications || [];

  return (
    <section>
      <div className="section-block-header">
        <h2>Medications</h2>
        <ProvenanceTag kind="system" />
      </div>
      <div className="card card--system">
        {medications.length ? (
          medications.map((m, i) => (
            <div className="action-row" key={i}>
              <div><strong>{m.drug_name}</strong><div className="muted">{m.dosage || "—"}</div></div>
              <span className={`badge ${m.adherence_status === "adherent" ? "low" : "high"}`}>{m.adherence_status}</span>
            </div>
          ))
        ) : (
          <p className="muted">No medications on file.</p>
        )}
      </div>
    </section>
  );
}
