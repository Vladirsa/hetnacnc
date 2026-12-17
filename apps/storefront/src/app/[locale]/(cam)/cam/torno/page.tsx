import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"


const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/torno" },
  title: "CAM Studio Torno: balaustres, patas y columnas",
  description:
    "Diseña piezas torneadas por segmentos y descarga el G-code para tu router CNC con eje rotativo (Mach3 / Mach4). Gratis y sin cuenta.",
}

// Sin guardia de sesión, igual que el flujo del DXF: se prueba gratis. El
// estudio del torno se pinta oscuro con el tema común (.tema-estudio).
export default function CamStudioTorno() {
  return null // la herramienta vive en el programa único del CAM (components/hetna/cam/ProgramaCam.tsx)
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
