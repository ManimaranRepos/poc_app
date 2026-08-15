import { useState, useCallback } from "react";
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import Header from "./components/Header.jsx";
import EscalationBanner from "./components/EscalationBanner.jsx";
import ScreenTabs from "./components/ScreenTabs.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();
  const [activeScreen, setActiveScreen] = useState("worklist");
  const [selectedMemberId, setSelectedMemberId] = useState(null);

  const selectMember = useCallback((memberId) => {
    setSelectedMemberId(memberId);
    setActiveScreen("member");
  }, []);

  if (!isAuthenticated) return <LoginGate />;

  return (
    <>
      <Header />
      <EscalationBanner />
      <ScreenTabs active={activeScreen} onChange={setActiveScreen} />
      <main style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        {activeScreen === "worklist" && <div className="muted">Worklist screen comes next. selectMember is wired: {String(typeof selectMember)}</div>}
        {activeScreen === "member" && <div className="muted">Member workspace screen comes next. selectedMemberId={String(selectedMemberId)}</div>}
        {activeScreen === "dashboard" && <div className="muted">Dashboard screen comes next.</div>}
        {activeScreen === "nurseProfile" && <div className="muted">Nurse Profile screen comes next.</div>}
        {activeScreen === "fhirSync" && <div className="muted">FHIR Sync screen comes next.</div>}
      </main>
    </>
  );
}
