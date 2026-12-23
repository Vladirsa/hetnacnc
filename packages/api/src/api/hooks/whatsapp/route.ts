// POST /hooks/whatsapp { numero, texto?, tipo? (texto|imagen|documento|audio), mensaje_id?, base64? }  (con x-hetna-token)
// La tienda (hetnacnc.com/r/wa/<token>) pasa aquí cada mensaje que llega al
// WhatsApp de HETNA. Responde { manejado } : si era verificación, BAJA/ALTA o
// fotos del taller, ya se contestó; si no, sigue el flujo normal (n8n).
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_WA, bajarMediaWhatsapp, enviarTexto, esPropio, mensajeEntrante, normalizarNumero } from "../../../lib/whatsapp"
import { PREFIJO_AUDIO, proveedorOido, transcribirAudio } from "../../../lib/whatsapp-voz"
import { describirArchivo } from "../../../lib/whatsapp-archivo-ia"
import { atenderRespuestaSeguimiento } from "../../../lib/seguimiento-cotizacion"
import { ponerAlDiaPedidos } from "../../../lib/whatsapp-pedidos"
import { T_CHAT, botActivo, fijarContenedor, intentarResponder, numeroChat, pausarChat } from "../../../lib/whatsapp-bot"
import { tokenValido } from "../../../lib/social-hub-token"
import { atenderPropuestaWhatsapp } from "../../../lib/propuesta-whatsapp"
import { atenderProductoWhatsapp, haySesionProducto } from "../../../lib/producto-whatsapp"
import { atenderSolicitud } from "../../../lib/solicitud-conversacion"
import { atenderClienteConTaller, ligaDeSolicitud } from "../../../lib/conversacion-whatsapp"
import { atenderRespuestaPregunta } from "../../../lib/respuesta-whatsapp"
import { guardarArchivoWhatsapp, nombreArchivoWa } from "../../../lib/solicitud-archivo-whatsapp"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenValido(req)) return res.status(401).json({ message: "No autorizado." })
  const b: any = req.body || {}
  const logger = req.scope.resolve("logger")
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  fijarContenedor(req.scope)
  try {
    // Lo escribió alguien de HETNA desde el celular (no el sistema): el respondedor se calla en ese chat
    if (b.desde_mi) {
      const id = b.mensaje_id ? String(b.mensaje_id) : null
      // Evolution a veces avisa antes de que el sistema reciba la confirmación de su envío
      if (!esPropio(id)) await new Promise((ok) => setTimeout(ok, 4000))
      if (!esPropio(id)) await pausarChat(knex, String(b.numero || ""), b.texto ? String(b.texto).slice(0, 2000) : undefined)
      return res.json({ manejado: true })
    }
    const m = {
      numero: String(b.numero || ""),
      texto: String(b.texto || "").slice(0, 2000),
      tipo: String(b.tipo || "texto"),
      mensaje_id: b.mensaje_id ? String(b.mensaje_id).slice(0, 120) : undefined,
      base64: typeof b.base64 === "string" ? b.base64.slice(0, 140_000_000) : null,
      nombre_archivo: b.nombre_archivo ? String(b.nombre_archivo).slice(0, 200) : null,
      mimetype: b.mimetype ? String(b.mimetype).slice(0, 100) : null,
    }
    // Audio o nota de voz: se contesta ya (la tienda espera 60 s como máximo) y
    // en segundo plano se pasa a texto y sigue el mismo camino (lib/whatsapp-voz)
    if (m.tipo === "audio") {
      setImmediate(() => void atenderAudio(req.scope, knex, logger, m))
      return res.json({ manejado: true, accion: "audio" })
    }
    res.json(await procesarMensaje(req.scope, knex, logger, m))
  } catch (e) {
    logger.warn(`[whatsapp] entrante: ${(e as Error).message}`)
    res.json({ manejado: false })
  }
}

/**
 * ¿Vale la pena procesar (transcribir o ver) lo que mandó? No si el Agente está
 * apagado, si una persona del equipo tomó el chat (pausa) o si se apagó con
 * WHATSAPP_AUDIOS=off / WHATSAPP_VER_ARCHIVOS=off.
 */
async function vale(knex: any, numeroCrudo: string, interruptor: string) {
  if ((process.env[interruptor] || "").toLowerCase() === "off") return false
  const numero = numeroChat(numeroCrudo)
  if (!numero || !(await botActivo(knex))) return false
  const chat = await knex(T_CHAT).where({ numero }).first("pausa_hasta").catch(() => null)
  return !(chat?.pausa_hasta && new Date(chat.pausa_hasta).getTime() > Date.now())
}

async function atenderAudio(scope: any, knex: any, logger: any, m: any) {
  try {
    // Quien está publicando un producto puede contestar con audio aunque el Agente esté en pausa
    const publicando = (process.env.WHATSAPP_AUDIOS || "").toLowerCase() !== "off" && (await haySesionProducto(knex, m.numero))
    if (!publicando && !(await vale(knex, m.numero, "WHATSAPP_AUDIOS"))) {
      logger.info("[whatsapp-voz] audio sin procesar (Agente apagado, chat en manos del equipo o WHATSAPP_AUDIOS=off)")
      return
    }
    const b64 = m.base64
      ? m.base64
      : m.mensaje_id
      ? await bajarMediaWhatsapp(m.mensaje_id).catch((e: Error) => {
          logger.warn(`[whatsapp-voz] no se pudo bajar el audio de WhatsApp: ${e.message}`)
          return null
        })
      : null
    if (!b64) logger.warn(`[whatsapp-voz] audio sin contenido (mensaje ${m.mensaje_id ? "con id" : "sin id"})`)
    else logger.info(`[whatsapp-voz] audio bajado (${Math.round((b64.length * 3) / 4 / 1024)} KB, ${m.mimetype || "sin tipo"}), transcribiendo con ${proveedorOido()}`)
    const texto = b64 ? await transcribirAudio(b64, m.mimetype || "audio/ogg", logger) : null
    const numero = numeroChat(m.numero)
    if (!texto) {
      if (numero && proveedorOido()) await enviarTexto(numero, "Disculpe, no alcancé a escuchar bien su audio. ¿Me lo puede escribir o mandar otra vez?").catch(() => null)
      return
    }
    // Con 🎤: el Agente sabe que fue audio y contesta también con nota de voz
    const r = await procesarMensaje(scope, knex, logger, { ...m, tipo: "texto", texto: `${PREFIJO_AUDIO}${texto}`.slice(0, 2000), base64: null })
    logger.info(`[whatsapp] audio transcrito (${texto.length} letras) → ${r?.accion || (r?.manejado ? "manejado" : "sin respuesta")}`)
  } catch (e) {
    logger.warn(`[whatsapp] audio: ${(e as Error).message}`)
  }
}

/** El camino de cada mensaje (escrito o audio ya transcrito). */
async function procesarMensaje(scope: any, knex: any, logger: any, m: any): Promise<any> {
  // Taller que publica un producto por WhatsApp (lib/producto-whatsapp). Va primero:
  // sus fotos no son de su verificación ni de una solicitud.
  const resto = (x: any) => procesarNormal(scope, knex, logger, x)
  if (await atenderProductoWhatsapp(scope, knex, logger, m, resto).catch((e: Error) => { logger.warn(`[producto-whatsapp] ${e.message}`); return false }))
    return { manejado: true, accion: "producto" }
  return resto(m)
}

async function procesarNormal(scope: any, knex: any, logger: any, m: any): Promise<any> {
  {
    const r = await mensajeEntrante(scope, m, logger)
    // Recién verificado: si es cliente, le mandamos cómo van sus pedidos abiertos (después de la bienvenida)
    if (r.manejado && (r as any).accion === "verificado") {
      const fila = await knex(T_WA).where({ numero: normalizarNumero(m.numero) }).first().catch(() => null)
      if (fila?.customer_id) setTimeout(() => void ponerAlDiaPedidos(scope, fila.customer_id, logger), 5000)
    }
    if (r.manejado) return r
    // Taller verificado que contesta un aviso con precio y días: su propuesta (lib/propuesta-whatsapp)
    if (await atenderPropuestaWhatsapp(scope, knex, logger, m).catch((e: Error) => { logger.warn(`[propuesta-whatsapp] ${e.message}`); return false }))
      return { manejado: true, accion: "propuesta" }
    // Diseño o foto del cliente: a su solicitud (lib/solicitud-archivo-whatsapp)
    if (m.tipo === "imagen" || m.tipo === "documento") {
      const a = await guardarArchivoWhatsapp(knex, m, logger).catch((e: Error) => { logger.warn(`[wa-archivo] ${e.message}`); return { manejado: false } })
      if (a.manejado) return { manejado: true, accion: "archivo" }
      // Sin solicitud todavía: el Agente sabe qué mandó (se pega a la solicitud al registrarla).
      // DXF medido en el servidor; foto o PDF vistos por la IA (lib/whatsapp-archivo-ia).
      // En segundo plano: la tienda espera 60 s como máximo.
      const nombre = nombreArchivoWa(m)
      if (await vale(knex, m.numero, "WHATSAPP_VER_ARCHIVOS")) {
        setImmediate(async () => {
          const b64 = m.base64 || (m.mensaje_id ? await bajarMediaWhatsapp(m.mensaje_id).catch(() => null) : null)
          const visto = await describirArchivo(b64, nombre, m.mimetype, logger).catch(() => null)
          const t = `${m.texto ? `${m.texto}\n` : ""}(Envió el archivo ${nombre}${visto ? `: ${visto}` : ""})`
          await seguir(scope, knex, logger, { ...m, texto: t, base64: null }).catch((e: Error) => logger.warn(`[whatsapp] archivo: ${e.message}`))
        })
        return { manejado: true, accion: "archivo_visto" }
      }
      m.texto = `${m.texto ? `${m.texto}\n` : ""}(Envió el archivo ${nombre})`
    }
    return seguir(scope, knex, logger, m, r)
  }
}

/** Lo que sigue después de archivos: respuesta a pregunta, solicitud en plática y el Agente. */
async function seguir(_scope: any, knex: any, logger: any, m: any, r: any = { manejado: false }): Promise<any> {
  {
    // Cliente que contesta por WhatsApp la pregunta de un taller (lib/respuesta-whatsapp)
    if (await atenderRespuestaPregunta(knex, m, logger).catch((e: Error) => { logger.warn(`[respuesta-whatsapp] ${e.message}`); return false }))
      return { manejado: true, accion: "respuesta" }
    // Respuesta al seguimiento de su cotización («¿ya le resolvieron?», lib/seguimiento-cotizacion)
    if (await atenderRespuestaSeguimiento(knex, m, logger).catch((e: Error) => { logger.warn(`[seguimiento-cotizacion] ${e.message}`); return false }))
      return { manejado: true, accion: "seguimiento_cotizacion" }
    // Cliente que pide otra vez la liga de su solicitud o dice que no puede entrar (lib/conversacion-whatsapp)
    if (await ligaDeSolicitud(knex, m, logger).catch((e: Error) => { logger.warn(`[conversacion-wa] liga: ${e.message}`); return false }))
      return { manejado: true, accion: "liga_solicitud" }
    // Cliente con taller elegido: lo que escribe le llega al taller en la conversación del proyecto
    if (await atenderClienteConTaller(knex, m, logger).catch((e: Error) => { logger.warn(`[conversacion-wa] ${e.message}`); return false }))
      return { manejado: true, accion: "conversacion_taller" }
    // Cliente con solicitud en plática: completa sus datos (lib/solicitud-conversacion)
    if (await atenderSolicitud(knex, m, logger).catch((e: Error) => { logger.warn(`[solicitud-conversacion] ${e.message}`); return false }))
      return { manejado: true, accion: "solicitud" }
    // Si no era verificación, BAJA/ALTA ni fotos: el respondedor (si está encendido)
    if (await intentarResponder(knex, m, logger).catch(() => false)) return { manejado: true, accion: "respondedor" }
    return r
  }
}
