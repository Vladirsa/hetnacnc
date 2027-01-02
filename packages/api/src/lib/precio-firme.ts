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
import { FORMULAS_ESTIMABLES, MATERIALES_3D, esMaterial3D, estimar, type Medidas } from "./cotizador-motor"
import { sinPrueba } from "./taller-prueba"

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
    pendientes: await pendientesDeConfirmar(knex, seller.id).catch(() => []),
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
export type DatosOferta = { s: string; t: string; n?: string; v: ServicioPF; m: Medidas; c: number; total: number; sub: number; iva: number; dias: number; exp: number }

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
  // Fase 21: impresión 3D con material, relleno y color que elige el cliente
  ...(esMaterial3D(m?.material) ? { material: m.material } : {}),
  ...(Number(m?.relleno_pct) >= 5 && Number(m?.relleno_pct) <= 100 ? { relleno_pct: Math.round(Number(m.relleno_pct) / 5) * 5 } : {}),
  ...(typeof m?.color === "string" && m.color.trim() ? { color: m.color.trim().replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 20) } : {}),
})

/** Fase 21: "PETG negro, relleno 50 %" para la solicitud del taller; "" si no eligió nada. Pura. */
export function opciones3D(m: Medidas): string {
  const partes = [
    esMaterial3D(m.material) ? MATERIALES_3D[m.material].nombre : "",
    m.color ? String(m.color).toLowerCase() : "",
  ].filter(Boolean).join(" ")
  return [partes, m.relleno_pct ? `relleno ${m.relleno_pct} %` : ""].filter(Boolean).join(", ")
}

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
    .whereRaw(sinPrueba("s"))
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
        const datos: DatosOferta = { s: f.seller_id, t: o.tipo_id, n: o.tipo_nombre, v: p.servicio, m: p.medidas, c: cantidad, total, sub: r.recomendado, iva: r.iva, dias: o.dias, exp: Date.now() + VIGENCIA_MS }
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

// ── Solicitudes con precio firme (partes 2 y 3) ─────────────────────────
// Columnas en la solicitud: precio_firme (marca), confirmar_antes (12 h desde el
// pago), confirmada_en y aviso_vencido (para no avisar dos veces).
let listoSol = false
export async function asegurarColumnasPF(knex: any) {
  if (listoSol) return
  const { T_SOLICITUD } = require("./licitacion")
  for (const [col, tipo] of [["precio_firme", "boolean"], ["confirmar_antes", "fecha"], ["confirmada_en", "fecha"], ["aviso_vencido", "fecha"]] as const) {
    if (!(await knex.schema.hasColumn(T_SOLICITUD, col)))
      await knex.schema.alterTable(T_SOLICITUD, (t: any) => (tipo === "boolean" ? t.boolean(col).nullable() : t.timestamp(col, { useTz: true }).nullable()))
  }
  listoSol = true
}

export async function marcarPrecioFirme(knex: any, solicitudId: string) {
  await asegurarColumnasPF(knex)
  const { T_SOLICITUD } = require("./licitacion")
  await knex(T_SOLICITUD).where({ id: solicitudId }).update({ precio_firme: true })
}

// ── Parte 3: el taller confirma en 12 horas ─────────────────────────────
const hora = (d: Date) => d.toLocaleString("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })

async function whatsappA(numero: string | null | undefined, texto: string) {
  const { enviarTexto, normalizarNumero, whatsappListo } = require("./whatsapp")
  const n = normalizarNumero(String(numero || ""))
  if (!n || !whatsappListo()) return false
  await enviarTexto(n, texto).catch(() => null)
  return true
}

async function telegramVlado(knex: any, texto: string) {
  await require("./social-telegram").mandarPrivado(knex, { texto }).catch(() => null)
}

/** Primer pago aprobado de un pedido con precio firme: arranca el reloj de 12 horas y le avisa al taller. */
export async function alPagarPrecioFirme(knex: any, s: any, p: any, logger?: any) {
  await asegurarColumnasPF(knex)
  const { T_SOLICITUD, folioTexto, VENDOR_URL, marco, boton } = require("./licitacion")
  const fila = await knex(T_SOLICITUD).where({ id: s.id }).first("precio_firme", "confirmar_antes")
  if (!fila?.precio_firme || fila.confirmar_antes) return false
  const limite = new Date(Date.now() + HORAS_CONFIRMAR * 3600_000)
  await knex(T_SOLICITUD).where({ id: s.id }).update({ confirmar_antes: limite })
  const folio = folioTexto(s.folio)
  const liga = `${VENDOR_URL}/precio-firme`
  const texto = `⚡ Precio firme ${folio} PAGADO (${s.trabajo?.servicio || ""} · ${s.trabajo?.cantidad || 1} pzas · $${Number(p?.precio || 0).toLocaleString("es-MX")}).\nConfírmalo antes del ${hora(limite)} o pasa a otro taller:\n${liga}`
  const v = await knex("seller").where({ id: p.seller_id }).first("phone", "email", "name").catch(() => null)
  await whatsappA(v?.phone, texto)
  await require("./push")
    .pushATalleres(knex, [p.seller_id], { titulo: "⚡ Confirma tu pedido con precio firme", cuerpo: `${folio}: tienes ${HORAS_CONFIRMAR} horas para confirmarlo.`, url: "/seller/precio-firme", etiqueta: `pf-${s.id}` }, logger)
    .catch(() => null)
  if (v?.email)
    await require("./resend")
      .sendEmail({
        to: v.email,
        subject: `[${folio}] Confirma tu pedido con precio firme (${HORAS_CONFIRMAR} h)`,
        html: marco(
          "Te pagaron un pedido con precio firme",
          `<p style="color:#40403A">El cliente ya pagó <strong>${folio}</strong> al precio calculado con tus tarifas. Confírmalo antes del <strong>${hora(limite)}</strong>; si no, el pedido pasa a otro taller.</p>` +
            boton("Confirmar en mi panel", liga)
        ),
      })
      .catch(() => null)
  logger?.info?.(`[precio-firme] ${folio}: pagado, confirmar antes de ${limite.toISOString()}`)
  return true
}

/** Pedidos pagados que el taller todavía tiene que confirmar. */
export async function pendientesDeConfirmar(knex: any, sellerId: string) {
  await asegurarColumnasPF(knex)
  const { T_SOLICITUD, T_PROPUESTA, folioTexto } = require("./licitacion")
  const filas = (await knex(`${T_SOLICITUD} as s`)
    .join(`${T_PROPUESTA} as p`, "p.id", "s.propuesta_elegida")
    .where("p.seller_id", sellerId)
    .where("s.precio_firme", true)
    .whereNotNull("s.confirmar_antes")
    .whereNull("s.confirmada_en")
    .whereNull("s.aviso_vencido")
    .orderBy("s.confirmar_antes", "asc")
    .select("s.id", "s.folio", "s.trabajo", "s.confirmar_antes", "p.precio", "p.dias")) as any[]
  return filas.map((f) => ({
    id: f.id,
    folio: folioTexto(f.folio),
    servicio: f.trabajo?.servicio || "",
    tipo: f.trabajo?.material || "",
    cantidad: f.trabajo?.cantidad || "1",
    medidas: f.trabajo?.medidas || "",
    precio: Number(f.precio),
    dias: f.dias,
    confirmar_antes: new Date(f.confirmar_antes).toISOString(),
  }))
}

/** El taller confirma: se le avisa al cliente. */
export async function confirmarPrecioFirme(knex: any, sellerId: string, solicitudId: string, logger?: any) {
  await asegurarColumnasPF(knex)
  const { T_SOLICITUD, T_PROPUESTA, folioTexto, ligaPropuestas, marco, boton } = require("./licitacion")
  const s = await knex(`${T_SOLICITUD} as s`)
    .join(`${T_PROPUESTA} as p`, "p.id", "s.propuesta_elegida")
    .join("seller as v", "v.id", "p.seller_id")
    .where({ "s.id": solicitudId, "p.seller_id": sellerId, "s.precio_firme": true })
    .first("s.*", "p.dias", "v.name as taller")
  if (!s) throw Object.assign(new Error("No encontramos ese pedido."), { status: 404 })
  if (s.confirmada_en) return { ok: true, ya: true }
  if (s.aviso_vencido) throw Object.assign(new Error("Se venció el tiempo para confirmarlo; HETNA ya está buscando otro taller. Escríbenos si quieres hacerlo."), { status: 409 })
  if (!s.confirmar_antes) throw Object.assign(new Error("Este pedido todavía no se paga."), { status: 409 })
  const n = await knex(T_SOLICITUD).where({ id: s.id }).whereNull("confirmada_en").whereNull("aviso_vencido").update({ confirmada_en: new Date() })
  if (!n) return { ok: true, ya: true }
  const folio = folioTexto(s.folio)
  await whatsappA(s.contacto?.whatsapp || s.contacto?.telefono, `✅ ${s.taller} confirmó tu pedido ${folio}. Entrega estimada: ${s.dias} días. Ver tu pedido: ${ligaPropuestas(s.token)}`)
  if (s.contacto?.email)
    await require("./resend")
      .sendEmail({
        to: s.contacto.email,
        subject: `[${folio}] ${s.taller} confirmó tu pedido`,
        html: marco("¡Tu pedido está confirmado!", `<p style="color:#40403A">${s.taller} confirmó tu pedido con precio firme y empieza a fabricarlo. Entrega estimada: ${s.dias} días.</p>` + boton("Ver mi pedido", ligaPropuestas(s.token))),
      })
      .catch(() => null)
  logger?.info?.(`[precio-firme] ${folio}: confirmado por el taller`)
  return { ok: true }
}

/** Job: pedidos pagados que no se confirmaron a tiempo. Avisa a HETNA, al cliente y al taller (una vez). */
export async function revisarVencidos(knex: any, logger?: any) {
  await asegurarColumnasPF(knex)
  const { T_SOLICITUD, T_PROPUESTA, folioTexto, ligaPropuestas, marco } = require("./licitacion")
  const filas = (await knex(`${T_SOLICITUD} as s`)
    .join(`${T_PROPUESTA} as p`, "p.id", "s.propuesta_elegida")
    .join("seller as v", "v.id", "p.seller_id")
    .where("s.precio_firme", true)
    .whereNull("s.confirmada_en")
    .whereNull("s.aviso_vencido")
    .where("s.confirmar_antes", "<", new Date())
    .limit(50)
    .select("s.*", "p.precio", "v.name as taller", "v.email as taller_email")) as any[]
  for (const s of filas) {
    const n = await knex(T_SOLICITUD).where({ id: s.id }).whereNull("aviso_vencido").whereNull("confirmada_en").update({ aviso_vencido: new Date() })
    if (!n) continue
    const folio = folioTexto(s.folio)
    const cliente = [s.contacto?.nombre, s.contacto?.whatsapp || s.contacto?.telefono, s.contacto?.email].filter(Boolean).join(" · ")
    await telegramVlado(
      knex,
      `⚠️ Precio firme ${folio}: ${s.taller} NO confirmó en ${HORAS_CONFIRMAR} h.\nPagado: $${Number(s.precio).toLocaleString("es-MX")}\nCliente: ${cliente}\nOfrécele otro taller o devuélvele su dinero desde Mercado Pago/Stripe.`
    )
    const leads = process.env.HETNA_LEADS_EMAIL
    if (leads)
      await require("./resend")
        .sendEmail({ to: leads, subject: `[${folio}] Precio firme sin confirmar: reasignar o devolver`, html: marco("El taller no confirmó a tiempo", `<p>${s.taller} no confirmó en ${HORAS_CONFIRMAR} horas. Pagado: $${Number(s.precio).toLocaleString("es-MX")}. Cliente: ${cliente}.</p><p>Ofrécele otro taller o devuélvele su dinero.</p>`) })
        .catch(() => null)
    await whatsappA(
      s.contacto?.whatsapp || s.contacto?.telefono,
      `Hola, el taller de tu pedido ${folio} no confirmó a tiempo. Tu dinero está seguro: en breve te escribimos para ofrecerte otro taller o devolvértelo. Tu pedido: ${ligaPropuestas(s.token)}`
    )
    if (s.contacto?.email)
      await require("./resend")
        .sendEmail({ to: s.contacto.email, subject: `[${folio}] Estamos buscando otro taller para tu pedido`, html: marco("Tu dinero está seguro", `<p style="color:#40403A">El taller no confirmó tu pedido a tiempo. En breve te escribimos para ofrecerte otro taller o devolverte tu dinero.</p>`) })
        .catch(() => null)
    if (s.taller_email)
      await require("./resend")
        .sendEmail({ to: s.taller_email, subject: `[${folio}] Se venció el tiempo para confirmar`, html: marco("El pedido pasó a otro taller", `<p style="color:#40403A">No confirmaste el pedido con precio firme ${folio} en ${HORAS_CONFIRMAR} horas, así que HETNA lo está pasando a otro taller. Si lo puedes hacer, escríbenos de inmediato.</p>`) })
        .catch(() => null)
    logger?.warn?.(`[precio-firme] ${folio}: vencido sin confirmar`)
  }
  return filas.length
}
