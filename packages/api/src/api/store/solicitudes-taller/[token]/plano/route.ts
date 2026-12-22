// POST /store/solicitudes-taller/:token/plano  { plano_id, accion: "aprobar" | "cambios", comentario? }
// El cliente aprueba el plano del taller (se fabrica con esas medidas) o pide
// cambios. Sólo cuenta para la versión que tiene enfrente: si el taller ya subió
// otra, se le pide revisar esa. Ver lib/licitacion-plano.ts.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_PROPUESTA, T_SOLICITUD, VENDOR_URL, boton, esc, folioTexto, marco } from "../../../../../lib/licitacion"
import { hitosDe } from "../../../../../lib/licitacion-hitos"
import { ErrorPlano, responderPlano } from "../../../../../lib/licitacion-plano"
import { pushATalleres } from "../../../../../lib/push"
import { sendEmail } from "../../../../../lib/resend"
import { agenteDe, ipDe } from "../../../../../lib/safedeal-http"
import { anotar, asegurarSeguimiento } from "../../../../../lib/seguimiento"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const token = String(req.params.token || "")
  if (token.length < 32) return res.status(404).json({ message: "Solicitud no encontrada." })

  await asegurarSeguimiento(knex)
  const s = await knex(T_SOLICITUD).where({ token }).first()
  if (!s) return res.status(404).json({ message: "Solicitud no encontrada." })

  await hitosDe(knex, s).catch(() => null)
  let out
  try {
    out = await responderPlano(knex, s, (req.body || {}) as any, { ip: ipDe(req), agente: agenteDe(req) })
  } catch (e) {
    if (e instanceof ErrorPlano) return res.status(e.status).json({ message: e.message })
    throw e
  }
  res.json({ ok: true, estado: out.plano.estado })
  if (out.repetido) return

  const aprobado = out.plano.estado === "aprobado"
  const folio = folioTexto(s.folio)
  const v = out.plano.version
  await anotar(
    knex, s.id, "cliente",
    aprobado ? `Aprobaste el plano (versión ${v}): el taller fabrica con esas medidas.` : `Pediste cambios al plano (versión ${v}): ${out.plano.comentario}`
  ).catch(() => null)

  const p = s.propuesta_elegida
    ? await knex(`${T_PROPUESTA} as p`).join("seller as v", "v.id", "p.seller_id").where("p.id", s.propuesta_elegida).first("v.id as seller_id", "v.email")
    : null
  if (!p) return
  const liga = `${VENDOR_URL}/solicitudes`
  await pushATalleres(knex, [p.seller_id], {
    titulo: aprobado ? "El cliente aprobó el plano" : "El cliente pidió cambios al plano",
    cuerpo: aprobado ? `${folio}: ya puedes fabricar con el plano versión ${v}.` : `${folio}: ${String(out.plano.comentario || "").slice(0, 140)}`,
    url: liga,
    etiqueta: `plano-${s.id}`,
  }, logger)
  if (p.email) {
    const m = await sendEmail({
      to: p.email,
      subject: `[${folio}] ${aprobado ? "El cliente aprobó el plano" : "El cliente pidió cambios al plano"}`,
      html: marco(
        aprobado ? "Plano aprobado: ya pueden fabricar" : "El cliente pidió cambios al plano",
        (aprobado
          ? `<p style="margin:0 0 12px;color:#40403A">El cliente aprobó el plano versión ${v}. Fabriquen con esas medidas: esa versión queda guardada como referencia del pedido.</p>`
          : `<p style="margin:0 0 12px;color:#40403A">Esto pidió cambiar en el plano versión ${v}:</p><p style="margin:0 0 12px;color:#40403A;background:#F3F1EA;padding:10px 12px;border-radius:8px">${esc(out.plano.comentario || "")}</p><p style="margin:0 0 12px;color:#40403A">Suban la versión corregida desde el pedido para que la apruebe.</p>`) +
          boton("Abrir el pedido", liga)
      ),
    })
    if (!m.sent) logger.info(`[plano] aviso al taller no enviado (${folio}): ${m.reason}`)
  }
}
