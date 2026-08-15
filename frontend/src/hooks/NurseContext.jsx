import { createContext, useContext, useState, useCallback } from "react";

const NurseContext = createContext(null);

export function NurseProvider({ children }) {
  const [nurseId, setNurseIdState] = useState(() => Number(sessionStorage.getItem("nurseId")) || 1);

  const setNurseId = useCallback((id) => {
    const n = Number(id);
    sessionStorage.setItem("nurseId", String(n));
    setNurseIdState(n);
  }, []);

  return <NurseContext.Provider value={{ nurseId, setNurseId }}>{children}</NurseContext.Provider>;
}

export function useNurse() {
  const ctx = useContext(NurseContext);
  if (!ctx) throw new Error("useNurse must be used within NurseProvider");
  return ctx;
}
