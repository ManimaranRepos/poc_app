import { useState, useCallback } from "react";
import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import Header from "./components/Header.jsx";
import EscalationBanner from "./components/EscalationBanner.jsx";
import ScreenTabs from "./components/ScreenTabs.jsx";
import WorklistScreen from "./screens/WorklistScreen.jsx";
import MemberWorkspaceScreen from "./screens/MemberWorkspaceScreen.jsx";
import DashboardScreen from "./screens/DashboardScreen.jsx";
import NurseProfileScreen from "./screens/NurseProfileScreen.jsx";
import FhirSyncScreen from "./screens/FhirSyncScreen.jsx";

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
        {activeScreen === "worklist" && <WorklistScreen onSelectMember={selectMember} />}
        {activeScreen === "member" && <MemberWorkspaceScreen memberId={selectedMemberId} />}
        {activeScreen === "dashboard" && <DashboardScreen onSelectMember={selectMember} />}
        {activeScreen === "nurseProfile" && <NurseProfileScreen onSelectMember={selectMember} />}
        {activeScreen === "fhirSync" && <FhirSyncScreen />}
      </main>
    </>
  );
}
