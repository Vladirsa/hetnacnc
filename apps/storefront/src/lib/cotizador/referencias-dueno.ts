// Precios de referencia que dio el dueño de HETNA (dic 2026, ronda 8). Todo lo
// que el dueño autorizó como cifra va aquí, en un solo lugar, para cambiarlo
// sin buscar en la app. Son rangos de referencia: el taller da el precio final.

export const LEYENDA_REFERENCIA = "Estimado de referencia, el taller da el precio final."

/** Hojas de 122 × 244 cm, precio por hoja (MXN, sin IVA). */
export const HOJA_TRIPLAY_15 = 580
export const HOJA_MELAMINA_16 = 780

/** Iluminación LED (MXN, sin IVA). */
export const LED = {
  tiraPorMetro: [60, 120] as const,
  fuente: [250, 600] as const,
  armado: [300, 800] as const,
}

/** Maquinado CNC (fresado de metal). */
export const MAQUINADO = {
  /** Parte del bloque que se quita al fresar. */
  fraccionRemovida: [0.3, 0.6] as const,
  /** Tasa de remoción en cm³/min (rápido, lento). */
  remocion: { aluminio: [40, 20] as const, acero: [10, 5] as const },
  tarifaHora: [600, 1000] as const,
  /** Preparación por trabajo, se reparte entre las piezas. */
  preparacion: [500, 1500] as const,
  precioKg: { aluminio: [120, 180] as const, acero: [40, 70] as const },
  /** g/cm³ (dato físico, no precio). */
  densidad: { aluminio: 2.7, acero: 7.85 },
}

export type MetalRef = "aluminio" | "acero"

export function metalDeNombre(nombre: string): MetalRef | null {
  const n = nombre.toLowerCase()
  if (n.startsWith("aluminio")) return "aluminio"
  if (n.startsWith("acero") && !n.includes("inox")) return "acero"
  return null
}

export type Rango = { min: number; max: number }

/** LED para un letrero: tira por el contorno (perímetro) más fuente y armado, por pieza. */
export function estimarLed(largoMm: number, anchoMm: number, cantidad: number): Rango | null {
  if (!(largoMm > 0 && anchoMm > 0)) return null
  const m = (2 * (largoMm + anchoMm)) / 1000
  const q = Math.max(1, cantidad)
  const una = (i: 0 | 1) => m * LED.tiraPorMetro[i] + LED.fuente[i] + LED.armado[i]
  return { min: una(0) * q, max: una(1) * q }
}

/** Maquinado desde el bloque de material (largo × ancho × alto en mm). Total del trabajo. */
export function estimarMaquinado(largoMm: number, anchoMm: number, altoMm: number, metal: MetalRef, cantidad: number): Rango | null {
  if (!(largoMm > 0 && anchoMm > 0 && altoMm > 0)) return null
  const q = Math.max(1, cantidad)
  const vol = (largoMm * anchoMm * altoMm) / 1000
  const kg = (vol * MAQUINADO.densidad[metal]) / 1000
  const calc = (i: 0 | 1) => {
    const min = (vol * MAQUINADO.fraccionRemovida[i]) / MAQUINADO.remocion[metal][i]
    const pieza = kg * MAQUINADO.precioKg[metal][i] + (min / 60) * MAQUINADO.tarifaHora[i]
    return pieza * q + MAQUINADO.preparacion[i]
  }
  return { min: calc(0), max: calc(1) }
}
