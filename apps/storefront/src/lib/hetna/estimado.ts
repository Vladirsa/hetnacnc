// Precio estimado por taller para una pieza que llega de "Fabrícamelo".
//
// Cada taller publica en su perfil (metadata.perfil.tarifas) un precio por m²
// de material, un precio por metro de corte (opcional) y un pedido mínimo,
// por proceso. Con el archivo de la pieza (DXF o SVG) se mide en el navegador
// el área que ocupa y los metros de corte, y de ahí sale un estimado por
// taller. Es orientativo: la propuesta formal la manda el taller.

import { leerDXF, leerSVG, medidas } from "@/lib/generador/vectores"

export type Tarifa = {
  m2: number // $ por m² de material (pieza + desperdicio); 0 en procesos 3D
  metro?: number // $ por metro de corte (opcional)
  minimo: number // pedido mínimo en $
  // Maquinado CNC y torno (dic 2026): $ por hora de máquina y preparación por lote
  hora?: number
  preparacion?: number
  // Impresión 3D: $ por cm³ de pieza o $ por gramo (uno de los dos)
  cm3?: number
  gramo?: number
  // Descuentos por volumen (dic 2026): desde N piezas, pct % menos (1–50)
  descuentos?: { desde: number; pct: number }[]
  // "Mis precios" (dic 2026): $ por m² según el material (mdf, acrilico, acero…).
  // Si el cliente dice su material y el taller le puso precio, manda sobre m2.
  materiales?: Partial<Record<FamiliaMaterial, number>>
}

/** Familias de material con precio propio en "Mis precios" (corte plano). */
export const FAMILIAS_MATERIAL = ["mdf", "madera", "melamina", "acrilico", "pvc", "aluminio", "acero", "inox"] as const
export type FamiliaMaterial = (typeof FAMILIAS_MATERIAL)[number]

/** "MDF 6 mm", "acrílico blanco", "lámina de acero inoxidable"… → familia, o null si no se reconoce. */
export function familiaMaterial(texto: unknown): FamiliaMaterial | null {
  const t = String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  if (!t.trim()) return null
  if (/\bmdf\b|fibracel/.test(t)) return "mdf"
  if (/melamina/.test(t)) return "melamina"
  if (/acrilico|acrylic|plexi/.test(t)) return "acrilico"
  if (/\bpvc\b|trovicel|sintra/.test(t)) return "pvc"
  if (/inox/.test(t)) return "inox"
  if (/aluminio|aluminum/.test(t)) return "aluminio"
  if (/acero|lamina negra|placa|fierro|hierro|steel/.test(t)) return "acero"
  if (/triplay|madera|pino|cedro|parota|encino|contrachapad|plywood|wood/.test(t)) return "madera"
  return null
}

/** $/m² que aplica: el del material del cliente si el taller lo puso; si no, el general. */
export function m2DeTarifa(t: Tarifa, material?: FamiliaMaterial | null): number {
  const propio = material ? t.materiales?.[material] || 0 : 0
  return propio > 0 ? propio : t.m2
}

const leerMateriales = (v: unknown): Partial<Record<FamiliaMaterial, number>> => {
  const out: Partial<Record<FamiliaMaterial, number>> = {}
  if (!v || typeof v !== "object") return out
  for (const k of FAMILIAS_MATERIAL) {
    const n = num((v as Record<string, unknown>)[k])
    if (n > 0) out[k] = n
  }
  return out
}

// Clave: el proceso tal cual aparece en SERVICIOS_SOLICITUD ("Corte láser"…)
export type Tarifas = Record<string, Tarifa>

export const PROCESOS_TARIFA = ["Corte láser", "Corte CNC", "Corte plasma"] as const
// Procesos de pieza 3D: se estiman con el volumen del archivo (STL, OBJ, STEP)
export const PROCESOS_TARIFA_3D = ["Maquinado CNC", "Torno CNC", "Impresión 3D"] as const

/** ¿La tarifa sirve para piezas planas (corte)? */
export const esTarifa2D = (t: Tarifa) => t.m2 > 0 || (t.metro || 0) > 0 || Object.values(t.materiales || {}).some((n) => (n || 0) > 0)

export type MedidaPieza = { ancho: number; alto: number; largo: number } // mm

const num = (v: unknown) => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number)
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0
}

export const MAX_DESCUENTO = 50

/** Escalones válidos (desde ≥ 2 piezas, 1–50 %), ordenados por `desde`, sin repetidos, máx. 3. */
export const leerDescuentos = (v: unknown): { desde: number; pct: number }[] => {
  if (!Array.isArray(v)) return []
  const out: { desde: number; pct: number }[] = []
  for (const x of v) {
    if (!x || typeof x !== "object") continue
    const desde = Math.floor(num((x as Record<string, unknown>).desde))
    const pct = num((x as Record<string, unknown>).pct)
    if (desde >= 2 && pct >= 1 && pct <= MAX_DESCUENTO && !out.some((o) => o.desde === desde)) out.push({ desde, pct })
  }
  return out.sort((a, b) => a.desde - b.desde).slice(0, 3)
}

/** % de descuento del escalón más alto que alcanza la cantidad (0 si ninguno). */
export function descuentoPorCantidad(t: Pick<Tarifa, "descuentos">, cantidad: number): number {
  let pct = 0
  for (const d of leerDescuentos(t.descuentos)) if (cantidad >= d.desde) pct = d.pct
  return Math.min(pct, MAX_DESCUENTO)
}

const conDescuento = (t: Tarifa, subtotal: number, cantidad: number) => subtotal * (1 - descuentoPorCantidad(t, cantidad) / 100)

export const leerTarifas = (v: unknown): Tarifas => {
  if (!v || typeof v !== "object") return {}
  const out: Tarifas = {}
  for (const [k, t] of Object.entries(v as Record<string, unknown>)) {
    if (!t || typeof t !== "object") continue
    const o = t as Record<string, unknown>
    const m2 = num(o.m2)
    const metro = num(o.metro)
    const minimo = num(o.minimo)
    const hora = num(o.hora)
    const preparacion = num(o.preparacion)
    const cm3 = num(o.cm3)
    const gramo = num(o.gramo)
    const descuentos = leerDescuentos(o.descuentos)
    const materiales = leerMateriales(o.materiales)
    const hayMateriales = Object.keys(materiales).length > 0
    if (m2 > 0 || metro > 0 || hora > 0 || cm3 > 0 || gramo > 0 || hayMateriales)
      out[k] = {
        m2,
        metro: metro || undefined,
        minimo,
        ...(hora > 0 ? { hora } : {}),
        ...(preparacion > 0 ? { preparacion } : {}),
        ...(cm3 > 0 ? { cm3 } : {}),
        ...(gramo > 0 ? { gramo } : {}),
        ...(descuentos.length ? { descuentos } : {}),
        ...(hayMateriales ? { materiales } : {}),
      }
  }
  return out
}

// Mide un DXF o SVG en el navegador. Devuelve null si no se puede (otro
// formato, archivo dañado o demasiado grande para leerlo al vuelo).
export async function medirArchivo(f: File): Promise<MedidaPieza | null> {
  const ext = (f.name.split(".").pop() || "").toLowerCase()
  if (!["dxf", "svg"].includes(ext) || f.size > 8 * 1024 * 1024) return null
  try {
    const texto = await f.text()
    // Por contenido, no por extensión: un SVG guardado como .dxf se lee igual
    const esSVG = /^\s*(<\?xml|<svg|<!DOCTYPE)/i.test(texto.slice(0, 200))
    const d = esSVG ? leerSVG(texto) : leerDXF(texto)
    const m = medidas(d)
    if (!(m.ancho > 0 && m.alto > 0)) return null
    return { ancho: m.ancho, alto: m.alto, largo: m.largo }
  } catch {
    return null
  }
}

// Estimado en pesos para `cantidad` piezas, redondeado a decenas. Con el
// material del cliente se usa el $/m² que el taller puso para ese material.
// 0 = el taller no tiene precio que aplique a esta pieza.
export function estimar(t: Tarifa, m: MedidaPieza, cantidad: number, material?: FamiliaMaterial | null): number {
  if (!esTarifa2D(t)) return 0
  const area = (m.ancho * m.alto) / 1e6 // m²
  const largo = m.largo / 1000 // m
  const porPieza = area * m2DeTarifa(t, material) + largo * (t.metro || 0)
  if (!(porPieza > 0)) return 0
  const total = Math.max(t.minimo, conDescuento(t, porPieza * Math.max(1, cantidad), cantidad))
  return Math.round(total / 10) * 10
}

// "3 piezas", "50", "1 pieza" → número. Ronda 12: "1 caja (10 piezas)" daba 110
// porque se pegaban todos los dígitos; ahora manda el número junto a "pieza(s)/pzas",
// y si no hay, el primer número (con separador de miles "1,000" → 1000).
export const leerCantidad = (s: string) => {
  const t = (s || "").toLowerCase()
  const conPieza = t.match(/(\d[\d,.]*)\s*(?:piezas?|pzas?\.?|pcs|pieces?|unidades|u\b)/)
  const m = conPieza || t.match(/\d[\d,]*/)
  const n = m ? parseInt((m[1] ?? m[0]).replace(/[,.]/g, ""), 10) : NaN
  return Number.isFinite(n) && n > 0 ? n : 1
}

export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })

// ── Piezas 3D (dic 2026) ────────────────────────────────────────────────────
// Densidad del PLA, el filamento más común (dato físico, no precio)
export const DENSIDAD_PLA = 1.24 // g/cm³

/** Impresión 3D: volumen × $/cm³ (o gramos × $/g), por la cantidad; nunca
 *  menor al mínimo. 0 si el taller no declaró $/cm³ ni $/g. */
export function estimarImpresion(t: Tarifa, volumenCm3: number, cantidad: number): number {
  if (!(volumenCm3 > 0)) return 0
  const porPieza = (t.cm3 || 0) > 0 ? volumenCm3 * t.cm3! : (t.gramo || 0) > 0 ? volumenCm3 * DENSIDAD_PLA * t.gramo! : 0
  if (!(porPieza > 0)) return 0
  const total = Math.max(t.minimo, conDescuento(t, porPieza * Math.max(1, cantidad), cantidad))
  return Math.round(total / 10) * 10
}

/** Maquinado o torno: minutos de máquina por pieza (estimados con la referencia
 *  de HETNA) × $/hora del taller, más la preparación por lote; nunca menor al
 *  mínimo. 0 si el taller no declaró $/hora. */
export function estimarPorHora(t: Tarifa, minutosPorPieza: number, cantidad: number): number {
  if (!((t.hora || 0) > 0) || !(minutosPorPieza > 0)) return 0
  const total = Math.max(t.minimo, conDescuento(t, (minutosPorPieza / 60) * t.hora! * Math.max(1, cantidad) + (t.preparacion || 0), cantidad))
  return Math.round(total / 10) * 10
}
