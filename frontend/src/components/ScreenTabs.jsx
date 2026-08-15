const SCREENS = [
  { id: "worklist", label: "Worklist" },
  { id: "member", label: "Member workspace" },
  { id: "dashboard", label: "Dashboard" },
  { id: "nurseProfile", label: "Nurse Profile" },
  { id: "fhirSync", label: "FHIR Sync" },
];

export default function ScreenTabs({ active, onChange }) {
  return (
    <nav
      style={{
        display: "flex", gap: 24, padding: "0 24px", background: "var(--paper-raised)",
        borderBottom: "1px solid var(--hairline)", overflowX: "auto",
      }}
    >
      {SCREENS.map((s) => (
        <button
          key={s.id}
          onClick={() => onChange(s.id)}
          style={{
            background: "none", border: "none", color: active === s.id ? "var(--ink)" : "var(--ink-faint)",
            borderBottom: active === s.id ? "2px solid var(--provenance-system)" : "2px solid transparent",
            borderRadius: 0, padding: "12px 2px", fontSize: 13, fontWeight: 500, cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          {s.label}
        </button>
      ))}
    </nav>
  );
}
