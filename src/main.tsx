import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@fontsource/zen-maru-gothic/400.css";
import "@fontsource/zen-maru-gothic/500.css";
import "@fontsource/zen-maru-gothic/700.css";
import "./style.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root がない");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
