import { useAuth } from "./hooks/AuthContext.jsx";
import LoginGate from "./components/LoginGate.jsx";

export default function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <LoginGate />;

  return <div style={{ padding: 24 }}>Signed in — screens come next.</div>;
}
