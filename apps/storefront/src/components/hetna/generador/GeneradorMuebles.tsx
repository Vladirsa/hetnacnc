"use client"

// Muebles (2D Studio): mueble desde una imagen o del catálogo (con IA) y cocina
// integral (biblioteca de gabinetes prefabricados que se ajustan a la medida).
// Cada modo conserva su dirección: /disenar/muebles-desde-imagen y
// /disenar/despiece-muebles (cocina). /disenar/muebles-ensamble (el exhibidor sin
// tornillos) abre Desde una imagen: el exhibidor está en su catálogo.
// Molduras, tallados y costillas se pasaron al Laboratorio CAM (/cam/accesorios).
import dynamic from "next/dynamic"
import { useState } from "react"

import { SelectorModos, type Modo } from "./SelectorModos"
const GeneradorTableros = dynamic(() => import("./GeneradorTableros").then((x) => x.GeneradorTableros))


export type ModoMuebles = "imagen" | "cocina"

const MODOS: Modo<ModoMuebles>[] = [
  {
    id: "imagen",
    slug: "muebles-desde-imagen",
    nombre: "Desde una imagen",
    nota: "Cualquier mueble de tablero, con IA, o del catálogo",
    icono: (
      <>
        <rect x="5" y="7" width="30" height="24" rx="3" />
        <path d="M5 25l9-8 7 6 5-4 9 7" />
        <circle cx="27" cy="14" r="2.5" />
      </>
    ),
  },
  {
    id: "cocina",
    slug: "despiece-muebles",
    nombre: "Cocina y muebles de melamina",
    nota: "Gabinetes, libreros, roperos y cómodas a tu medida",
    icono: (
      <>
        <rect x="5" y="18" width="30" height="16" rx="1.5" />
        <path d="M20 18v16M5 22h30M8 6h24v8H8z" />
      </>
    ),
  },
]

export function GeneradorMuebles({ modoInicial = "imagen" }: { modoInicial?: ModoMuebles }) {
  const [modo, setModo] = useState<ModoMuebles>(modoInicial)
  const cabecera = <SelectorModos titulo="Muebles" modos={MODOS} modo={modo} cambiar={setModo} />
  // key: cada enfoque arranca con su propio mueble de inicio
  return <GeneradorTableros key={modo} cabecera={cabecera} enfoque={modo === "cocina" ? "cocina" : "imagen"} vistaInicial={modo === "cocina" ? "2d" : undefined} ligaEstudio />
}
