import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"

import { DetalleEscaneo } from "@/components/hetna/escaneos/DetalleEscaneo"

const metadataEs: Metadata = {
  title: "Escaneo 3D",
}

export default async function TallerEscaneoDetalle({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <DetalleEscaneo id={id} volver={{ href: "/user/escaneos", texto: "← Escaneos" }} />
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
