// GET /store/solicitudes-taller/:token/propuestas/:id/pdf
// Fase 13: PDF de la cotización de un taller, hecho por HETNA (lib/pdf-cotizacion.ts).
// La liga secreta de la solicitud es la credencial del cliente, igual que en su
// página de propuestas. El PDF no lleva datos de contacto ni la liga secreta.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_PROPUESTA, T_SOLICITUD, asegurarTablas, folioTexto, ocultarContacto } from "../../../../../../../lib/licitacion"
import { asegurarPropuestaFormal, venceEn } from "../../../../../../../lib/licitacion-propuesta"
import { asegurarVersiones } from "../../../../../../../lib/licitacion-versiones"
import { asegurarCobro } from "../../../../../../../lib/licitacion-cobro"
import { cobraSiempreHetna } from "../../../../../../../lib/fase4"
import { cotizacionVigente } from "../../../../../../../lib/cotizacion-propuesta"
import { generarPdfCotizacion, nombrePdfCotizacion } from "../../../../../../../lib/pdf-cotizacion"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const token = String(req.params.token || "")
  if (token.length < 32) return res.status(404).json({ message: "Solicitud no encontrada." })
  await asegurarTablas(knex)
  await asegurarCobro(knex)
  await asegurarPropuestaFormal(knex)
  await asegurarVersiones(knex)
  const s = await knex(T_SOLICITUD).where({ token }).first()
  if (!s) return res.status(404).json({ message: "Solicitud no encontrada." })
  const p = await knex(`${T_PROPUESTA} as p`)
    .join("seller as v", "v.id", "p.seller_id")
    .where({ "p.id": String(req.params.id), "p.solicitud_id": s.id })
    .first("p.*", "v.name as taller", "v.metadata")
  if (!p) return res.status(404).json({ message: "Propuesta no encontrada." })

  const precio = Number(p.precio)
  const limpio = (v: unknown) => ocultarContacto(String(v ?? "").trim())
  const folio = folioTexto(s.folio)
  const version = Number(p.version) || 1
  const bytes = await generarPdfCotizacion({
    folio,
    fecha: new Date(p.updated_at || p.created_at),
    version,
    taller: String(p.taller || "Taller"),
    verificado: p.metadata?.verificado === true || p.metadata?.verificado === "true",
    moneda: p.moneda || "MXN",
    precio,
    cotizacion: cotizacionVigente(p.cotizacion, precio),
    incluye_envio: p.incluye_envio === "si",
    dias: Number(p.dias) || 0,
    fecha_entrega: p.fecha_entrega ? new Date(p.fecha_entrega).toISOString().slice(0, 10) : null,
    vence: venceEn(p),
    // Igual que en la página del cliente: si HETNA cobra siempre, se paga completo
    anticipo_pct: (s.cobro === "taller" || !cobraSiempreHetna()) && p.anticipo_pct && p.anticipo_pct < 100 ? Number(p.anticipo_pct) : null,
    materiales: limpio(p.materiales),
    operaciones: limpio(p.operaciones),
    condiciones_pago: limpio(p.condiciones_pago),
    garantia: limpio(p.garantia),
    observaciones: limpio(p.observaciones),
    condiciones: limpio(p.condiciones),
  })
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `attachment; filename="${nombrePdfCotizacion(folio, String(p.taller || ""), version)}"`)
  res.setHeader("Cache-Control", "private, no-store")
  res.send(Buffer.from(bytes))
}
