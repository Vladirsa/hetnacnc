import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"

import { EstudioMuebles } from "@/components/hetna/cam/muebles/EstudioMuebles"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/muebles" },
  title: "Diseñador de muebles 3D gratis: roperos, cómodas y libreros a tu medida",
  description:
    "Diseña tu ropero, cómoda, librero, alacena o buró en 3D: cambia ancho, alto y fondo y obtén al instante la lista de corte, los herrajes y el acomodo en hojas. Mándalo a maquilar con talleres CNC.",
}

// Sin cuenta: diseñar, medir y cotizar es gratis; el diseño se guarda en el navegador.
export default function Muebles() {
  return <EstudioMuebles />
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
