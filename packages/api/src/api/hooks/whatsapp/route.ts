// POST /hooks/whatsapp { numero, texto?, tipo?, mensaje_id?, base64? }  (con x-hetna-token)
// La tienda (hetnacnc.com/r/wa/<token>) pasa aquí cada mensaje que llega al
// WhatsApp de HETNA. Responde { manejado } : si era verificación, BAJA/ALTA o
// fotos del taller, ya se contestó; si no, sigue el flujo normal (n8n).
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_WA, esPropio, mensajeEntrante, normalizarNumero } from "../../../lib/whatsapp"
import { ponerAlDiaPedidos } from "../../../lib/whatsapp-pedidos"
import { intentarResponder, pausarChat } from "../../../lib/whatsapp-bot"
import { tokenValido } from "../../../lib/social-hub-token"
import { atenderPropuestaWhatsapp } from "../../../lib/propuesta-whatsapp"
import { atenderSolicitud } from "../../../lib/solicitud-conversacion"
import { atenderRespuestaPregunta } from "../../../lib/respuesta-whatsapp"
import { guardarArchivoWhatsapp, nombreArchivoWa } from "../../../lib/solicitud-archivo-whatsapp"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenValido(req)) return res.status(401).json({ message: "No autorizado." })
  const b: any = req.body || {}
  const logger = req.scope.resolve("logger")
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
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
    const r = await mensajeEntrante(req.scope, m, logger)
    // Recién verificado: si es cliente, le mandamos cómo van sus pedidos abiertos (después de la bienvenida)
    if (r.manejado && (r as any).accion === "verificado") {
      const fila = await knex(T_WA).where({ numero: normalizarNumero(m.numero) }).first().catch(() => null)
      if (fila?.customer_id) setTimeout(() => void ponerAlDiaPedidos(req.scope, fila.customer_id, logger), 5000)
    }
    if (r.manejado) return res.json(r)
    // Taller verificado que contesta un aviso con precio y días: su propuesta (lib/propuesta-whatsapp)
    if (await atenderPropuestaWhatsapp(req.scope, knex, logger, m).catch((e: Error) => { logger.warn(`[propuesta-whatsapp] ${e.message}`); return false }))
      return res.json({ manejado: true, accion: "propuesta" })
    // Diseño o foto del cliente: a su solicitud (lib/solicitud-archivo-whatsapp)
    if (m.tipo === "imagen" || m.tipo === "documento") {
      const a = await guardarArchivoWhatsapp(knex, m, logger).catch((e: Error) => { logger.warn(`[wa-archivo] ${e.message}`); return { manejado: false } })
      if (a.manejado) return res.json({ manejado: true, accion: "archivo" })
      // Sin solicitud todavía: el Agente sabe que mandó un archivo (se pega al registrarla)
      if (!m.texto) m.texto = `(Envió el archivo ${nombreArchivoWa(m)})`
    }
    // Cliente que contesta por WhatsApp la pregunta de un taller (lib/respuesta-whatsapp)
    if (await atenderRespuestaPregunta(knex, m, logger).catch((e: Error) => { logger.warn(`[respuesta-whatsapp] ${e.message}`); return false }))
      return res.json({ manejado: true, accion: "respuesta" })
    // Cliente con solicitud en plática: completa sus datos (lib/solicitud-conversacion)
    if (await atenderSolicitud(knex, m, logger).catch((e: Error) => { logger.warn(`[solicitud-conversacion] ${e.message}`); return false }))
      return res.json({ manejado: true, accion: "solicitud" })
    // Si no era verificación, BAJA/ALTA ni fotos: el respondedor (si está encendido)
    if (await intentarResponder(knex, m, logger).catch(() => false)) return res.json({ manejado: true, accion: "respondedor" })
    res.json(r)
  } catch (e) {
    logger.warn(`[whatsapp] entrante: ${(e as Error).message}`)
    res.json({ manejado: false })
  }
}
