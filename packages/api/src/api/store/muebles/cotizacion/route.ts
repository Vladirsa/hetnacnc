// POST /store/muebles/cotizacion — manda el presupuesto del diseñador de muebles como
// cotización formal al Cotizador (la app) del taller vinculado a esta cuenta.
// Se guarda en la base de la app igual que «Cotización en 1 minuto» del panel
// (lib/cotizacion-panel.ts): sale con folio, aparece en la app, cuenta en el cupo
// de su plan y trae la liga pública /c/<token> donde el cliente acepta y paga.
//   { cliente: { nombre, whatsapp?, correo? }, partidas: [{ concepto, cantidad, precio }],
//     iva, anticipo_pct, vigencia_dias, notas } -> { folio, liga, total, anticipo, whatsapp, mensaje }
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { crearCotizacionEnNegocio, validarCotizacion } from "../../../../lib/cotizacion-panel"
import { negocioVinculado } from "../../../../lib/cotizador-vinculo"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const customerId = req.auth_context.actor_id
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  try {
    const d = validarCotizacion({ ...(req.body as object), iva_pct: 16 })
    const negocioId = await negocioVinculado(knex, customerId)
    if (!negocioId) {
      return res.status(409).json({
        ok: false,
        sinVinculo: true,
        mensaje: "Para registrar la cotización, conecta tu Cotizador (si no lo tienes, se activa con 14 días de prueba). Luego vuelve a darle a «Registrar en mi Cotizador».",
      })
    }
    const r = await crearCotizacionEnNegocio(negocioId, d, "Creado desde el diseñador de muebles de HETNA")
    res.json({ ok: true, ...r })
  } catch (e) {
    const err = e as Error & { status?: number }
    res.status(err.status || 503).json({ ok: false, mensaje: err.status ? err.message : "No se pudo registrar la cotización en tu Cotizador. Intenta en un momento." })
  }
}
