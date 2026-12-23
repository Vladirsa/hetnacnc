import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@mercurjs/vendor/index.css";
// Tema HETNA: debe cargarse después del CSS de Mercur para sobrescribir sus colores
import "./hetna-theme.css";
import App from "@mercurjs/vendor";
import { capturarTrabajo } from "./lib/trabajo-pendiente";

// Antes de que la entrada cambie la dirección
capturarTrabajo();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
