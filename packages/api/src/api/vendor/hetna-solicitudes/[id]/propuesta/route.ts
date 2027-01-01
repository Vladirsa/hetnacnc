import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { servicioTalleres } from "../../../../../lib/alta-taller"
import { cupoLicitacion, mensajeSinCupo } from "../../../../../lib/licitacion-plan"
import { sendEmail } from "../../../../../lib/resend"
import { avisarPropuestaNueva } from "../../../../../lib/propuesta-aviso"
import {
  T_PROPUESTA, T_SOLICITUD, asegurarTablas, boton, fila, folioTexto, ligaPropuestas, marco, nuevoId, ocultarContacto, recibePropuestas,
} from "../../../../../lib/licitacion"
import { asegurarPropuestaFormal, faltantesObligatorios, leerDesglose, leerPropuestaFormal, propuestaVencida } from "../../../../../lib/licitacion-propuesta"
import { leerCotizacion } from "../../../../../lib/cotizacion-propuesta"
import { faltaNda, relacionTaller, tallerPuedeVer } from "../../../../../lib/licitacion-privacidad"
import { cambiarEtapa, etapaDe } from "../../../../../lib/seguimiento"
import { cobraSiempreHetna } from "../../../../../lib/fase4"
import { asegurarCobro } from "../../../../../lib/licitacion-cobro"
import { T_VERSION, asegurarVersiones, cambio, diferencias, guardarVersion, marcarRespondidas } from "../../../../../lib/licitacion-versiones"

type Body = {
  precio?: number | string
  dias?: number | string
  vigencia_dias?: number | string
  incluye_envio?: boolean | string
  condiciones?: string
  // Anticipo que pide el taller (10 a 100 %). Sólo aplica si el cliente le paga
  // directo (Mercado Pago o PayPal conectados); si cobra HETNA, se paga el 100 %.
  anticipo_pct?: number | string
  // Licitaciones 3.0 (Fase 2): propuesta formal
  moneda?: string
  materiales?: string
  operaciones?: string
  fecha_entrega?: string
  condiciones_pago?: string
  garantia?: string
  observaciones?: string
  // Por qué cambia la propuesta (lo ve el cliente en el historial de versiones)
  motivo_cambio?: string
  // Fase B3: precio por partes { corte, canto, herrajes, armado, instalacion, flete }; suma = precio
  desglose?: Record<string, unknown>
  // Fase 12: cotización armada en HETNA { conceptos: [{ descripcion, cantidad, precio_unitario }], envio, mas_iva }.
  // Si viene, su total ES el precio de la propuesta (se ignora `precio`).
  cotizacion?: Record<string, unknown> | string | null
}

// El taller manda (o actualiza) su propuesta a una solicitud.
export const POST = async (req: AuthenticatedMedusaRequest<Body>, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })

  const b = (req.body || {}) as Body
  // Fase 12: el panel del taller manda los conceptos y HETNA calcula el total.
  // WhatsApp y el cotizador rápido siguen mandando sólo el precio.
  const cot = leerCotizacion(b.cotizacion, ocultarContacto)
  if (cot.error) return res.status(400).json({ message: cot.error })
  const precio = cot.totales ? cot.totales.total : Number(String(b.precio ?? "").replace(/[^\d.]/g, ""))
  const dias = Math.round(Number(b.dias))
  const vigencia = Math.round(Number(b.vigencia_dias || 15))
  if (!(precio > 0) || precio > 50_000_000) return res.status(400).json({ message: "Escribe un precio válido." })
  if (!(dias >= 1 && dias <= 365)) return res.status(400).json({ message: "Escribe los días de entrega (1 a 365)." })
  const condiciones = ocultarContacto(String(b.condiciones ?? "").trim().slice(0, 1500))
  // Con costo de envío en la cotización, el precio ya lo incluye
  const incluye = (cot.cotizacion?.envio || 0) > 0 || b.incluye_envio === true || b.incluye_envio === "true" || b.incluye_envio === "si" ? "si" : "no"
  const anticipoRaw = Math.round(Number(b.anticipo_pct ?? 100) / 5) * 5
  // Si HETNA cobra siempre, el cliente paga el 100 % al elegir: no se guarda anticipo
  const anticipo = !cobraSiempreHetna() && anticipoRaw >= 10 && anticipoRaw <= 100 ? anticipoRaw : 100
  const desglose = leerDesglose(b.desglose, precio)
  if (desglose.error) return res.status(400).json({ message: desglose.error })

  await asegurarTablas(knex)
  await asegurarCobro(knex)
  await asegurarPropuestaFormal(knex)
  await asegurarVersiones(knex)
  const formal = leerPropuestaFormal(b as Record<string, unknown>, ocultarContacto)
  // Propuesta completa o no se envía: el cliente compara con los mismos datos
  const faltan = faltantesObligatorios(formal)
  if (faltan.length) return res.status(400).json({ message: `Para que el cliente pueda comparar, agrega ${faltan.join(", ")}.`, faltan })
  const s = await knex(T_SOLICITUD).where({ id: String(req.params.id) }).first()
  if (!s) return res.status(404).json({ message: "Solicitud no encontrada." })
  if (s.estado !== "abierta") return res.status(409).json({ message: "Esta solicitud ya cerró." })
  if (s.modo === "directa" && s.taller_id !== sellerId) return res.status(403).json({ message: "Esta solicitud es para otro taller." })
  // Fase 3: el cliente pidió propuestas sólo de talleres verificados
  if (s.solo_verificados) {
    const yo = await knex("seller").where({ id: sellerId }).first("metadata")
    if (!(yo?.metadata?.verificado === true || yo?.metadata?.verificado === "true"))
      return res.status(403).json({ message: "El cliente pidió propuestas sólo de talleres verificados. Verifica tu taller desde Verificación." })
  }
  // Licitación privada: sólo los talleres invitados
  const rel = await relacionTaller(knex, s, sellerId)
  if (!tallerPuedeVer(s, rel)) return res.status(403).json({ message: "Esta licitación es privada: sólo participan los talleres invitados." })
  // El cliente pidió acuerdo de confidencialidad: primero se acepta
  if (faltaNda(s, rel)) return res.status(403).json({ message: "Este cliente pide acuerdo de confidencialidad: léelo y acéptalo antes de cotizar.", nda: true })

  const previa = await knex(T_PROPUESTA).where({ solicitud_id: s.id, seller_id: sellerId }).first()
  // Pasada la fecha de cierre ya no entran propuestas nuevas; la que el taller
  // ya mandó sí la puede corregir mientras el cliente no elija.
  if (!previa && !recibePropuestas(s)) {
    return res.status(409).json({ message: "Esta solicitud ya cerró a propuestas nuevas." })
  }
  // Cupo mensual de propuestas según el plan (lib/licitacion-plan.ts). Corregir
  // una propuesta y contestar una solicitud dirigida al taller no cuentan.
  if (!previa && s.modo !== "directa") {
    const seller = await servicioTalleres(req.scope).retrieveSeller(sellerId).catch(() => null)
    const cupo = seller ? await cupoLicitacion(knex, sellerId, seller).catch(() => null) : null
    if (cupo && cupo.quedan === 0) {
      return res.status(402).json({ message: mensajeSinCupo(cupo), cupo })
    }
  }
  const datos: Record<string, any> = { precio, dias, vigencia_dias: vigencia, incluye_envio: incluye, condiciones, anticipo_pct: anticipo, desglose: desglose.desglose ? JSON.stringify(desglose.desglose) : null, cotizacion: cot.cotizacion ? JSON.stringify(cot.cotizacion) : null, ...formal, updated_at: knex.fn.now() }
  // Fase 4: si estaba vencida, volver a mandarla (aunque sea igual) la confirma
  const estabaVencida = Boolean(previa && previa.estado === "enviada" && propuestaVencida(previa))
  // Corrección: la propuesta anterior se guarda como versión (antes se perdía)
  let cambios: ReturnType<typeof diferencias> = []
  if (previa && cambio(previa, datos)) {
    cambios = diferencias(previa, datos)
    datos.version = await guardarVersion(knex, previa, String(b.motivo_cambio ?? "").trim() || null, "taller")
    await marcarRespondidas(knex, previa.id)
  }
  if (previa) {
    await knex(T_PROPUESTA).where({ id: previa.id }).update(datos)
  }
  const propuestaId = previa ? previa.id : nuevoId("prop")
  if (!previa) {
    await knex(T_PROPUESTA).insert({ id: propuestaId, solicitud_id: s.id, seller_id: sellerId, ...datos })
  }
  res.json({ ok: true, actualizada: Boolean(previa), version: datos.version ?? previa?.version ?? 1 })

  // Propuesta corregida: se le avisa al cliente qué cambió. Fase 5: un correo por
  // hora como máximo (cada corrección guarda una versión; si ya hubo otra en la
  // última hora, ese correo ya salió). Los cambios siguientes se ven en su página,
  // en el historial de versiones.
  const avisoReciente =
    previa && cambios.length
      ? Number(
          ((await knex(T_VERSION)
            .where({ propuesta_id: previa.id })
            .where("created_at", ">", knex.raw("now() - interval '1 hour'"))
            .count("* as n")
            .first()
            .catch(() => null)) as any)?.n || 0
        ) > 1
      : false
  if (previa && cambios.length && s.contacto?.email && !avisoReciente) {
    const folio = folioTexto(s.folio)
    const r = await sendEmail({
      to: s.contacto.email,
      subject: `[${folio}] Un taller actualizó su propuesta`,
      html: marco(
        "Un taller actualizó su propuesta",
        `<table style="border-collapse:collapse;font-size:14px">` +
          fila("Folio", folio) +
          fila("Versión", String(datos.version)) +
          cambios.map((c) => fila(c.campo, `${c.antes} → ${c.despues}`)).join("") +
          `</table>` +
          boton("Ver y comparar", ligaPropuestas(s.token))
      ),
    })
    if (!r.sent) logger.info(`[licitacion] aviso de propuesta actualizada no enviado: ${r.reason}`)
  }

  // Fase 4: la confirmó sin cambios. Con cambios ya salió el aviso de arriba.
  if (estabaVencida && !cambios.length && s.contacto?.email) {
    const folio = folioTexto(s.folio)
    const r = await sendEmail({
      to: s.contacto.email,
      subject: `[${folio}] Un taller confirmó su propuesta`,
      html: marco(
        "Un taller confirmó su propuesta",
        `<table style="border-collapse:collapse;font-size:14px">` +
          fila("Folio", folio) +
          fila("Precio", `$${precio.toLocaleString("es-MX", { minimumFractionDigits: 2 })} ${formal.moneda}`) +
          fila("Entrega", `${dias} días`) +
          `</table>` +
          `<p style="margin:12px 0 0;color:#40403A">Ya puedes elegirla y pagar.</p>` +
          boton("Ver y elegir", ligaPropuestas(s.token))
      ),
    })
    if (!r.sent) logger.info(`[licitacion] aviso de propuesta confirmada no enviado: ${r.reason}`)
  }

  // La primera propuesta pasa la solicitud a "cotizada". Sin correo propio:
  // el aviso de propuesta nueva de abajo ya se lo dice al cliente.
  if (!previa && etapaDe(s) === "enviada_talleres") {
    await cambiarEtapa(knex, s, "cotizada", { actor: "taller", correo: false }).catch((e: Error) =>
      logger.warn(`[seguimiento] no se pudo marcar cotizada: ${e.message}`)
    )
  }

  // Aviso al cliente (solo la primera vez que este taller propone)
  if (!previa) await avisarPropuestaNueva(knex, logger, s, { id: propuestaId, precio, moneda: formal.moneda, dias })
}
