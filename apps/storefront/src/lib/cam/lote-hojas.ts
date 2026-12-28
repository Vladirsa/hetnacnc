// TRABAJO DE VARIAS HOJAS: Diseñar manda todas sus hojas a Maquinar y ahí se baja un programa por hoja,
// con las mismas fresas y la misma máquina. Aquí vive lo que no depende de la pantalla.

export type HojaLote = { nombre: string; dxf: string }
export const MAX_HOJAS_LOTE = 12

/** Lo que llega del navegador (Diseñar o una sesión guardada): sólo hojas bien formadas. */
export function limpiarHojas(v: unknown): HojaLote[] {
  if (!Array.isArray(v)) return []
  return v
    .filter((h): h is HojaLote => !!h && typeof h.nombre === "string" && typeof h.dxf === "string")
    .slice(0, MAX_HOJAS_LOTE)
    .map((h) => ({ nombre: h.nombre.slice(0, 60), dxf: h.dxf }))
}

/**
 * Las operaciones que aplican a una hoja y las capas de la hoja que ninguna operación trabaja.
 * Una operación sin capa («todas») cubre cualquier capa.
 */
export function opsDeHoja<O extends { capa?: string | null }>(ops: O[], capas: string[]): { ops: O[]; sinOperacion: string[] } {
  const hay = new Set(capas)
  const usadas = ops.filter((o) => !o.capa || hay.has(o.capa))
  const todas = usadas.some((o) => !o.capa)
  const cubiertas = new Set(usadas.map((o) => o.capa))
  return { ops: usadas, sinOperacion: todas ? [] : [...hay].filter((c) => !cubiertas.has(c)) }
}

/** «02_Hoja-2.tap»: el número va primero para que la memoria USB los muestre en orden. */
export function nombrePrograma(i: number, hoja: string, extension: string): string {
  const limpio = hoja.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40)
  return `${String(i + 1).padStart(2, "0")}_${limpio || "hoja"}.${extension}`
}
