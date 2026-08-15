import { useState, useCallback } from "react";
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import Header from "./components/Header.jsx";
import EscalationBanner from "./components/EscalationBanner.jsx";
import ScreenTabs from "./components/ScreenTabs.jsx";
import Overlay from "./components/Overlay.jsx";
import WorklistScreen from "./screens/WorklistScreen.jsx";
import MemberWorkspaceScreen from "./screens/MemberWorkspaceScreen.jsx";
import DashboardScreen from "./screens/DashboardScreen.jsx";
import NurseProfileScreen from "./screens/NurseProfileScreen.jsx";
import FhirSyncScreen from "./screens/FhirSyncScreen.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();
  const [activeScreen, setActiveScreen] = useState("worklist");
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [nurseProfileOpen, setNurseProfileOpen] = useState(false);
  const [fhirSyncOpen, setFhirSyncOpen] = useState(false);

  const selectMember = useCallback((memberId) => {
    setSelectedMemberId(memberId);
    setActiveScreen("member");
  }, []);

  const selectMemberFromOverlay = useCallback(
    (memberId) => {
      selectMember(memberId);
      setNurseProfileOpen(false);
    },
    [selectMember]
  );

  if (!isAuthenticated) return <LoginGate />;

  return (
    <>
      <Header
        onOpenNurseProfile={() => setNurseProfileOpen(true)}
        onOpenFhirSync={() => setFhirSyncOpen(true)}
      />
      <EscalationBanner />
      <ScreenTabs active={activeScreen} onChange={setActiveScreen} />
      <main style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        {activeScreen === "worklist" && <WorklistScreen onSelectMember={selectMember} />}
        {activeScreen === "member" && <MemberWorkspaceScreen memberId={selectedMemberId} />}
        {activeScreen === "dashboard" && <DashboardScreen onSelectMember={selectMember} />}
      </main>

      <Overlay open={nurseProfileOpen} onClose={() => setNurseProfileOpen(false)} title="Nurse profile">
        <NurseProfileScreen onSelectMember={selectMemberFromOverlay} />
      </Overlay>
      <Overlay open={fhirSyncOpen} onClose={() => setFhirSyncOpen(false)} title="FHIR sync">
        <FhirSyncScreen />
      </Overlay>
    </>
  );
}
