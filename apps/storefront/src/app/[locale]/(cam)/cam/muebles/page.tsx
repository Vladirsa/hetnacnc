import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"


const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/muebles" },
  title: "Diseñador de cocinas y muebles 3D gratis: roperos, cómodas, libreros y gabinetes a tu medida",
  description:
    "Diseña tu cocina, ropero, cómoda, librero, alacena o buró en 3D, o sube la foto de un mueble: cambia ancho, alto y fondo y obtén al instante la lista de corte, los herrajes y el acomodo en hojas. Mándalo a maquilar con talleres CNC.",
}

// Sin cuenta: diseñar, medir y cotizar es gratis; el diseño se guarda en el navegador.
export default function Muebles() {
  return null // la herramienta vive en el programa único del CAM (components/hetna/cam/ProgramaCam.tsx)
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
