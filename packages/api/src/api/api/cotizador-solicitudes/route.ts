import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { LIGA_ALTA_TALLER, comoTaller, lanzarSiError, solicitudesAvisadas, tallerApp } from "../../../lib/cotizador-solicitudes"
import { GET as panelSolicitudes } from "../../vendor/hetna-solicitudes/route"
import { responderTaller } from "../cotizador-catalogo/responder"
import { tokenDe } from "../cotizador-suscripcion/respuesta"

// GET https://hetnacnc.com/api/cotizador-solicitudes  (sesión de Supabase del taller)
//   -> { vinculado: true,  taller, solicitudes, cupo, cobro_taller }   (las mismas del panel del taller)
//   -> { vinculado: false, alta, solicitudes }                         (las que se le avisaron, vista pública)
// Ver lib/cotizador-solicitudes.ts.
export const GET = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "solicitudes", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { negocio, seller } = await tallerApp(knex, tokenDe(req))
    if (!seller) return { vinculado: false, alta: LIGA_ALTA_TALLER, solicitudes: await solicitudesAvisadas(knex, negocio.id) }
    const datos = lanzarSiError(await comoTaller(panelSolicitudes, req, seller.id, { query: { ocultas: req.query.ocultas === "1" ? "1" : "" } }))
    return { vinculado: true, taller: { nombre: seller.name || negocio.nombre || "" }, ...datos }
  })
