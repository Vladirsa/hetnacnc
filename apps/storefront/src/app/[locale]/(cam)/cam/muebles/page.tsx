import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"


const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/muebles" },
  title: "Diseñador de cocinas, closets y muebles 3D gratis",
  description:
    "Arma tu cocina, closet, baño u oficina completa en 3D con muebles listos, o diseña un ropero, cómoda o librero suelto, o sube la foto de un mueble. Ve el precio aproximado, descarga el PDF y la lista de corte, y mándalo a maquilar con talleres CNC.",
}

// Sin cuenta: diseñar, medir y cotizar es gratis; el diseño se guarda en el navegador.
export default function Muebles() {
  // El título de la página (sólo lo leen buscadores y lectores de pantalla): la herramienta vive en el programa único del CAM (components/hetna/cam/ProgramaCam.tsx)
  return <h1 className="sr-only"><TS>Diseñador de cocinas, closets y muebles 3D gratis</TS></h1>
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
