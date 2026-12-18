// Ronda 13 (Mariana, Paola): el generador 3D puede mandar el peso o volumen real
// de la pieza (hueca o en espiral) y sus medidas sin la tapa al lado. Sin esos
// datos no se calcula un precio de "bloque lleno": lo confirma el taller.
//
// Parámetros de /cotizar:
//   gramos=<número>        peso real de la pieza en gramos
//   volumen_cm3=<número>   volumen real impreso en cm³
//   medidas_pieza=<texto>  medidas de la pieza sola (sin la tapa acomodada al lado)

import type { PartesProyecto } from "./partes-proyecto"

const num = (v: unknown, max: number): number | undefined => {
  if (typeof v !== "string") return undefined
  const n = Number(v.replace(",", "."))
  return Number.isFinite(n) && n > 0 && n <= max ? n : undefined
}

export type Datos3d = { gramos?: number; volumenCm3?: number }

export function datos3d(sp: Record<string, unknown>): Datos3d {
  const out: Datos3d = {}
  const g = num(sp.gramos, 100000)
  const v = num(sp.volumen_cm3, 100000)
  if (g) out.gramos = g
  if (v) out.volumenCm3 = v
  return out
}

/** Línea para la solicitud con los datos reales, o "" si no llegaron. */
export function linea3d(d: Datos3d): string {
  const partes = [d.gramos ? `≈ ${Math.round(d.gramos)} g de material` : "", d.volumenCm3 ? `≈ ${d.volumenCm3.toFixed(1)} cm³ impresos` : ""].filter(Boolean)
  return partes.length ? `Dato del generador: ${partes.join(", ")}.` : ""
}

/** Aviso de precio para impresión 3D desde un generador. */
export function aviso3d(d: Datos3d): string {
  return d.gramos || d.volumenCm3
    ? "El taller cotiza con el peso real de tu pieza (va en tu solicitud)."
    : "Precio a confirmar por el taller: tu pieza se imprime hueca o en espiral, así que un cálculo de bloque lleno no aplica."
}

/** Partes del proyecto de muebles (?canto_m=…&muebles=…&herrajes=1) para que el cliente pida cotizarlas. */
export function partesDeParams(sp: Record<string, unknown>): { partes?: PartesProyecto } {
  const cantoM = num(sp.canto_m, 5000)
  const muebles = num(sp.muebles, 200)
  const herrajes = sp.herrajes === "1"
  const partes = { ...(cantoM ? { cantoM: Math.round(cantoM * 10) / 10 } : {}), ...(muebles ? { muebles: Math.round(muebles) } : {}), ...(herrajes ? { herrajes } : {}) }
  return Object.keys(partes).length ? { partes } : {}
}

// Proyectos de muebles (generador): estimado de referencia del corte con su
// tablero, sin IVA, ya calculado con las piezas acomodadas en hojas.
//   est_min=<pesos>&est_max=<pesos>
export function estimadoDeParams(sp: Record<string, unknown>): { estimado?: { min: number; max: number } } {
  const min = num(sp.est_min, 5_000_000)
  const max = num(sp.est_max, 5_000_000)
  return min && max && max >= min ? { estimado: { min, max } } : {}
}
