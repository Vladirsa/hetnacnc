"use client"

// Las herramientas de una pieza armada (placa de casa, maceta de lámina, tabla de quesos, calavera,
// altar de Muertos, adviento y nacimiento): cada una es una ficha de armados.ts.
import { type Armado, FICHAS } from "./armados"
import { PantallaFicha } from "./PantallaFicha"

export function GeneradorArmado({ que, cabecera }: { que: Armado; cabecera?: React.ReactNode }) {
  return <PantallaFicha key={que} ficha={FICHAS[que]} cabecera={cabecera} />
}
