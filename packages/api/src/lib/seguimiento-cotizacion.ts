// @ts-nocheck
// Agente de continuidad de cotizaciones (pedido de Vlado, 30 nov 2026):
// a los 2 días de una solicitud, HETNA le escribe al cliente por WhatsApp para
// saber cómo le fue. Si ya se resolvió, se agradece y queda anotado. Si no, se
// insiste en resolverlo: se manda a más talleres (los cercanos primero), se
// vuelve a publicar en redes, se amplía el plazo si ya iba a cerrar y te llega
// el aviso por Telegram para que también busques tú.
//
// Reglas:
//   - Sólo solicitudes con WhatsApp del cliente, que no han elegido taller ni se
//     cancelaron, de 48 h a 7 días de creadas, y un solo seguimiento por solicitud.
//   - Nunca a quien pausó los avisos (BAJA o «Pausar avisos») ni a un chat que
//     está atendiendo una persona del equipo.
//   - Lunes a sábado de 10 a 19 h (Ciudad de México), máximo 25 al día.
//   SEGUIMIENTO_COTIZACION=off lo apaga.
import Anthropic from "@anthropic-ai/sdk"

import { T_PROPUESTA, T_SOLICITUD, folioTexto, ligaPropuestas } from "./licitacion"
import { IA_MODELO_WHATSAPP, modeloIA } from "./ia-modelo"

const HORAS_ESPERA = 48
const DIAS_MAX = 7
const TOPE_DIA = 25
const HORAS_RESPUESTA = 72 // tiempo para contestar el seguimiento
export const DIAS_EXTRA_PLAZO = 5

let listo = false
export async function asegurarSeguimientoCotizacion(knex: any) {
  if (listo) return
  for (const [col, tipo] of [["seg_wa_en", "timestamp"], ["seg_wa_resultado", "text"], ["seg_wa_respuesta_en", "timestamp"]] as const)
    if (!(await knex.schema.hasColumn(T_SOLICITUD, col)))
      await knex.schema.alterTable(T_SOLICITUD, (t: any) => (tipo === "timestamp" ? t.timestamp(col, { useTz: true }).nullable() : t.text(col).nullable()))
  listo = true
}

const resumen = (s: any) => {
  const t = s.trabajo || {}
  const base = String(t.descripcion || t.servicio || "su pieza").replace(/\s+/g, " ").trim()
  return base.length > 70 ? `${base.slice(0, 67).replace(/\s+\S*$/, "")}…` : base
}

/** El mensaje de seguimiento (de usted, cordial, como lo pidió Vlado). */
export function textoSeguimiento(s: any, propuestas: number) {
  const folio = folioTexto(s.folio)
  const nombre = String(s.contacto?.nombre || "").trim().split(/\s+/)[0]
  return (
    `Hola${nombre ? ` ${nombre}` : ""}, ¿qué tal? ¿Cómo está? Soy del equipo de HETNA CNC y le damos seguimiento a su solicitud de cotización *${folio}* (${resumen(s)}).\n\n` +
    (propuestas
      ? `Hasta ahora le han llegado ${propuestas} ${propuestas === 1 ? "propuesta" : "propuestas"}: ${ligaPropuestas(s.token)}\n\n`
      : "") +
    "¿Cómo le fue? ¿Ya le resolvieron? Si todavía no, permítame y la comparto con más talleres cercanos a usted para conseguirle una buena opción."
  )
}

/**
 * ¿Todavía se le puede buscar taller? No, si ya eligió, pagó o canceló, si es un
 * precio firme con un solo taller, o si espera la aprobación de su empresa. Entre
 * el seguimiento y la respuesta pasan hasta 72 h: se mira con los datos de ahora
 * (falla 28 de la auditoría del 25 dic 2026).
 */
export const sePuedeEscalar = (s: any) =>
  !!s &&
  ["abierta", "cerrada"].includes(s.estado) &&
  !s.propuesta_elegida &&
  s.pago_estado !== "pagado" &&
  s.modo !== "directa" &&
  !["aceptada", "en_produccion", "entregada", "cancelada"].includes(String(s.etapa || ""))

const horaMx = () => {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  return { h: d.getHours(), dia: d.getDay() }
}

/** Corrida del job: manda los seguimientos que tocan. */
export async function correrSeguimientos(knex: any, logger?: any, o: { forzarHora?: boolean } = {}) {
  if ((process.env.SEGUIMIENTO_COTIZACION || "").toLowerCase() === "off") return { enviados: 0 }
  const { h, dia } = horaMx()
  if (!o.forzarHora && (dia === 0 || h < 10 || h >= 19)) return { enviados: 0 }
  const { T_WA, enviarTexto, normalizarNumero, whatsappListo } = require("./whatsapp")
  if (!whatsappListo()) return { enviados: 0 }
  await asegurarSeguimientoCotizacion(knex)
  const { T_CHAT, asegurar, guardarMsg } = require("./whatsapp-bot")
  await asegurar(knex)
  const hoy = Number((await knex(T_SOLICITUD).where("seg_wa_en", ">=", knex.raw("now() - interval '20 hours'")).count({ n: "*" }).first())?.n || 0)
  let cupo = TOPE_DIA - hoy
  if (cupo <= 0) return { enviados: 0 }

  const filas = (await knex(T_SOLICITUD)
    .whereNull("seg_wa_en")
    .whereIn("estado", ["abierta", "cerrada"])
    .whereNull("propuesta_elegida")
    .whereNot({ modo: "directa" })
    .where("created_at", "<=", knex.raw(`now() - interval '${HORAS_ESPERA} hours'`))
    .where("created_at", ">=", knex.raw(`now() - interval '${DIAS_MAX} days'`))
    .whereRaw("coalesce(contacto->>'whatsapp', '') <> ''")
    .orderBy("created_at", "asc")
    .limit(60)
    .select("*")) as any[]

  let enviados = 0
  for (const s of filas) {
    if (cupo <= 0) break
    try {
      const numero = normalizarNumero(s.contacto?.whatsapp)
      if (!numero || !sePuedeEscalar(s)) continue
      const wa = await knex(T_WA).where({ numero }).first("avisos").catch(() => null)
      if (wa && wa.avisos === false) {
        await knex(T_SOLICITUD).where({ id: s.id }).update({ seg_wa_en: new Date(), seg_wa_resultado: "sin_avisos" })
        continue
      }
      const chat = await knex(T_CHAT).where({ numero }).first("pausa_hasta").catch(() => null)
      if (chat?.pausa_hasta && new Date(chat.pausa_hasta).getTime() > Date.now()) continue
      // Marcar primero: si el job corre dos veces, sólo uno manda
      const n = await knex(T_SOLICITUD).where({ id: s.id }).whereNull("seg_wa_en").update({ seg_wa_en: new Date() })
      if (!n) continue
      const propuestas = Number((await knex(T_PROPUESTA).where({ solicitud_id: s.id }).count({ n: "*" }).first())?.n || 0)
      const texto = textoSeguimiento(s, propuestas)
      await enviarTexto(numero, texto)
      await guardarMsg(knex, numero, "agente", texto)
      await require("./whatsapp-promo").anotarProactivo(knex, numero, "seguimiento_cotizacion")
      enviados++
      cupo--
    } catch (e) {
      logger?.warn?.(`[seguimiento-cotizacion] ${s.id}: ${(e as Error).message}`)
      if (/Tope diario/i.test((e as Error).message)) break
    }
  }
  if (enviados) logger?.info?.(`[seguimiento-cotizacion] ${enviados} seguimientos por WhatsApp`)
  return { enviados }
}

// ---------------------------------------------------------------------
// La respuesta del cliente
// ---------------------------------------------------------------------

const ESQUEMA = {
  type: "object", additionalProperties: false,
  required: ["resultado", "respuesta"],
  properties: {
    resultado: { type: "string", enum: ["resuelto", "no_resuelto", "otro"] },
    respuesta: { type: "string" },
  },
}
let ia: Anthropic | null = null

/** ¿Ya le resolvieron? Lo decide la IA con lo que contestó (resuelto / no_resuelto / otro). */
export async function clasificarRespuesta(texto: string, s: any) {
  ia ??= new Anthropic()
  const r = await ia.beta.messages.create({
    ...modeloIA(IA_MODELO_WHATSAPP()),
    max_tokens: 400,
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
    system:
      "Eres del equipo de HETNA CNC. Le preguntaste a un cliente si ya le resolvieron su solicitud de cotización de una pieza o insumo CNC. " +
      "Clasifica su respuesta: «resuelto» si ya consiguió quién se lo haga o ya no lo necesita; «no_resuelto» si todavía lo necesita, no le llegaron propuestas, " +
      "le parecieron caras o quiere más opciones; «otro» si pregunta otra cosa o no se entiende. En respuesta escribe UNA respuesta breve, de usted y cordial: " +
      "si es resuelto, agradece y deséale éxito; si no_resuelto, dile que ya estás compartiendo su solicitud con más talleres cercanos a su zona y que le avisas por aquí en cuanto llegue una propuesta; " +
      "si otro, deja respuesta vacía. Nunca prometas precios, tiempos ni un número de propuestas.",
    messages: [{ role: "user", content: `Solicitud: ${resumen(s)}\nRespuesta del cliente: ${texto}` }],
  } as any)
  return JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
}

/** Insiste en resolverlo: más talleres (cercanos primero), redes, plazo y aviso a Vlado. */
export async function escalarSolicitud(knex: any, logger: any, s: any) {
  const { difundirSolicitud, publicarSolicitudEnRedes, sePuedeDifundir } = require("./difusion")
  const { talleresDeRonda } = require("./licitacion-ampliar")
  const { anotar } = require("./seguimiento")
  const { mandarPrivado } = require("./social-telegram")
  // Si ya cerró o cierra pronto, se reabre / amplía el plazo
  const cierra = s.cierra_en ? new Date(s.cierra_en).getTime() : 0
  const nuevoCierre = new Date(Math.max(cierra, Date.now()) + DIAS_EXTRA_PLAZO * 864e5)
  // Sólo si nadie la cambió mientras tanto (el cliente pudo elegir taller en su liga)
  const n = await knex(T_SOLICITUD)
    .where({ id: s.id, estado: s.estado })
    .whereNull("propuesta_elegida")
    .update({ estado: "abierta", cierra_en: nuevoCierre, updated_at: knex.fn.now() })
  if (!n) return 0
  const sAbierta = { ...s, estado: "abierta", cierra_en: nuevoCierre }
  let avisados = 0
  try {
    const ids = await talleresDeRonda(knex, sAbierta, 3)
    avisados = await difundirSolicitud(knex, logger, sAbierta, {
      ronda: 4,
      ids,
      titulo: "El cliente sigue buscando: cotiza hoy",
      intro: "El cliente nos confirmó que todavía necesita este trabajo. Si está en tu zona, eres de los primeros en enterarte.",
    })
  } catch (e) {
    logger?.warn?.(`[seguimiento-cotizacion] difundir ${s.id}: ${(e as Error).message}`)
  }
  if (sePuedeDifundir(sAbierta)) await publicarSolicitudEnRedes(knex, sAbierta, logger).catch(() => null)
  await anotar(knex, s.id, "sistema", `Seguimiento por WhatsApp: el cliente sigue sin resolver. Se mandó a ${avisados} talleres (cercanos primero), se volvió a publicar y el plazo quedó al ${nuevoCierre.toLocaleDateString("es-MX", { timeZone: "America/Mexico_City" })}.`, false).catch(() => null)
  await mandarPrivado(knex, {
    texto:
      `🔁 ${folioTexto(s.folio)}: el cliente sigue sin resolver su cotización\n${resumen(s)}${s.trabajo?.ciudad ? ` · ${s.trabajo.ciudad}` : ""}${s.trabajo?.estado_mx ? `, ${s.trabajo.estado_mx}` : ""}\n` +
      `Se mandó a ${avisados} talleres (cercanos primero) y se volvió a publicar. Ayúdale a conseguir taller: https://wa.me/${String(s.contacto?.whatsapp || "").replace(/\D/g, "")}`,
  }).catch(() => null)
  return avisados
}

/**
 * Si el mensaje es la respuesta a un seguimiento reciente, la atiende y
 * regresa true. Si no (o no se entiende), false y sigue el Agente normal.
 */
export async function atenderRespuestaSeguimiento(knex: any, m: { numero: string; texto?: string }, logger?: any) {
  const texto = String(m.texto || "").replace(/^🎤\s*/, "").trim()
  if (!texto) return false
  const { normalizarNumero, enviarTexto } = require("./whatsapp")
  const numero = normalizarNumero(m.numero)
  if (!numero) return false
  await asegurarSeguimientoCotizacion(knex)
  const s = await knex(T_SOLICITUD)
    .whereRaw("contacto->>'whatsapp' in (?, ?)", [numero, numero.slice(2)])
    .whereNotNull("seg_wa_en")
    .whereNull("seg_wa_respuesta_en")
    .where("seg_wa_en", ">=", knex.raw(`now() - interval '${HORAS_RESPUESTA} hours'`))
    .orderBy("seg_wa_en", "desc")
    .first()
  // Ya eligió taller o la canceló: lo contesta el Agente normal, no se busca a nadie más
  if (!sePuedeEscalar(s)) return false
  let r: any
  try {
    r = await clasificarRespuesta(texto, s)
  } catch (e) {
    logger?.warn?.(`[seguimiento-cotizacion] IA: ${(e as Error).message}`)
    return false
  }
  if (r.resultado === "otro") return false
  // La IA tarda unos segundos: antes de prometerle más talleres se vuelve a mirar
  if (r.resultado === "no_resuelto" && !sePuedeEscalar(await knex(T_SOLICITUD).where({ id: s.id }).first())) return false
  const { asegurar, guardarMsg } = require("./whatsapp-bot")
  await asegurar(knex)
  await knex(T_SOLICITUD).where({ id: s.id }).update({ seg_wa_respuesta_en: new Date(), seg_wa_resultado: r.resultado })
  await guardarMsg(knex, numero, "cliente", texto)
  const respuesta = String(r.respuesta || "").trim()
  if (respuesta) {
    await enviarTexto(numero, respuesta.slice(0, 1200)).catch(() => null)
    await guardarMsg(knex, numero, "agente", respuesta)
  }
  if (r.resultado === "no_resuelto") await escalarSolicitud(knex, logger, s)
  else {
    const { anotar } = require("./seguimiento")
    await anotar(knex, s.id, "sistema", "Seguimiento por WhatsApp: el cliente dice que ya se resolvió.", false).catch(() => null)
  }
  logger?.info?.(`[seguimiento-cotizacion] ${folioTexto(s.folio)}: ${r.resultado}`)
  return true
}
