import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"


const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/subir" },
  title: "CAM Studio 2D: de tu DXF a G-code en un minuto",
  description:
    "Sube tu DXF, elige material y fresa, mira la trayectoria simulada y descarga el G-code listo para tu router. Gratis y sin cuenta.",
}

// Sin guardia de sesión a propósito: este es el flujo que alguien prueba antes
// de confiar en la plataforma. Pedirle cuenta primero es la forma más barata
// de perderlo. La explicación de qué hace y qué no vive en /laboratorio-cam.
export default function CamStudio2D() {
  return null // la herramienta vive en el programa único del CAM (components/hetna/cam/ProgramaCam.tsx)
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
