import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./hooks/AuthContext.jsx";
import { NurseProvider } from "./hooks/NurseContext.jsx";
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <NurseProvider>
        <App />
      </NurseProvider>
    </AuthProvider>
  </React.StrictMode>
);
