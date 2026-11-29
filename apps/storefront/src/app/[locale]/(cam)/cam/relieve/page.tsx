import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"

import { EstudioRelieve } from "@/components/hetna/cam/relieve/EstudioRelieve"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/relieve" },
  title: "Relieves 3D desde vectores para CNC: domo, redondo, bisel y grabado",
  description:
    "Convierte tus vectores en relieve 3D: perfil de domo, redondo, ángulo o plano por cada forma, en 4 vistas. Descarga el STL o mándalo al CAM 3D para desbaste y acabado.",
}

export default function Relieve() {
  return <EstudioRelieve />
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
