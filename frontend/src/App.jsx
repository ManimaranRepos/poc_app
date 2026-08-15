import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import RiskBadge from "./components/shared/RiskBadge.jsx";
import ProvenanceTag from "./components/shared/ProvenanceTag.jsx";
import ActionRow from "./components/shared/ActionRow.jsx";
import Loading from "./components/shared/Loading.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <LoginGate />;

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12, maxWidth: 400 }}>
      <div className="card card--ai">
        <RiskBadge level="high" score={88} /> <RiskBadge level="medium" score={60} /> <RiskBadge level="low" score={15} />
        <ProvenanceTag kind="ai" /> <ProvenanceTag kind="system" /> <ProvenanceTag kind="approved" />
      </div>
      <ActionRow title="Maria Lopez" subtitle="outreach - scheduled" badge={<RiskBadge level="high" score={88} />} />
      <Loading label="Verifying shared components..." />
    </div>
  );
}
