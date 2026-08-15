import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";
import Header from "./components/Header.jsx";
import EscalationBanner from "./components/EscalationBanner.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <LoginGate />;

  return (
    <>
      <Header />
      <EscalationBanner />
      <div style={{ padding: 24 }}>Screen tabs come next.</div>
    </>
  );
}
