import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"

import { EstudioAccesorios, type ModoAccesorio } from "@/components/hetna/cam/accesorios/EstudioAccesorios"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/accesorios" },
  title: "Accesorios listos para fabricar: molduras, tallados y costillas para router, láser y plasma",
  description:
    "Diseña molduras con perfil de fresa, paneles tallados y paredes o bancas de costillas desde una imagen. Míralos en 3D, descarga STL o DXF y mándalos al Laboratorio CAM para router, láser o plasma.",
}

// Molduras, tallados y costillas: antes en el 2D Studio (/disenar/molduras-tallados y
// /disenar/costillas-desde-imagen, que ahora mandan aquí). ?modo=costillas abre las costillas.
export default async function Accesorios({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  const { modo } = await searchParams
  const inicial: ModoAccesorio = modo === "costillas" ? "costillas" : "molduras"
  return <EstudioAccesorios modoInicial={inicial} />
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
