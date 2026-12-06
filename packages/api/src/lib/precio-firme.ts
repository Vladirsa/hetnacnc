// Precio firme HETNA (fase 1, 5 dic 2026): precio real al instante con las
// tarifas de cada taller, en vez de un rango y esperar propuestas.
//
//   1. El taller se inscribe desde su panel (/vendor/hetna-precio-firme): elige
//      qué tipos de trabajo de su app del Cotizador ofrece por servicio de HETNA
//      (corte láser, router, plasma, impresión 3D) y en cuántos días entrega.
//      Sólo puede quien tiene la app con su mismo correo (cuentaTaller).
//   2. El cliente sube su archivo en /cotizar; con las medidas que ya se leen en
//      el navegador, POST /store/precio-firme calcula el precio de cada taller
//      inscrito con SU motor (cotizador-motor: sus tarifas y costos) y devuelve
//      hasta 3, primero los de su estado. Cada oferta va firmada (HMAC, 2 horas)
//      para que el paso del pago (PR2) no confíe en el precio que mande el
//      navegador.
//   3. (PR2) Elegir y pagar crea la solicitud con la propuesta ya elegida.
//   4. (PR3) El taller tiene 12 horas para confirmar (decisión del dueño, 5 dic).
//
// La comisión es la misma de la licitación (licitacion-cobro); no hay otra aquí.
import { createHmac, timingSafeEqual } from "crypto"

import { cuentaTaller } from "./licitacion-cobro"
import { costosDe, serviciosDe, tarifasDe, tiposDe } from "./cotizador-en-linea"
import { FORMULAS_ESTIMABLES, estimar, type Medidas } from "./cotizador-motor"

export const T_PRECIO_FIRME = "hetna_precio_firme"
export const HORAS_CONFIRMAR = Number(process.env.PRECIO_FIRME_HORAS || 12)
export const MAX_OFERTAS = 3
const VIGENCIA_MS = 2 * 3600_000

/** Servicios de HETNA que tienen precio firme y la fórmula que puede calcularse con el archivo. */
export const SERVICIOS_PF = {
  laser: { nombre: "Corte láser", medidas: "2d" },
  router: { nombre: "Router CNC", medidas: "2d" },
  plasma: { nombre: "Corte plasma", medidas: "2d" },
  impresion3d: { nombre: "Impresión 3D", medidas: "3d" },
} as const
export type ServicioPF = keyof typeof SERVICIOS_PF
export const esServicioPF = (s: any): s is ServicioPF => typeof s === "string" && s in SERVICIOS_PF

export type OfertaTaller = { servicio: ServicioPF; servicio_id: string; tipo_id: string; tipo_nombre: string; dias: number }

let listo = false
export async function asegurarPrecioFirme(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_PRECIO_FIRME))) {
    await knex.schema.createTable(T_PRECIO_FIRME, (t: any) => {
      t.text("seller_id").primary()
      t.text("negocio_id").notNullable()
      t.boolean("activo").notNullable().defaultTo(false)
      t.jsonb("ofertas").notNullable().defaultTo("[]")
      t.text("estado_mx").nullable()
      t.timestamp("created_at", { useTz: true }).defaultTo(knex.fn.now())
      t.timestamp("updated_at", { useTz: true }).defaultTo(knex.fn.now())
    })
  }
  listo = true
}

const leerOfertas = (v: any): OfertaTaller[] => {
  const a = typeof v === "string" ? JSON.parse(v || "[]") : v
  return Array.isArray(a) ? a : []
}

/** Lo que ve el taller en su panel: su inscripción y los tipos de trabajo de su app que se pueden calcular. */
export async function panelPrecioFirme(knex: any, seller: { id: string; email?: string | null; metadata?: any }) {
  await asegurarPrecioFirme(knex)
  const cuenta = await cuentaTaller(seller.email, true).catch(() => null)
  const fila = await knex(T_PRECIO_FIRME).where({ seller_id: seller.id }).first()
  if (!cuenta?.negocioId)
    return { app: false, activo: false, ofertas: [], tipos: [], horas_confirmar: HORAS_CONFIRMAR, estado_mx: fila?.estado_mx || seller?.metadata?.perfil?.estado || null }
  const servicios = await serviciosDe(cuenta.negocioId)
  const tipos = (await tiposDe(servicios.map((s: any) => s.id)))
    .filter((x: any) => FORMULAS_ESTIMABLES.includes(x.formula))
    .map((x: any) => ({ ...x, servicio_nombre: servicios.find((s: any) => s.id === x.servicio_id)?.nombre || "" }))
  return {
    app: true,
    activo: Boolean(fila?.activo),
    ofertas: leerOfertas(fila?.ofertas),
    tipos,
    horas_confirmar: HORAS_CONFIRMAR,
    estado_mx: fila?.estado_mx || seller?.metadata?.perfil?.estado || null,
  }
}

/** Guarda la inscripción. Sólo se aceptan tipos de trabajo que son de su app y se pueden calcular. */
export async function guardarPrecioFirme(knex: any, seller: { id: string; email?: string | null }, b: any) {
  await asegurarPrecioFirme(knex)
  const cuenta = await cuentaTaller(seller.email, true)
  if (!cuenta.negocioId) throw Object.assign(new Error("Primero vincula la app del Cotizador con el mismo correo de tu taller."), { status: 400 })
  const servicios = await serviciosDe(cuenta.negocioId)
  const tipos = (await tiposDe(servicios.map((s: any) => s.id))).filter((x: any) => FORMULAS_ESTIMABLES.includes(x.formula))
  const ofertas: OfertaTaller[] = []
  for (const o of Array.isArray(b?.ofertas) ? b.ofertas.slice(0, 20) : []) {
    const tipo = tipos.find((x: any) => x.id === o?.tipo_id)
    if (!tipo || !esServicioPF(o?.servicio)) continue
    const dias = Math.max(1, Math.min(30, Math.round(Number(o.dias) || 3)))
    if (ofertas.some((x) => x.servicio === o.servicio && x.tipo_id === tipo.id)) continue
    ofertas.push({ servicio: o.servicio, servicio_id: tipo.servicio_id, tipo_id: tipo.id, tipo_nombre: String(tipo.nombre).slice(0, 80), dias })
  }
  const activo = Boolean(b?.activo) && ofertas.length > 0
  const estado_mx = String(b?.estado_mx || "").trim().slice(0, 40) || null
  await knex(T_PRECIO_FIRME)
    .insert({ seller_id: seller.id, negocio_id: cuenta.negocioId, activo, ofertas: JSON.stringify(ofertas), estado_mx, updated_at: new Date() })
    .onConflict("seller_id")
    .merge()
  return { activo, ofertas, estado_mx }
}

// ── Firma de las ofertas ────────────────────────────────────────────────
const secreto = () => process.env.PRECIO_FIRME_SECRETO || process.env.JWT_SECRET || process.env.COOKIE_SECRET || "hetna-precio-firme"
const b64 = (s: string) => Buffer.from(s).toString("base64url")
export type DatosOferta = { s: string; t: string; v: ServicioPF; m: Medidas; c: number; total: number; sub: number; iva: number; dias: number; exp: number }

export function firmarOferta(d: DatosOferta) {
  const cuerpo = b64(JSON.stringify(d))
  const firma = createHmac("sha256", secreto()).update(cuerpo).digest("base64url")
  return `${cuerpo}.${firma}`
}

export function leerOferta(token: string): DatosOferta | null {
  const [cuerpo, firma] = String(token || "").split(".")
  if (!cuerpo || !firma) return null
  const bien = createHmac("sha256", secreto()).update(cuerpo).digest("base64url")
  const a = Buffer.from(firma)
  const e = Buffer.from(bien)
  if (a.length !== e.length || !timingSafeEqual(a, e)) return null
  try {
    const d = JSON.parse(Buffer.from(cuerpo, "base64url").toString()) as DatosOferta
    return d.exp > Date.now() ? d : null
  } catch {
    return null
  }
}

// ── Precios para el cliente ─────────────────────────────────────────────
const num = (v: any, max: number) => Math.min(max, Math.max(0, Number(v) || 0))
export const leerMedidasPF = (m: any): Medidas => ({
  largo: num(m?.largo, 100_000),
  ancho: num(m?.ancho, 100_000),
  alto: num(m?.alto, 100_000),
  corte_mm: num(m?.corte_mm, 100_000_000),
  perforaciones: Math.round(num(m?.perforaciones, 100_000)),
  volumen_cm3: num(m?.volumen_cm3, 100_000_000),
})

const r2 = (n: number) => Math.round(n * 100) / 100
const sinAc = (s: any) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export type PrecioFirme = {
  oferta: string
  taller: { nombre: string; handle: string | null; estado_mx: string | null; logo: string | null }
  tipo: string
  subtotal: number
  iva: number
  total: number
  dias: number
  mismo_estado: boolean
}

/** Hasta 3 precios firmes para un servicio y unas medidas. Nunca inventa: si nadie puede calcularlo, lista vacía. */
export async function preciosFirmes(
  knex: any,
  p: { servicio: ServicioPF; medidas: Medidas; cantidad: number; estado_mx?: string | null },
  logger?: any
): Promise<PrecioFirme[]> {
  await asegurarPrecioFirme(knex)
  const cantidad = Math.max(1, Math.min(10000, Math.round(Number(p.cantidad) || 1)))
  const filas = (await knex(`${T_PRECIO_FIRME} as pf`)
    .join("seller as s", "s.id", "pf.seller_id")
    .where("pf.activo", true)
    .whereNull("s.deleted_at")
    .select("pf.*", "s.name as nombre", "s.handle", "s.logo", "s.status")) as any[]
  const salida: PrecioFirme[] = []
  for (const f of filas) {
    // Sólo tiendas abiertas (Mercur: seller.status = "open")
    if (f.status && f.status !== "open") continue
    const ofertas = leerOfertas(f.ofertas).filter((o) => o.servicio === p.servicio)
    let mejor: PrecioFirme | null = null
    for (const o of ofertas) {
      try {
        const [tiposSrv, { tarifas, rangos }, costos] = await Promise.all([tiposDe([o.servicio_id]), tarifasDe(o.servicio_id), costosDe(f.negocio_id)])
        const tipo = tiposSrv.find((x: any) => x.id === o.tipo_id)
        if (!tipo) continue
        const r = estimar({ tipo, tarifas, rangos, costos, medidas: p.medidas, cantidad })
        if (!r.estimable) continue
        const total = r2(r.recomendado + r.iva)
        if (mejor && total >= mejor.total) continue
        const datos: DatosOferta = { s: f.seller_id, t: o.tipo_id, v: p.servicio, m: p.medidas, c: cantidad, total, sub: r.recomendado, iva: r.iva, dias: o.dias, exp: Date.now() + VIGENCIA_MS }
        mejor = {
          oferta: firmarOferta(datos),
          taller: { nombre: f.nombre || "Taller HETNA", handle: f.handle || null, estado_mx: f.estado_mx || null, logo: f.logo || null },
          tipo: o.tipo_nombre,
          subtotal: r.recomendado,
          iva: r.iva,
          total,
          dias: o.dias,
          mismo_estado: !!p.estado_mx && sinAc(f.estado_mx) === sinAc(p.estado_mx),
        }
      } catch (e) {
        logger?.warn?.(`[precio-firme] ${f.seller_id}: ${(e as Error).message}`)
      }
    }
    if (mejor) salida.push(mejor)
  }
  return salida
    .sort((a, b) => Number(b.mismo_estado) - Number(a.mismo_estado) || a.total - b.total)
    .slice(0, MAX_OFERTAS)
}
