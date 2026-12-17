import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/accesorios" },
  title: "Accesorios listos para fabricar: molduras, tallados y costillas para router, láser y plasma",
  description:
    "Diseña molduras con perfil de fresa, paneles tallados y paredes o bancas de costillas desde una imagen. Míralos en 3D, descarga STL o DXF y mándalos al Laboratorio CAM para router, láser o plasma.",
}

// Molduras, tallados y costillas: antes en el 2D Studio (/disenar/molduras-tallados y
// /disenar/costillas-desde-imagen, que ahora mandan aquí). ?modo=costillas abre las costillas.
export default function Accesorios() {
  return null // la herramienta vive en el programa único del CAM (components/hetna/cam/ProgramaCam.tsx)
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
