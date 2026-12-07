// Cobro del trabajo de máquina del router (ronda 10, decisión del dueño):
// el taller elige cobrar por minuto de máquina, por pieza o por hoja.
// "m2" es el modo anterior (área × tarifa por m²) y se conserva para
// configuraciones guardadas antes del cambio.
// Copia idéntica en public/hetna-cotizador/app.html (COBRO_TRABAJO).

import { calcularHojas, SEPARACION_HOJA } from "./hojas"

export type ModoCobro = "m2" | "minuto" | "pieza" | "hoja"

/** Piezas que caben en una hoja estándar (mismo acomodo que "Caben N por hoja"). */
export function piezasPorHoja(anchoMm: number, largoMm: number): number {
  return calcularHojas({ pzL: largoMm, pzA: anchoMm, piezas: 1, ...SEPARACION_HOJA }).porHoja
}

/** Hojas necesarias; una pieza más grande que la hoja cuenta una hoja por pieza. */
export function hojasNecesarias(anchoMm: number, largoMm: number, cantidad: number): number {
  const q = Math.max(1, Math.round(cantidad))
  const por = piezasPorHoja(anchoMm, largoMm)
  return por > 0 ? Math.ceil(q / por) : q
}

export interface CobroEntrada {
  modo: ModoCobro
  minutos: number
  cantidad: number
  hojas: number
  tarifaMin: number
  tarifaPieza: number
  tarifaHoja: number
}

export interface CobroSalida {
  modo: ModoCobro
  importe: number
  formula: string
  falta: string | null
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Importe del trabajo de máquina; null si el modo es "m2" (lo calcula el motor como antes). */
export function cobroTrabajo(e: CobroEntrada): CobroSalida | null {
  if (e.modo === "minuto") {
    if (!(e.tarifaMin > 0)) return { modo: e.modo, importe: 0, formula: "", falta: "Tarifa por minuto de router" }
    return { modo: e.modo, importe: r2(e.minutos * e.tarifaMin), formula: `${r2(e.minutos)} min × $${e.tarifaMin}/min`, falta: null }
  }
  if (e.modo === "pieza") {
    if (!(e.tarifaPieza > 0)) return { modo: e.modo, importe: 0, formula: "", falta: "Tarifa por pieza de router" }
    return { modo: e.modo, importe: r2(e.cantidad * e.tarifaPieza), formula: `${e.cantidad} ${e.cantidad === 1 ? "pza" : "pzas"} × $${e.tarifaPieza}/pza`, falta: null }
  }
  if (e.modo === "hoja") {
    if (!(e.tarifaHoja > 0)) return { modo: e.modo, importe: 0, formula: "", falta: "Tarifa por hoja de router" }
    return { modo: e.modo, importe: r2(e.hojas * e.tarifaHoja), formula: `${e.hojas} ${e.hojas === 1 ? "hoja" : "hojas"} × $${e.tarifaHoja}/hoja`, falta: null }
  }
  return null
}
