// Conversación taller ↔ cliente por WhatsApp (demo HET-00009, 2 dic 2026).
//
// Muchos clientes llegan por WhatsApp y nunca se registran: no tienen la app
// ni correo, así que los mensajes del taller (lib/safedeal enviarMensaje) no les
// llegaban y lo que contestaban por WhatsApp se perdía. Aquí:
//
//   1. avisoACliente: cada mensaje del taller le llega al cliente por WhatsApp,
//      con la liga de su solicitud (la primera vez en 30 min).
//   2. atenderClienteConTaller: lo que el cliente contesta por WhatsApp entra a
//      la conversación del proyecto como mensaje del cliente (el taller lo ve en
//      su panel y le llega su aviso).
//   3. ligaDeSolicitud: si el cliente pide «la liga», «no puedo entrar», «mi
//      solicitud» o su folio, se le manda otra vez la liga (no necesita cuenta).
//
// Los datos de contacto se siguen ocultando (enviarMensaje usa ocultarContacto
// hasta que se liberan) y los avisos respetan BAJA.
import { T_SOLICITUD, folioTexto, ligaPropuestas } from "./licitacion"
import { T_WA, enviarTexto, normalizarNumero, whatsappListo } from "./whatsapp"
import { T_CHAT, guardarMsg, asegurar as asegurarChat } from "./whatsapp-bot"

/** Estados en que ya hay taller elegido y la conversación está abierta. */
export const ESTADOS_CON_TALLER = ["elegida", "pagada"]

const numeroDe = (s: any) => normalizarNumero(s?.contacto?.whatsapp || s?.contacto?.telefono || "")

/** ¿El cliente pidió la liga o dice que no puede entrar? */
export function pideLiga(t: string) {
  const x = String(t || "")
  if (/\b(liga|link|enlace|url)\b|no (puedo|pude|me deja) (entrar|abrir|ingresar|ver)|ya no (puedo|me deja|abre|carga)/i.test(x)) return true
  if (/\b(ver|abrir|entrar a|revisar|c[oó]mo va|seguir) (mi|la) (solicitud|pedido|cotizaci[oó]n|proyecto)\b/i.test(x)) return true
  // Sólo el folio (mensaje corto): «HET-00009»
  return x.length <= 40 && /\bhet-?\s?\d{3,}/i.test(x)
}

async function avisosApagados(knex: any, numero: string) {
  const f = await knex(T_WA).where({ numero }).first("avisos").catch(() => null)
  return f?.avisos === false
}

async function responder(knex: any, numero: string, texto: string) {
  await enviarTexto(numero, texto).catch(() => null)
  await asegurarChat(knex).then(() => guardarMsg(knex, numero, "agente", texto)).catch(() => null)
}

/** 1) El taller escribió: el cliente lo recibe por WhatsApp. */
export async function avisoACliente(knex: any, s: any, d: { taller: string; texto: string; conLiga: boolean }, logger?: any) {
  if (!whatsappListo()) return false
  const numero = numeroDe(s)
  if (!numero || (await avisosApagados(knex, numero))) return false
  const folio = folioTexto(s.folio)
  const texto =
    `*${d.taller}* le escribió sobre su solicitud *${folio}*:\n\n${String(d.texto).slice(0, 900)}\n\n` +
    `Puede contestar aquí mismo y se lo pasamos al taller.` +
    (d.conLiga ? `\nVer su solicitud: ${ligaPropuestas(s.token)}` : "")
  await responder(knex, numero, texto)
  logger?.info?.(`[conversacion-wa] ${folio}: mensaje del taller enviado al cliente`)
  return true
}

/** Solicitudes recientes de este número (las más nuevas primero). */
async function solicitudesDe(knex: any, numero: string, estados?: string[]) {
  const q = knex(T_SOLICITUD).where("created_at", ">=", knex.raw("now() - interval '90 days'")).orderBy("created_at", "desc").limit(200)
  if (estados) q.whereIn("estado", estados)
  const filas = (await q.select("*").catch(() => [])) as any[]
  return filas.filter((s) => numeroDe(s) === numero)
}

/** 3) Manda otra vez la liga de su(s) solicitud(es). */
export async function ligaDeSolicitud(knex: any, m: { numero: string; texto?: string }, logger?: any) {
  if (!whatsappListo() || !pideLiga(m.texto || "")) return false
  const numero = normalizarNumero(m.numero)
  if (!numero) return false
  const todas = (await solicitudesDe(knex, numero)).filter((s) => !["cancelada"].includes(s.estado) && s.token)
  if (!todas.length) return false
  const folioPedido = String(m.texto || "").match(/het-?\s?(\d{3,})/i)?.[1]
  const lista = folioPedido ? todas.filter((s) => Number(s.folio) === Number(folioPedido)) : todas.slice(0, 3)
  if (!lista.length) return false
  const lineas = lista.map((s) => `*${folioTexto(s.folio)}*: ${ligaPropuestas(s.token)}`)
  await responder(
    knex,
    numero,
    `Con gusto. ${lista.length === 1 ? "Esta es la liga de su solicitud" : "Estas son las ligas de sus solicitudes"} (no necesita cuenta ni contraseña; ábrala desde este mismo teléfono):\n\n${lineas.join("\n")}`
  )
  logger?.info?.(`[conversacion-wa] liga reenviada (${lista.length})`)
  return true
}

/** 2) El cliente contesta por WhatsApp: entra a la conversación con el taller elegido. */
export async function atenderClienteConTaller(knex: any, m: { numero: string; texto?: string; tipo?: string }, logger?: any) {
  if (!whatsappListo()) return false
  const texto = String(m.texto || "").trim()
  if (!texto || (m.tipo && m.tipo !== "texto")) return false
  const numero = normalizarNumero(m.numero)
  if (!numero) return false
  const [s] = await solicitudesDe(knex, numero, ESTADOS_CON_TALLER)
  if (!s?.propuesta_elegida) return false
  // Si una persona del equipo tomó el chat, no se interviene
  const chat = await knex(T_CHAT).where({ numero }).first("pausa_hasta").catch(() => null)
  if (chat?.pausa_hasta && new Date(chat.pausa_hasta).getTime() > Date.now()) return false
  const { enviarMensaje, T_MENSAJE } = require("./safedeal")
  // ¿Ya le confirmamos hace poco? (no repetir la confirmación en cada mensaje)
  const reciente = await knex(T_MENSAJE)
    .where({ solicitud_id: s.id, autor: "cliente" })
    .where("created_at", ">", knex.raw("now() - interval '30 minutes'"))
    .first("id")
    .catch(() => null)
  const r = await enviarMensaje(knex, s, "cliente", texto, logger)
  if (!r?.ok) return false
  await asegurarChat(knex).then(() => guardarMsg(knex, numero, "cliente", texto)).catch(() => null)
  if (!reciente)
    await responder(knex, numero, `Listo, le pasamos su mensaje al taller de su solicitud *${folioTexto(s.folio)}*. Le avisamos por aquí en cuanto conteste.\nVer su solicitud: ${ligaPropuestas(s.token)}`)
  logger?.info?.(`[conversacion-wa] ${folioTexto(s.folio)}: mensaje del cliente pasado al taller`)
  return true
}

/** Archivo que mandó el cliente cuando ya hay taller: se avisa en la conversación. */
export async function avisarArchivoAlTaller(knex: any, s: any, nombre: string, logger?: any) {
  if (!s?.propuesta_elegida || !ESTADOS_CON_TALLER.includes(s.estado)) return false
  const { enviarMensaje } = require("./safedeal")
  const r = await enviarMensaje(knex, s, "cliente", `📎 Envié el archivo «${nombre}» por WhatsApp. Está en los archivos del proyecto.`, logger).catch(() => null)
  return !!r?.ok
}
