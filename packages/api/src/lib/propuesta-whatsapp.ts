// Propuesta por WhatsApp: el taller contesta el aviso con "1500, 3 días" (o
// "HET-00123 1500 3 días") y, tras confirmar con SÍ, queda su propuesta sin
// abrir el panel. Para que el cliente compare igual que con las del panel:
//   - garantía, condiciones de pago, vigencia, envío y anticipo salen
//     de la ÚLTIMA propuesta que ese taller mandó. Si nunca ha mandado una, el
//     WhatsApp le pregunta una sola vez su garantía y su forma de pago (dic
//     2026; antes se le mandaba al panel) y desde la siguiente ya no pregunta;
//   - material: el que pidió el cliente; fecha de entrega: hoy + días hábiles.
// Sólo números de taller verificados. Sólo propuestas nuevas (corregir, en el
// panel). Mismas reglas que el panel: abierta, privada/NDA, verificados, cupo.
import { servicioTalleres } from "./alta-taller"
import { T_AVISO } from "./difusion"
import { PAGO_POR_HETNA, cobraSiempreHetna } from "./fase4"
import { T_PROPUESTA, T_SOLICITUD, VENDOR_URL, folioTexto, nuevoId, recibePropuestas } from "./licitacion"
import { cupoLicitacion, mensajeSinCupo } from "./licitacion-plan"
import { faltaNda, relacionTaller, tallerPuedeVer } from "./licitacion-privacidad"
import { avisarPropuestaNueva } from "./propuesta-aviso"
import { cambiarEtapa, etapaDe } from "./seguimiento"
import { T_WA, enviarTexto, normalizarNumero } from "./whatsapp"
import { type Cotizacion, leerCotizacion, totalesCotizacion } from "./cotizacion-propuesta"
import { asegurarPropuestaFormal } from "./licitacion-propuesta"

export const T_WA_PROPUESTA = "hetna_wa_propuesta"
export const MIN_CONFIRMAR = 30
const HORAS_AVISO = 72

const numero = (s: string) => Number(s.replace(/[$,\s]/g, ""))

/** "1500, 3 días" · "$1,500 en 3 dias" · "HET-00123 900 2 días" → { precio, dias, folio }. Pura. */
export function parsearCotizacion(texto: string): { precio: number; dias: number; folio: number | null } | null {
  const t = String(texto || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  if (t.length > 160) return null
  const fm = t.match(/\bhet-?\s?(\d{1,7})\b/)
  const folio = fm ? Number(fm[1]) : null
  const sinFolio = fm ? t.replace(fm[0], " ") : t
  const dm = sinFolio.match(/(\d{1,3})\s*(?:dias?|d)\b/)
  if (!dm) return null
  const dias = Number(dm[1])
  const resto = sinFolio.replace(dm[0], " ")
  const pm = resto.match(/\$?\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?/)
  if (!pm) return null
  const precio = numero(pm[0])
  // Estricto: aparte de precio, días y folio sólo palabras de relleno. Así una
  // pregunta ("¿cuánto cuesta el plan de 300 por 30 días?") no se toma como propuesta.
  const sobra = resto
    .replace(pm[0], " ")
    .replace(/\b(precio|costo|total|entrega|entregamos|tiempo|en|de|a|y|con|sin|iva|incluido|mas|mxn|pesos|habiles|aprox|cotizo|propuesta|son|serian|seria|por|pieza|piezas|lote|todo)\b/g, " ")
    .replace(/[\s,.:;\-$+()!¡]/g, "")
  if (sobra.length) return null
  if (!(precio >= 10 && precio <= 50_000_000) || !(dias >= 1 && dias <= 365)) return null
  return { precio, dias, folio }
}

/**
 * Fase 19: cotización por conceptos en un solo mensaje de WhatsApp, un renglón
 * por cosa (el folio es opcional):
 *
 *   HET-00123
 *   Corte láser MDF 6 mm 10 x 45
 *   Diseño del archivo 300
 *   Envío 150
 *   + IVA
 *   3 días
 *
 * Concepto: "descripción CANTIDAD x PRECIO" o "descripción PRECIO" (cantidad 1).
 * "Envío/flete X" es el envío; "+ IVA" o "más IVA" suma el 16 %. El total sale
 * igual que en el panel (lib/cotizacion-propuesta.ts) y es el precio. Pura.
 */
export function parsearConceptosWa(texto: string): { precio: number; dias: number; folio: number | null; cotizacion: Cotizacion } | null {
  const crudo = String(texto || "")
  if (crudo.length > 2000) return null
  const lineas = crudo.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lineas.length < 2) return null
  let folio: number | null = null
  let dias: number | null = null
  let envio = 0
  let masIva = false
  const conceptos: { descripcion: string; cantidad: number; precio_unitario: number }[] = []
  for (const original of lineas) {
    const l = original.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    const fm = l.match(/^het-?\s?(\d{1,7})$/)
    if (fm) { folio = Number(fm[1]); continue }
    const dm = l.match(/^(?:entrega\s+(?:en\s+)?)?(\d{1,3})\s*(?:dias?|d)(?:\s+habiles)?\.?$/)
    if (dm) { dias = Number(dm[1]); continue }
    if (/^(\+|mas|más)\s*iva\.?$/.test(l)) { masIva = true; continue }
    if (/^iva\s+incluido\.?$/.test(l)) { masIva = false; continue }
    const em = l.match(/^(?:envio|flete)\s*:?\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/)
    if (em) { envio = numero(em[0].replace(/^[^\d$]+/, "")); continue }
    // "descripción 10 x 45" (cantidad por precio unitario)
    const cm = original.match(/^(.*?[A-Za-zÁÉÍÓÚáéíóúÑñ].*?)\s+(\d+(?:\.\d+)?)\s*[x×*]\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?$/)
    if (cm) {
      conceptos.push({ descripcion: cm[1].replace(/[:\-–]+$/, "").trim(), cantidad: Number(cm[2]), precio_unitario: numero(cm[3] + (cm[4] || "")) })
      continue
    }
    // "descripción 300" (una pieza)
    const um = original.match(/^(.*?[A-Za-zÁÉÍÓÚáéíóúÑñ].*?)\s*[:\-–]?\s*\$\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?$|^(.*?[A-Za-zÁÉÍÓÚáéíóúÑñ].*?)\s+(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?$/)
    if (um) {
      const desc = (um[1] ?? um[4] ?? "").replace(/[:\-–]+$/, "").trim()
      const monto = numero((um[2] ?? um[5] ?? "") + ((um[3] ?? um[6]) || ""))
      conceptos.push({ descripcion: desc, cantidad: 1, precio_unitario: monto })
      continue
    }
    // Un renglón que no es nada de lo anterior: no es una cotización (puede ser una pregunta)
    return null
  }
  if (!conceptos.length || dias == null || !(dias >= 1 && dias <= 365)) return null
  const r = leerCotizacion({ conceptos, envio, mas_iva: masIva })
  if (r.error || !r.cotizacion || !r.totales) return null
  if (!(r.totales.total >= 10 && r.totales.total <= 50_000_000)) return null
  return { precio: r.totales.total, dias, folio, cotizacion: r.cotizacion }
}

/** Una cotización por WhatsApp: "1500, 3 días" o la lista de conceptos (Fase 19). Pura. */
export const leerCotizacionWa = (texto: string): { precio: number; dias: number; folio: number | null; cotizacion?: Cotizacion } | null =>
  parsearCotizacion(texto) || parsearConceptosWa(texto)

export const esConfirmacion = (t: string) => /^\s*(si|sí|confirmo|confirmar|ok|va|dale)\s*[.!]*\s*$/i.test(String(t || ""))
export const esCancelacion = (t: string) => /^\s*(no|cancelar|cancela)\s*[.!]*\s*$/i.test(String(t || ""))

/** Fecha de entrega: hoy + días hábiles (sin sábado ni domingo). Pura. */
export function fechaHabil(dias: number, desde = new Date()): string {
  const d = new Date(desde)
  let quedan = dias
  while (quedan > 0) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0 && d.getDay() !== 6) quedan--
  }
  return d.toISOString().slice(0, 10)
}

let listo = false
async function asegurar(knex: any) {
  if (listo) return
  // Fase 19: la propuesta se guarda con la columna "cotizacion" (y las demás de la propuesta formal)
  await asegurarPropuestaFormal(knex)
  if (!(await knex.schema.hasTable(T_WA_PROPUESTA))) {
    await knex.schema.createTable(T_WA_PROPUESTA, (t: any) => {
      t.text("numero").primary()
      t.text("seller_id").notNullable()
      t.text("solicitud_id").notNullable()
      t.jsonb("datos").notNullable()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  // Primera propuesta: en qué pregunta va ("garantia" | "pago"; null = falta el SÍ)
  if (!(await knex.schema.hasColumn(T_WA_PROPUESTA, "paso"))) {
    await knex.schema.alterTable(T_WA_PROPUESTA, (t: any) => t.text("paso").nullable())
  }
  listo = true
}

// Primera propuesta por WhatsApp: dos preguntas antes de confirmar
export const PREGUNTA_GARANTIA =
  "Es tu primera propuesta por aquí. Dos preguntas que guardo para las siguientes (ya no te las vuelvo a hacer):\n\n" +
  "1/2 ¿Qué garantía das? Ej.: Reposición sin costo por defecto de fabricación en 90 días.\n\nEscribe NO para cancelar."
export const PREGUNTA_PAGO =
  "2/2 ¿Cómo se paga? Ej.: Pago completo dentro de HETNA al confirmar el pedido; factura CFDI."

/** Respuesta libre a garantía o forma de pago: texto con sentido, sin ser otra cotización. Pura. */
export function respuestaLibre(texto: string): string | null {
  const t = String(texto || "").replace(/\s+/g, " ").trim()
  if (t.length < 4 || t.length > 300) return null
  if (!/[a-záéíóúñ]{3}/i.test(t)) return null
  // Fase 19: la lista de conceptos se revisa con sus renglones (antes de juntarlos)
  if (esConfirmacion(t) || esCancelacion(t) || leerCotizacionWa(t) || parsearConceptosWa(String(texto || ""))) return null
  return t
}

/** Datos de la propuesta por WhatsApp: precio y días del taller, lo demás de su base. Pura. */
export function datosPropuesta(
  c: { precio: number; dias: number; cotizacion?: Cotizacion | null },
  base: { garantia: string; condiciones_pago: string; vigencia_dias?: number | null; incluye_envio?: string | null; anticipo_pct?: number | null; moneda?: string | null; materiales?: string | null },
  trabajo: { material?: string; servicio?: string },
  hoy = new Date(),
  siempreHetna = cobraSiempreHetna()
) {
  // Su última propuesta pedía anticipo y ahora cobra HETNA: ya no aplica
  const pedia = Number(base.anticipo_pct) > 0 && Number(base.anticipo_pct) < 100
  return {
    precio: c.precio,
    dias: c.dias,
    vigencia_dias: Number(base.vigencia_dias) || 15,
    // Fase 19: con costo de envío en sus conceptos, el precio ya lo incluye
    incluye_envio: c.cotizacion?.envio ? "si" : base.incluye_envio || "no",
    cotizacion: c.cotizacion ? JSON.stringify(c.cotizacion) : null,
    condiciones: "",
    // Si cobra HETNA el anticipo es 100 %; si no, se respeta lo de su última propuesta
    anticipo_pct: siempreHetna ? 100 : Number(base.anticipo_pct) || 100,
    // Fase 14: siempre en pesos, aunque su última propuesta estuviera en dólares
    moneda: "MXN",
    materiales: trabajo.material ? `${String(trabajo.material).slice(0, 200)} (el que pidió el cliente)` : String(base.materiales || "Según la solicitud").slice(0, 600),
    operaciones: trabajo.servicio ? String(trabajo.servicio).slice(0, 200) : null,
    fecha_entrega: fechaHabil(c.dias, hoy),
    condiciones_pago: siempreHetna && pedia ? PAGO_POR_HETNA : base.condiciones_pago,
    garantia: base.garantia,
    observaciones: null,
  }
}

const pesos = (n: number, moneda = "MXN") => `$${n.toLocaleString("es-MX")} ${moneda}`
const ligaPanel = (solId: string) => `${VENDOR_URL}/solicitudes?cotizar=${encodeURIComponent(solId)}`

/** Solicitudes abiertas que le llegaron a este taller en las últimas 72 h y que todavía no cotiza. */
async function candidatas(knex: any, sellerId: string) {
  const desde = new Date(Date.now() - HORAS_AVISO * 3_600_000)
  return (await knex(`${T_AVISO} as a`)
    .join(`${T_SOLICITUD} as s`, "s.id", "a.solicitud_id")
    .where("a.seller_id", sellerId)
    .where("a.created_at", ">=", desde)
    .where("s.estado", "abierta")
    .whereNotExists(knex(T_PROPUESTA).whereRaw(`${T_PROPUESTA}.solicitud_id = s.id`).where(`${T_PROPUESTA}.seller_id`, sellerId).select(knex.raw("1")))
    .groupBy("s.id")
    .orderByRaw("max(a.created_at) desc")
    .limit(5)
    .select("s.id")
    .catch(() => [])) as { id: string }[]
}

/** Revisa que el taller pueda proponer en la solicitud. Devuelve el motivo si no. */
async function puedeProponer(scope: any, knex: any, s: any, sellerId: string): Promise<string | null> {
  if (!s || s.estado !== "abierta" || !recibePropuestas(s)) return "Esa solicitud ya cerró a propuestas nuevas."
  if (s.modo === "directa" && s.taller_id !== sellerId) return "Esa solicitud es para otro taller."
  if (await knex(T_PROPUESTA).where({ solicitud_id: s.id, seller_id: sellerId }).first("id")) return "Ya mandaste propuesta a esa solicitud. Para cambiarla, entra a tu panel."
  if (s.solo_verificados) {
    const yo = await knex("seller").where({ id: sellerId }).first("metadata")
    if (!(yo?.metadata?.verificado === true || yo?.metadata?.verificado === "true")) return "El cliente pidió sólo talleres verificados. Verifica tu taller desde tu panel → Verificación."
  }
  const rel = await relacionTaller(knex, s, sellerId)
  if (!tallerPuedeVer(s, rel)) return "Esa licitación es privada: sólo participan los talleres invitados."
  if (faltaNda(s, rel)) return "Ese cliente pide acuerdo de confidencialidad: acéptalo en tu panel y cotiza ahí."
  if (s.modo !== "directa") {
    const seller = await servicioTalleres(scope).retrieveSeller(sellerId).catch(() => null)
    const cupo = seller ? await cupoLicitacion(knex, sellerId, seller as any).catch(() => null) : null
    if (cupo && cupo.quedan === 0) return mensajeSinCupo(cupo)
  }
  return null
}

/** Fase 19: los conceptos como los verá el cliente, para confirmarlos. Pura. */
export function conceptosTexto(v: unknown): string {
  let c: Cotizacion | null = null
  try {
    c = typeof v === "string" ? JSON.parse(v) : (v as Cotizacion) || null
  } catch {
    c = null
  }
  if (!c?.conceptos?.length) return ""
  const t = totalesCotizacion(c)
  const filas = c.conceptos.map((x) => `• ${x.descripcion}: ${x.cantidad} × ${pesos(x.precio_unitario)}`).join("\n")
  return `${filas}\n${t.envio ? `• Envío: ${pesos(t.envio)}\n` : ""}${c.mas_iva ? `• IVA 16 %: ${pesos(t.iva)}\n` : ""}`
}

/** Mensaje de "¿Mando esta propuesta?" con lo que verá el cliente. Pura. */
export function resumenConfirmar(s: { folio: number | string; trabajo?: any }, datos: ReturnType<typeof datosPropuesta>) {
  const t = s.trabajo || {}
  return (
    `¿Mando esta propuesta?\n\n${folioTexto(s.folio)}${t.servicio ? ` · ${t.servicio}` : ""}${t.material ? ` · ${t.material}` : ""}\n` +
    conceptosTexto(datos.cotizacion) +
    `💲 ${pesos(datos.precio, datos.moneda)} (total con IVA)\n📅 ${datos.dias} días hábiles · entrega ${datos.fecha_entrega}\n` +
    `🛡 Garantía: ${String(datos.garantia).slice(0, 120)}\n💳 Pago: ${String(datos.condiciones_pago).slice(0, 120)}\n\n` +
    `Responde SÍ para enviarla o NO para cancelar (vale 30 min).`
  )
}

/**
 * Atiende un mensaje de WhatsApp si es una propuesta (o su confirmación) de un
 * taller verificado. Devuelve true si lo manejó.
 */
export async function atenderPropuestaWhatsapp(scope: any, knex: any, logger: any, m: { numero: string; texto?: string }): Promise<boolean> {
  if (process.env.PROPUESTA_WHATSAPP === "0") return false
  const num = normalizarNumero(m.numero)
  const texto = String(m.texto || "").trim()
  if (!num || !texto) return false
  const wa = await knex(T_WA).where({ numero: num }).first().catch(() => null)
  if (!wa?.seller_id || !wa.verificado_en) return false
  await asegurar(knex)
  const sellerId = String(wa.seller_id)

  // Propuesta pendiente de este número (preguntas de la primera vez o el SÍ)
  const pend = await knex(T_WA_PROPUESTA).where({ numero: num }).first()
  const vigente = pend && Date.now() - new Date(pend.created_at).getTime() < MIN_CONFIRMAR * 60_000

  // 1a) Primera propuesta: contesta la garantía o la forma de pago
  if (pend?.paso && vigente) {
    if (esCancelacion(texto)) {
      await knex(T_WA_PROPUESTA).where({ numero: num }).del()
      await enviarTexto(num, "Listo, no se mandó la propuesta.").catch(() => null)
      return true
    }
    // Una cotización nueva en medio de las preguntas: se atiende como nueva (abajo)
    if (!leerCotizacionWa(texto)) {
      const r = respuestaLibre(texto)
      if (!r) {
        await enviarTexto(num, `No te entendí. ${pend.paso === "garantia" ? PREGUNTA_GARANTIA.split("\n\n")[1] : PREGUNTA_PAGO} (o NO para cancelar)`).catch(() => null)
        return true
      }
      const sol = await knex(T_SOLICITUD).where({ id: pend.solicitud_id }).first()
      if (pend.paso === "garantia") {
        await knex(T_WA_PROPUESTA).where({ numero: num }).update({ datos: { ...pend.datos, garantia: r }, paso: "pago", created_at: new Date() })
        await enviarTexto(num, PREGUNTA_PAGO).catch(() => null)
        return true
      }
      const d = datosPropuesta({ precio: Number(pend.datos.precio), dias: Number(pend.datos.dias), cotizacion: pend.datos.cotizacion || null }, { garantia: pend.datos.garantia, condiciones_pago: r }, sol?.trabajo || {})
      await knex(T_WA_PROPUESTA).where({ numero: num }).update({ datos: d, paso: null, created_at: new Date() })
      await enviarTexto(num, resumenConfirmar(sol || { folio: 0 }, d)).catch(() => null)
      return true
    }
  }
  // 1b) Confirmación o cancelación de una propuesta pendiente
  if (pend && !pend.paso && (esConfirmacion(texto) || esCancelacion(texto))) {
    await knex(T_WA_PROPUESTA).where({ numero: num }).del()
    if (esCancelacion(texto)) {
      await enviarTexto(num, "Listo, no se mandó la propuesta.").catch(() => null)
      return true
    }
    if (!vigente) {
      await enviarTexto(num, "Esa propuesta ya venció (30 min). Vuelve a mandar precio y días, por ejemplo: 1500, 3 días.").catch(() => null)
      return true
    }
    const s = await knex(T_SOLICITUD).where({ id: pend.solicitud_id }).first()
    const motivo = await puedeProponer(scope, knex, s, sellerId)
    if (motivo) {
      await enviarTexto(num, motivo).catch(() => null)
      return true
    }
    const d = pend.datos
    const propuestaId = nuevoId("prop")
    await knex(T_PROPUESTA).insert({ id: propuestaId, solicitud_id: s.id, seller_id: sellerId, ...d, updated_at: knex.fn.now() })
    if (etapaDe(s) === "enviada_talleres") {
      await cambiarEtapa(knex, s, "cotizada", { actor: "taller", correo: false }).catch(() => null)
    }
    await avisarPropuestaNueva(knex, logger, s, { id: propuestaId, precio: Number(d.precio), moneda: d.moneda || "MXN", dias: Number(d.dias) })
    await enviarTexto(num, `✅ Propuesta enviada para ${folioTexto(s.folio)}. Le avisamos al cliente. Si quieres corregirla: ${ligaPanel(s.id)}`).catch(() => null)
    logger?.info?.(`[propuesta-whatsapp] ${folioTexto(s.folio)}: propuesta del taller ${sellerId}`)
    return true
  }

  // 2) ¿Es una cotización? ("1500, 3 días" o la lista de conceptos, Fase 19)
  const c = leerCotizacionWa(texto)
  if (!c) return false

  // ¿A cuál solicitud?
  let s: any = null
  if (c.folio) {
    s = await knex(T_SOLICITUD).where({ folio: c.folio }).first()
    if (!s) {
      await enviarTexto(num, `No encontré la solicitud ${folioTexto(c.folio)}. Revisa el folio.`).catch(() => null)
      return true
    }
  } else {
    const cands = await candidatas(knex, sellerId)
    if (!cands.length) {
      await enviarTexto(num, "No tienes solicitudes recientes sin cotizar. Escribe el folio con tu precio, por ejemplo: HET-00123 1500, 3 días.").catch(() => null)
      return true
    }
    if (cands.length > 1) {
      const sols = (await knex(T_SOLICITUD).whereIn("id", cands.map((x) => x.id)).select("folio", "trabajo")) as any[]
      const lista = sols.map((x) => `• ${folioTexto(x.folio)}${x.trabajo?.servicio ? ` (${x.trabajo.servicio})` : ""}`).join("\n")
      await enviarTexto(num, `Tienes varias solicitudes sin cotizar. ¿Para cuál es? Escribe el folio con tu precio, por ejemplo: HET-00123 ${c.precio}, ${c.dias} días\n${lista}`).catch(() => null)
      return true
    }
    s = await knex(T_SOLICITUD).where({ id: cands[0].id }).first()
  }
  const motivo = await puedeProponer(scope, knex, s, sellerId)
  if (motivo) {
    await enviarTexto(num, motivo).catch(() => null)
    return true
  }

  // Datos de siempre: de su última propuesta
  const ultima = await knex(T_PROPUESTA).where({ seller_id: sellerId }).whereNotNull("garantia").whereNotNull("condiciones_pago").orderBy("created_at", "desc").first()
  if (!ultima) {
    // Primera vez: se le pregunta garantía y forma de pago aquí mismo
    await knex(T_WA_PROPUESTA)
      .insert({ numero: num, seller_id: sellerId, solicitud_id: s.id, datos: { precio: c.precio, dias: c.dias, cotizacion: c.cotizacion || null }, paso: "garantia", created_at: new Date() })
      .onConflict("numero")
      .merge()
    await enviarTexto(num, PREGUNTA_GARANTIA).catch(() => null)
    return true
  }
  const datos = datosPropuesta(c, ultima, s.trabajo || {})
  await knex(T_WA_PROPUESTA)
    .insert({ numero: num, seller_id: sellerId, solicitud_id: s.id, datos, paso: null, created_at: new Date() })
    .onConflict("numero")
    .merge()
  await enviarTexto(num, resumenConfirmar(s, datos)).catch(() => null)
  return true
}
