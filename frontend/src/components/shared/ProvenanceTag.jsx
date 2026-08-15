const LABELS = { ai: "AI-drafted", system: "System", approved: "Nurse-approved" };

export default function ProvenanceTag({ kind }) {
  return <span className={`provenance-tag provenance-tag--${kind}`}>{LABELS[kind]}</span>;
}
