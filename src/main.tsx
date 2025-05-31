import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./woodland.css";
import "./stage.css";
import "./experience.css";
import "./construction.css";
import "./interface.css";
import "./settlement.css";
import "./exploration.css";
import App from "./App";
import "./nocturne.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
