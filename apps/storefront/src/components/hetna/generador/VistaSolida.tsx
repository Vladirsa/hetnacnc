"use client"

// Las piezas 2D ya armadas, en 3D: para ver cómo queda antes de cortar.
import { useMemo } from "react"

import { mallaDe, type Solido } from "@/lib/generador/disenos2d/solido"

import Malla3D from "./Malla3D"
import { Visor3D } from "./Visor3D"

export default function VistaSolida({ solido, metal }: { solido: Solido; metal: boolean }) {
  const m = useMemo(() => mallaDe(solido, metal), [solido, metal])
  return <Visor3D oscuro><Malla3D oscuro mesa={false} tris={m.tris} colores={m.colores} /></Visor3D>
}
