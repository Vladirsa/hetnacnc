import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"


const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/disenar" },
  title: "Diseñador de vectores CNC gratis: dibuja, edita y manda a maquilar",
  description:
    "Dibuja en tu navegador líneas, curvas, rectángulos, círculos, estrellas y texto; suelda, resta, haz offset y copias en fila o en círculo. Pásalo al CAM con una operación por capa o mándalo a maquilar con talleres CNC.",
}

// Sin cuenta, como el CAM 2D: el diseño se guarda en el navegador mientras se dibuja.
export default function DisenarVectores() {
  // El título de la página (sólo lo leen buscadores y lectores de pantalla): la herramienta vive en el programa único del CAM (components/hetna/cam/ProgramaCam.tsx)
  return <h1 className="sr-only"><TS>Diseñador de vectores CNC gratis: dibuja, edita y manda a maquilar</TS></h1>
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
