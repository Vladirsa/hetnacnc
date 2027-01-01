// Licitaciones 3.0 — Fase 2: propuesta formal del taller y comparación.
// (docs/licitaciones-especificacion-maestra.md, sección 14 "Propuesta formal")
//
// Además de precio, días, vigencia, envío, condiciones y anticipo, cada
// propuesta puede llevar: moneda, materiales, operaciones, fecha estimada de
// entrega, condiciones de pago, garantía, observaciones técnicas y archivos
// adjuntos, guardados en el bucket privado de B2. Desde la Fase 12 los
// adjuntos nuevos sólo son fotos: la cotización se arma en el formulario
// (lib/cotizacion-propuesta.ts) y ya no se sube en PDF.
//
// La comparación detecta diferencias y omisiones con reglas propias y, si hay
// llave de Claude en el servidor, agrega un resumen escrito por IA. La IA
// nunca elige ganador: sólo explica (regla de la especificación).
import { T_PROPUESTA, T_SOLICITUD } from "./licitacion"

// Fase 14: todo cobro de una solicitud sale en pesos (Mercado Pago, PayPal y
// tarjeta se piden en MXN). Antes el taller podía elegir dólares y el cliente
// pagaba la misma cifra en pesos: una propuesta de 500 USD se cobraba $500 MXN.
// Ahora toda propuesta se guarda en pesos; las viejas en dólares no se pueden
// elegir hasta que el taller las pase a pesos (elegir/route.ts).
export const MONEDAS = ["MXN"] as const
export type Moneda = (typeof MONEDAS)[number]
export const MAX_ADJUNTOS_PROPUESTA = 5
export const MAX_MB_ADJUNTO_PROPUESTA = 25

export type AdjuntoPropuesta = {
  clave: string
  nombre: string
  tamano: number
  // Datos de contacto que se encontraron en el texto del PDF (lib/pdf-contacto.ts)
  contacto?: string[]
}

let lista = false
export async function asegurarPropuestaFormal(knex: any) {
  if (lista) return
  const cols: [string, string, string][] = [
    [T_PROPUESTA, "moneda", "text"],
    [T_PROPUESTA, "materiales", "text"],
    [T_PROPUESTA, "operaciones", "text"],
    [T_PROPUESTA, "fecha_entrega", "date"],
    [T_PROPUESTA, "condiciones_pago", "text"],
    [T_PROPUESTA, "garantia", "text"],
    [T_PROPUESTA, "observaciones", "text"],
    [T_PROPUESTA, "adjuntos", "jsonb"],
    // Fase B3: precio por partes (corte, canto, herrajes, armado, instalación, flete)
    [T_PROPUESTA, "desglose", "jsonb"],
    // Fase 12: cotización armada en HETNA (lib/cotizacion-propuesta.ts)
    [T_PROPUESTA, "cotizacion", "jsonb"],
    // Fase 2: fabricación (piezas a la medida) o suministro (material/insumos)
    [T_SOLICITUD, "tipo", "text"],
    // Resumen de la IA ya calculado, con la "huella" de las propuestas que vio
    [T_SOLICITUD, "analisis", "jsonb"],
    // Fase 3 (Membresía Empresarial): sólo propuestas de talleres verificados
    [T_SOLICITUD, "solo_verificados", "boolean"],
  ]
  for (const [tabla, col, tipo] of cols) {
    await knex.raw(`alter table ?? add column if not exists ?? ${tipo}`, [tabla, col])
  }
  lista = true
}

const corto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max)

/** Lee los campos formales del cuerpo de la propuesta (todos opcionales). */
export function leerPropuestaFormal(b: Record<string, unknown>, ocultar: (s: string) => string) {
  const moneda: Moneda = "MXN"
  const f = String(b.fecha_entrega || "").trim()
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) ? f : null
  return {
    moneda,
    materiales: ocultar(corto(b.materiales, 600)) || null,
    operaciones: ocultar(corto(b.operaciones, 800)) || null,
    fecha_entrega: fecha,
    condiciones_pago: ocultar(corto(b.condiciones_pago, 600)) || null,
    garantia: ocultar(corto(b.garantia, 600)) || null,
    observaciones: ocultar(corto(b.observaciones, 1500)) || null,
  }
}

// Fase B3: el cliente de un proyecto de muebles pide cotizar canto, herrajes,
// armado, instalación y flete (storefront lib/cotizador/partes-proyecto.ts). El
// taller puede desglosar su precio total en esas partes; la suma debe dar el
// precio (es lo que se cobra), así el cliente compara parte por parte.
export const PARTES_DESGLOSE = ["corte", "canto", "herrajes", "armado", "instalacion", "flete"] as const
export type ParteDesglose = (typeof PARTES_DESGLOSE)[number]
export type Desglose = Partial<Record<ParteDesglose, number>>
const r2 = (n: number) => Math.round(n * 100) / 100

/** Sólo las partes conocidas con monto > 0 (redondeado a centavos); null si no queda ninguna. */
export function limpiarDesglose(v: unknown): Desglose | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null
  const d: Desglose = {}
  for (const k of PARTES_DESGLOSE) {
    const n = Number(String((v as Record<string, unknown>)[k] ?? "").replace(/[\s,$]/g, "")) // "4,500" sí; "-3" o "abc" no
    if (Number.isFinite(n) && n > 0 && n <= 50_000_000) d[k] = r2(n)
  }
  return Object.keys(d).length ? d : null
}

/** El desglose guardado, sólo si todavía suma el precio total (±$1); si no, null (no se muestra uno que no cuadra). */
export function desgloseVigente(v: unknown, precio: number): Desglose | null {
  const d = limpiarDesglose(typeof v === "string" ? (() => { try { return JSON.parse(v) } catch { return null } })() : v)
  if (!d) return null
  const suma = r2(Object.values(d).reduce((a, b) => a + (b || 0), 0))
  return Math.abs(suma - Number(precio)) <= 1 ? d : null
}

/** El desglose del cuerpo de la propuesta: la suma tiene que dar el precio total (±$1). */
export function leerDesglose(v: unknown, precio: number): { desglose: Desglose | null; error?: string } {
  const desglose = limpiarDesglose(v)
  if (!desglose) return { desglose: null }
  const suma = r2(Object.values(desglose).reduce((a, b) => a + (b || 0), 0))
  if (Math.abs(suma - precio) > 1) return { desglose: null, error: `El desglose por partes suma $${suma.toLocaleString("es-MX")} y el precio total es $${precio.toLocaleString("es-MX")}: deben ser iguales.` }
  return { desglose }
}

export type PropuestaComparable = {
  id: string
  taller: string
  precio: number
  moneda?: string | null
  dias: number
  incluye_envio: boolean
  anticipo_pct?: number | null
  materiales?: string | null
  operaciones?: string | null
  fecha_entrega?: string | null
  condiciones_pago?: string | null
  garantia?: string | null
  observaciones?: string | null
  condiciones?: string | null
  calificacion?: number | null
  verificado?: boolean
  adjuntos?: number
}

/**
 * Lo mínimo que toda propuesta debe traer (auditoría del 19 nov 2026, punto
 * 4.2): precio y moneda, días de fabricación, fecha de entrega, material y
 * especificaciones, condiciones de pago, vigencia y garantía. Precio, días,
 * moneda y vigencia ya se exigen o tienen valor por omisión; aquí se revisa
 * el resto. Devuelve la lista de lo que falta (vacía = completa).
 */
export function faltantesObligatorios(formal: ReturnType<typeof leerPropuestaFormal>, hoy = new Date()): string[] {
  const f: string[] = []
  if (!formal.materiales) f.push("el material y las especificaciones")
  if (!formal.fecha_entrega) f.push("la fecha estimada de entrega")
  else if (formal.fecha_entrega < hoy.toISOString().slice(0, 10)) f.push("una fecha de entrega que no haya pasado")
  if (!formal.condiciones_pago) f.push("las condiciones de pago")
  if (!formal.garantia) f.push("la garantía")
  return f
}

/** Lo que le falta a una propuesta para que el cliente compare con confianza. */
export function omisiones(p: PropuestaComparable): string[] {
  const f: string[] = []
  if (!p.garantia) f.push("No dice qué garantía ofrece")
  if (!p.condiciones_pago) f.push("No explica cómo se paga")
  if (!p.materiales) f.push("No dice qué material usará")
  if (!p.operaciones) f.push("No detalla los procesos (corte, acabado…)")
  if (!p.fecha_entrega) f.push("No da una fecha de entrega concreta")
  if (!p.incluye_envio) f.push("El envío no está incluido")
  return f
}

/** Comparación con reglas: diferencias que conviene que el cliente vea. */
export function compararPropuestas(lista: PropuestaComparable[]) {
  const enMxn = lista.filter((p) => (p.moneda || "MXN") === "MXN")
  const precios = enMxn.map((p) => p.precio).sort((a, b) => a - b)
  const mediana = precios.length ? precios[Math.floor(precios.length / 2)] : 0
  const minDias = Math.min(...lista.map((p) => p.dias))
  const notas = lista.map((p) => {
    const n: string[] = []
    if ((p.moneda || "MXN") !== "MXN") n.push(`Cotiza en ${p.moneda}: conviértelo a pesos para comparar.`)
    else if (mediana && precios.length >= 2) {
      const dif = Math.round(((p.precio - mediana) / mediana) * 100)
      if (dif <= -25) n.push(`Precio ${-dif}% abajo de la mediana: pregunta qué incluye y qué no.`)
      else if (dif >= 25) n.push(`Precio ${dif}% arriba de la mediana.`)
    }
    if (p.dias === minDias && lista.length > 1) n.push("Es la entrega más rápida.")
    if (p.anticipo_pct && p.anticipo_pct < 100) n.push(`Pide ${p.anticipo_pct}% de anticipo.`)
    if (p.verificado) n.push("Taller verificado por HETNA.")
    if (!p.calificacion) n.push("Todavía no tiene calificaciones en HETNA.")
    return { id: p.id, notas: n, faltan: omisiones(p) }
  })
  return { mediana: mediana || null, notas }
}

/** Huella de las propuestas: si cambia, el resumen de la IA se recalcula. */
export const huellaPropuestas = (lista: PropuestaComparable[]) =>
  lista
    .map((p) => [p.id, p.precio, p.dias, p.garantia, p.condiciones_pago, p.materiales, p.operaciones, p.fecha_entrega].join("|"))
    .sort()
    .join("#")

// Fase 4 (enero 2027): la vigencia se mostraba pero no se revisaba al elegir.
// Cuenta desde la última vez que el taller tocó su propuesta (mandarla,
// corregirla o volver a mandarla igual confirma el precio).
export const DIAS_VIGENCIA_OMISION = 15
export function venceEn(p: { vigencia_dias?: number | string | null; updated_at?: unknown; created_at?: unknown }): Date | null {
  const desde = new Date((p.updated_at || p.created_at) as any).getTime()
  if (!Number.isFinite(desde)) return null
  const dias = Number(p.vigencia_dias) > 0 ? Number(p.vigencia_dias) : DIAS_VIGENCIA_OMISION
  return new Date(desde + dias * 864e5)
}
export const propuestaVencida = (p: Parameters<typeof venceEn>[0], ahora = Date.now()): boolean => {
  const v = venceEn(p)
  return v ? ahora > v.getTime() : false
}
