import type { Metadata } from "next"

import { ProgramaMuebles } from "@/components/hetna/generador/programa/ProgramaMuebles"

const SITIO = "https://hetnacnc.com"

export const metadata: Metadata = {
  title: "Estudio de Muebles: diseña tu cocina en 3D y descarga las piezas",
  description:
    "Arma tu cocina o tus muebles de melamina con muebles listos: agrégalos a la pared, cambia medidas, frentes y color, ve el precio aproximado y descarga las piezas para CNC.",
  alternates: { canonical: `${SITIO}/mx/estudio-muebles` },
}

export default function EstudioMueblesPage() {
  return <ProgramaMuebles />
}
