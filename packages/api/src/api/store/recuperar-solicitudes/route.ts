// POST /store/recuperar-solicitudes  { email, sitio_web? }
//
// "¿Perdiste tu liga?" (fase 2, enero 2027): el cliente sin cuenta sólo tiene
// la liga secreta que le llegó por correo. Si la pierde, escribe aquí su
// correo y le mandamos otra vez la liga de cada solicitud que hizo con ese
// correo.
//
// Seguridad:
//   - La liga sólo se manda AL correo que dio en la solicitud: quien escriba
//     un correo ajeno no ve nada, sólo le llega un correo al dueño.
//   - La respuesta es la misma haya o no solicitudes: no sirve para averiguar
//     qué correos usaron HETNA.
//   - Límite en middlewares.ts: 2 por hora por correo y 60 por hora en total.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_PROPUESTA, T_SOLICITUD, asegurarTablas, boton, esc, folioTexto, ligaPropuestas, marco } from "../../../lib/licitacion"
import { NOMBRE_ETAPA, asegurarSeguimiento, etapaDe } from "../../../lib/seguimiento"
import { sendEmail } from "../../../lib/resend"

const CORREO_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_SOLICITUDES = 20
const DIAS_ATRAS = 365

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const b = (req.body || {}) as Record<string, unknown>
  if (b.sitio_web) return res.json({ ok: true }) // trampa para bots
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200)
  if (!CORREO_OK.test(email)) return res.status(400).json({ message: "Escribe un correo válido." })

  // A partir de aquí la respuesta es siempre la misma
  res.json({ ok: true })

  try {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    await asegurarTablas(knex)
    await asegurarSeguimiento(knex)
    const filas = (await knex(T_SOLICITUD)
      .whereRaw("lower(contacto->>'email') = ?", [email])
      .where("created_at", ">", knex.raw(`now() - interval '${DIAS_ATRAS} days'`))
      .orderBy("created_at", "desc")
      .limit(MAX_SOLICITUDES)
      .select("id", "folio", "token", "estado", "etapa", "pago_estado", "trabajo", "created_at", "propuesta_elegida", "contacto")) as any[]
    if (!filas.length) return

    const conteos = (await knex(T_PROPUESTA)
      .whereIn("solicitud_id", filas.map((f) => f.id))
      .groupBy("solicitud_id")
      .select("solicitud_id")
      .count("* as n")) as any[]
    const n = Object.fromEntries(conteos.map((c) => [c.solicitud_id, Number(c.n)]))

    const lineas = filas.map((f) => {
      const etapa = etapaDe(f, n[f.id] || 0)
      const resumen =
        [f.trabajo?.necesidad || f.trabajo?.servicio, f.trabajo?.material].filter(Boolean).join(" · ") ||
        String(f.trabajo?.descripcion || "").slice(0, 80)
      const props = n[f.id] || 0
      return (
        `<div style="border:1px solid #E7E4DC;border-radius:10px;padding:12px 14px;margin:0 0 12px">` +
        `<p style="margin:0 0 4px;font-size:15px;color:#1F1F1B"><strong>${esc(folioTexto(f.folio))}</strong> · ${esc(resumen)}</p>` +
        `<p style="margin:0 0 8px;font-size:13px;color:#6B675C">${esc(NOMBRE_ETAPA[etapa] || "")}${props ? ` · ${props} propuesta${props === 1 ? "" : "s"}` : ""}</p>` +
        boton("Abrir esta solicitud", ligaPropuestas(f.token)) +
        `</div>`
      )
    })

    const nombre = String(filas[0].contacto?.nombre || "").split(" ")[0]
    const r = await sendEmail({
      to: email,
      subject: filas.length === 1 ? `Tu liga de la solicitud ${folioTexto(filas[0].folio)} — HETNA CNC` : `Tus ligas de ${filas.length} solicitudes — HETNA CNC`,
      html: marco(
        "Aquí están tus solicitudes",
        `<p style="margin:0 0 14px;color:#40403A">Hola${nombre ? ` ${esc(nombre)}` : ""}, pediste otra vez la liga de tus solicitudes en HETNA. ` +
          `Desde cada una ves las propuestas de los talleres, las comparas y eliges.</p>` +
          lineas.join("") +
          `<p style="margin:12px 0 0;font-size:13px;color:#6B675C">Si no fuiste tú, no tienes que hacer nada: la liga sólo te llegó a ti. ` +
          `Para no volver a perderlas, crea tu cuenta con este mismo correo y te aparecen en «Mis solicitudes».</p>`
      ),
    })
    if (!r.sent) logger.info(`[recuperar-solicitudes] correo no enviado: ${r.reason}`)
  } catch (e) {
    logger.warn(`[recuperar-solicitudes] ${(e as Error).message}`)
  }
}
