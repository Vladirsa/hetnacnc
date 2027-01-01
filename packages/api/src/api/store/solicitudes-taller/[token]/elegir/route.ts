import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { sendEmail } from "../../../../../lib/resend"
import {
  T_PROPUESTA,
  T_SOLICITUD,
  VENDOR_URL,
  asegurarTablas,
  boton,
  esc,
  fila,
  folioTexto,
  ligaPropuestas,
  marco,
} from "../../../../../lib/licitacion"
import { estadoCobro, ligaDePago, pesos, prepararCobro } from "../../../../../lib/licitacion-cobro"
import { propuestaVencida } from "../../../../../lib/licitacion-propuesta"
import { asegurarPrivacidad, privacidadDe } from "../../../../../lib/licitacion-privacidad"
import { avisarNoElegidos } from "../../../../../lib/licitacion-extra"
import { pushATalleres } from "../../../../../lib/push"
import { cambiarEtapa } from "../../../../../lib/seguimiento"

// El cliente elige una propuesta: se cierra la licitación, se decide cómo se
// cobra (directo al taller si conectó Mercado Pago o PayPal; si no, cobra
// HETNA) y se genera la liga del primer pago (anticipo o total).
export const POST = async (req: MedusaRequest<{ propuesta_id?: string }>, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const token = String(req.params.token || "")
  const propuestaId = String((req.body as any)?.propuesta_id || "")
  // Licitaciones 3.0: si el cliente eligió "contacto por autorización" y marca
  // la casilla al elegir, el taller ganador recibe su contacto.
  const quiereCompartir = [true, "true", "1", "si"].includes((req.body as any)?.compartir_contacto)

  await asegurarTablas(knex)
  const s = await knex(T_SOLICITUD).where({ token }).first()
  if (!s) return res.status(404).json({ message: "Solicitud no encontrada." })
  if (s.estado !== "abierta") return res.status(409).json({ message: "Esta solicitud ya tiene una propuesta elegida." })

  const p = await knex(`${T_PROPUESTA} as p`)
    .join("seller as v", "v.id", "p.seller_id")
    .where({ "p.id": propuestaId, "p.solicitud_id": s.id })
    .first("p.*", "v.name as taller", "v.email as taller_email", "v.metadata as taller_metadata")
  if (!p) return res.status(404).json({ message: "Propuesta no encontrada." })

  // Fase 4: la vigencia se respeta. Si ya venció, no se cobra un precio que el
  // taller quizá ya no sostiene: se le pide que la confirme o la actualice.
  if (p.estado === "enviada" && propuestaVencida(p)) {
    res.status(409).json({
      message: `La propuesta de ${p.taller} ya venció. Le pedimos que la confirme o la actualice; te avisamos por correo cuando lo haga.`,
      vencida: true,
    })
    if (p.taller_email) {
      const folio = folioTexto(s.folio)
      await sendEmail({
        to: p.taller_email,
        subject: `[${folio}] El cliente quiere elegir tu propuesta, pero ya venció`,
        html: marco(
          "Confirma tu propuesta",
          `<p style="margin:0 0 12px;color:#40403A">El cliente de <strong>${esc(folio)}</strong> quiso elegir tu propuesta, pero ya pasó su vigencia. ` +
            `Vuelve a mandarla (igual o con el precio de hoy) para que la pueda elegir y pagar.</p>` +
            boton("Confirmar mi propuesta", `${VENDOR_URL}/solicitudes?cotizar=${encodeURIComponent(s.id)}`)
        ),
      }).catch(() => null)
    }
    return
  }

  // Fase 14: todo se cobra en pesos. Una propuesta vieja en dólares se cobraría
  // con la misma cifra en pesos, así que primero el taller la pasa a pesos.
  if (p.moneda && String(p.moneda).toUpperCase() !== "MXN") {
    res.status(409).json({
      message: `La propuesta de ${p.taller} está en dólares y en HETNA se paga en pesos. Le pedimos que la actualice en pesos; te avisamos por correo cuando lo haga.`,
      en_dolares: true,
    })
    if (p.taller_email) {
      const folio = folioTexto(s.folio)
      await sendEmail({
        to: p.taller_email,
        subject: `[${folio}] El cliente quiere elegir tu propuesta: pásala a pesos`,
        html: marco(
          "Actualiza tu propuesta en pesos",
          `<p style="margin:0 0 12px;color:#40403A">El cliente de <strong>${esc(folio)}</strong> quiso elegir tu propuesta, pero está en dólares y en HETNA todos los pagos son en pesos. ` +
            `Vuelve a mandarla con el precio en pesos para que la pueda elegir y pagar.</p>` +
            boton("Actualizar mi propuesta", `${VENDOR_URL}/solicitudes?cotizar=${encodeURIComponent(s.id)}`)
        ),
      }).catch(() => null)
    }
    return
  }

  // Sólo una elección: si dos pestañas eligen a la vez, gana la primera.
  const cambiadas = await knex.transaction(async (trx: any) => {
    const n = await trx(T_SOLICITUD)
      .where({ id: s.id, estado: "abierta" })
      .update({ estado: "elegida", propuesta_elegida: p.id, updated_at: knex.fn.now() })
    if (!n) return 0
    await trx(T_PROPUESTA).where({ solicitud_id: s.id }).update({ estado: "descartada", updated_at: knex.fn.now() })
    await trx(T_PROPUESTA).where({ id: p.id }).update({ estado: "elegida", updated_at: knex.fn.now() })
    return n
  })
  if (!cambiadas) return res.status(409).json({ message: "Esta solicitud ya tiene una propuesta elegida." })

  const folio = folioTexto(s.folio)
  const elegida = { ...s, estado: "elegida", propuesta_elegida: p.id }
  await cambiarEtapa(knex, s, "aceptada", { actor: "cliente", nota: `Elegiste la propuesta de ${p.taller}.`, correo: false }).catch(
    (e: Error) => logger.warn(`[seguimiento] no se pudo marcar aceptada: ${e.message}`)
  )

  // Cómo se cobra y primera liga de pago
  let pagoUrl: string | null = null
  let cobro: Awaited<ReturnType<typeof estadoCobro>> = null
  try {
    const { modo, pct, cuenta } = await prepararCobro(knex, elegida, p, logger)
    const conCobro = { ...elegida, cobro: modo, comision_pct: pct }
    cobro = await estadoCobro(knex, conCobro, { ...p, taller_email: p.taller_email }, cuenta)
    const metodo = cobro?.metodos.includes("mercadopago") ? "mercadopago" : cobro?.metodos.includes("paypal") ? "paypal" : null
    if (metodo) pagoUrl = (await ligaDePago(knex, conCobro, metodo, logger)).url
  } catch (e) {
    logger.error(`[licitacion] ${folio} no se pudo preparar el cobro: ${(e as Error).message}`)
  }

  res.json({ ok: true, pago_url: pagoUrl, cobro })

  const primerPago = cobro?.siguiente
  await asegurarPrivacidad(knex)
  const compartirContacto = quiereCompartir && privacidadDe(s).contacto === "autorizacion"
  if (compartirContacto) await knex(T_SOLICITUD).where({ id: s.id }).update({ compartir_contacto: true }).catch(() => undefined)
  const bloqueContacto = compartirContacto
    ? `<p style="color:#40403A;background:#EEF6F0;padding:10px 12px;border-radius:8px"><strong>El cliente compartió su contacto contigo:</strong><br>` +
      [s.contacto?.nombre, s.contacto?.empresa, s.contacto?.email, s.contacto?.telefono && `Tel. ${s.contacto.telefono}`, s.contacto?.whatsapp && `WhatsApp ${s.contacto.whatsapp}`]
        .filter(Boolean)
        .map((x: string) => esc(x))
        .join("<br>") +
      `</p>`
    : ""
  const resumen =
    `<table style="border-collapse:collapse;font-size:14px">` +
    fila("Folio", folio) +
    fila("Taller", p.taller) +
    fila("Precio", pesos(Number(p.precio))) +
    fila("Entrega", `${p.dias} días`) +
    (primerPago && primerPago.tipo === "anticipo" ? fila("Anticipo", `${pesos(primerPago.monto)} (${cobro?.anticipo_pct}%)`) : "") +
    `</table>`
  const directo = cobro?.modo === "taller"

  const avisos = [
    process.env.HETNA_LEADS_EMAIL && {
      to: process.env.HETNA_LEADS_EMAIL,
      subject: `[${folio}] El cliente eligió a ${p.taller}`,
      html: marco(
        "Propuesta elegida",
        resumen +
          `<table style="border-collapse:collapse;font-size:14px;margin-top:12px">` +
          fila("Cliente", s.contacto?.nombre || "") +
          fila("Correo", s.contacto?.email || "") +
          fila("Teléfono", s.contacto?.telefono || "") +
          fila("Cobro", directo ? `Directo al taller (${cobro?.metodos.join(" y ")}), comisión HETNA ${cobro?.comision_pct ?? 1}%` : `Cobra HETNA y se transfiere al taller al confirmar la entrega, menos la comisión HETNA (${cobro?.comision_pct ?? 1}%) y la del cobro (Mercado Pago / Stripe)`) +
          fila("Liga de pago", pagoUrl ? "Generada y enviada al cliente" : "NO se generó: mándala a mano") +
          `</table>`
      ),
    },
    p.taller_email && {
      to: p.taller_email,
      subject: `[${folio}] ¡El cliente eligió tu propuesta!`,
      html: marco(
        "¡Ganaste la solicitud!",
        resumen +
          `<p style="color:#40403A">${
            directo
              ? `El cliente te paga directo a tu ${esc(cobro?.metodos.includes("mercadopago") ? "Mercado Pago" : "PayPal")}. ${esc(cobro?.metodos.includes("mercadopago") ? "Mercado Pago" : "PayPal")} te descuenta su comisión normal de cobro y la comisión HETNA es de ${cobro?.comision_pct ?? 1}% por usar la plataforma.`
              : `El cliente le paga a HETNA y te transferimos cuando confirme que recibió. Al transferirte se descuentan la comisión HETNA (${cobro?.comision_pct ?? 1}%) y lo que Mercado Pago cobra por recibir el pago. Conecta tu Mercado Pago en la app para cobrar directo la próxima vez.`
          }</p>` +
          bloqueContacto +
          `<p style="color:#40403A;background:#FFF8EE;padding:10px 12px;border-radius:8px"><strong>Recomendado: formalicen su acuerdo con HETNA SafeDeal.</strong> Es opcional, pero protege a los dos (pagos, entregas, calidad y planos). Se prepara y se firma desde HETNA con un código por correo.</p>` +
          `<p style="color:#40403A">Te avisaremos cuando el cliente pague. <strong>No inicies el trabajo antes de esa confirmación.</strong></p>` +
          boton("Ver en mi panel", `${VENDOR_URL}/solicitudes`)
      ),
    },
    s.contacto?.email && {
      to: s.contacto.email,
      subject: `[${folio}] Elegiste la propuesta de ${p.taller}`,
      html: marco(
        "¡Listo! Elegiste tu propuesta",
        resumen +
          (pagoUrl
            ? `<p style="color:#40403A">${
                primerPago?.tipo === "anticipo"
                  ? `Paga el anticipo de ${esc(pesos(primerPago.monto))} para que ${esc(p.taller)} empiece. El resto lo pagas desde tu misma liga cuando te lo pida.`
                  : `Paga de forma segura para que ${esc(p.taller)} empiece a fabricar.`
              }</p>` + boton("Pagar ahora", pagoUrl)
            : `<p style="color:#40403A">En breve te enviamos la liga de pago. El pago y el seguimiento de tu pedido se hacen dentro de HETNA.</p>`) +
          `<p style="color:#40403A;background:#FFF8EE;padding:10px 12px;border-radius:8px"><strong>Recomendado: formalicen su acuerdo con HETNA SafeDeal.</strong> Es opcional, pero protege a los dos (pagos, entregas, calidad y planos). Se prepara y se firma desde HETNA con un código por correo.</p>` +
          `<p style="color:#6B675C;font-size:13px;margin-top:16px">Tu pedido: <a href="${esc(ligaPropuestas(token))}">${esc(ligaPropuestas(token))}</a></p>`
      ),
    },
  ].filter(Boolean) as { to: string; subject: string; html: string }[]

  await pushATalleres(
    knex,
    [p.seller_id],
    { titulo: "¡Ganaste una solicitud!", cuerpo: `${folio}: el cliente eligió tu propuesta. No inicies hasta que confirme el pago.`, url: "/seller/solicitudes", etiqueta: `sol-${s.id}` },
    logger
  )
  for (const a of avisos) {
    const r = await sendEmail(a)
    if (!r.sent) logger.info(`[licitacion] aviso de elección no enviado: ${r.reason}`)
    await new Promise((r) => setTimeout(r, 600))
  }
  await avisarNoElegidos(knex, s, p, logger).catch((e: Error) => logger.warn(`[licitacion] aviso a no elegidos: ${e.message}`))
  logger.info(`[licitacion] ${folio} elegida propuesta ${p.id}; cobro ${cobro?.modo || "—"}; liga de pago: ${pagoUrl ? "sí" : "no"}`)
}
