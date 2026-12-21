// Medidas obligatorias cuando no hay archivo medible (dic 2026).
//
// Los talleres recibían solicitudes con sólo una foto y sin datos: cotizaban al
// tanteo y, cerrado el trato, la pieza no era lo que el cliente quería. Ahora,
// si ningún archivo se pudo medir (DXF, SVG, STL…), el cliente escribe sus
// medidas con unidad y su material, o dice que no las sabe y pide el dibujo al
// taller (así el taller sabe desde el principio que primero va el plano).

export const SIN_MEDIDAS = "Sin medidas: el cliente pide que el taller haga el dibujo con medidas antes de fabricar"

const UNIDAD = /(mm|cm|mts?|metros?|m\b|pulgadas?|pulg|in\b|"|”|''|ft|pies?)/i

/** ¿El texto trae al menos dos medidas (largo y ancho) y una unidad? "30 x 20 cm", "1.2 m × 60 cm", `4" x 8"`. */
export function medidasCompletas(texto: string): boolean {
  const t = (texto || "").trim()
  const numeros = t.match(/\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?/g) || []
  return numeros.length >= 2 && UNIDAD.test(t)
}

/** Qué le falta a la solicitud para poder cotizarse (null = nada). */
export function faltaParaCotizar(p: { medidas: string; material: string; archivoMedido: boolean; pideDibujo: boolean }): "medidas" | "material" | null {
  if (p.archivoMedido || p.pideDibujo) return null
  if (!medidasCompletas(p.medidas)) return "medidas"
  if (!(p.material || "").trim()) return "material"
  return null
}

// Datos técnicos que el taller necesita y una foto no dice (dic 2026). Son
// opcionales y van al final de la descripción, en una sola línea.
export const QUIEN_MATERIAL = ["Lo pone el taller", "Lo llevo yo", "No sé"] as const
export const DONDE_VA = ["Interior", "Exterior (sol y lluvia)", "No sé"] as const

export function textoDatosTecnicos(d: { material_de?: string; lugar?: string; uso?: string; detalles?: string }): string {
  const limpio = (v?: string) => (v || "").replace(/\s+/g, " ").trim().slice(0, 160)
  const partes = [
    limpio(d.material_de) && `material: ${limpio(d.material_de).toLowerCase()}`,
    limpio(d.lugar) && `va en: ${limpio(d.lugar).toLowerCase()}`,
    limpio(d.uso) && `uso: ${limpio(d.uso)}`,
    limpio(d.detalles) && `lleva: ${limpio(d.detalles)}`,
  ].filter(Boolean)
  return partes.length ? `Datos técnicos: ${partes.join(" · ")}.` : ""
}

// Lo que el taller declara en "Mis precios" sobre el dibujo o diseño de la pieza
export type CobroDiseno = { cobra: "no" | "si" | "descuenta"; desde?: number }
export function leerCobroDiseno(v: unknown): CobroDiseno | null {
  if (!v || typeof v !== "object") return null
  const o = v as Record<string, unknown>
  if (o.cobra !== "no" && o.cobra !== "si" && o.cobra !== "descuenta") return null
  const desde = Number(o.desde)
  return { cobra: o.cobra, ...(o.cobra !== "no" && Number.isFinite(desde) && desde > 0 ? { desde: Math.round(desde) } : {}) }
}
/** Texto corto para el cliente: "Dibujo sin costo", "Dibujo desde $300", "Dibujo desde $300, se descuenta si fabricas". */
export function textoCobroDiseno(d: CobroDiseno | null | undefined): string {
  if (!d) return ""
  if (d.cobra === "no") return "Dibujo sin costo"
  const base = d.desde ? `Dibujo desde $${d.desde.toLocaleString("es-MX")}` : "El dibujo se cobra aparte"
  return d.cobra === "descuenta" ? `${base}, se descuenta si fabricas con el taller` : base
}
