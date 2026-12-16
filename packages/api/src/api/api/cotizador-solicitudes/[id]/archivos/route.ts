import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cuentaDe, veSolicitudesDelPanel } from "../../../../../lib/cotizador-activar"
import { ErrorSuscripcion } from "../../../../../lib/cotizador-suscripciones"
import { comoTaller, lanzarSiError, tallerApp } from "../../../../../lib/cotizador-solicitudes"
import { GET as archivosDelPanel } from "../../../../vendor/hetna-solicitudes/[id]/archivos/route"
import { responderTaller } from "../../../cotizador-catalogo/responder"
import { tokenDe } from "../../../cotizador-suscripcion/respuesta"

// GET https://hetnacnc.com/api/cotizador-solicitudes/<id>/archivos  (sesión de Supabase del taller)
// Las mismas ligas (1 hora) que ve el taller en su panel, para abrir el DXF o
// STL del cliente en el simulador de la app. Mismos permisos: privacidad del
// cliente, acuerdo de confidencialidad y "sólo para el taller elegido".
export const GET = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "archivos", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { correo, usuarioId, seller } = await tallerApp(knex, tokenDe(req))
    const cuenta = cuentaDe(seller, usuarioId, correo)
    if (!seller || !veSolicitudesDelPanel(cuenta.estado)) throw new ErrorSuscripcion(cuenta.mensaje, 403)
    const id = String((req.params as any)?.id || "").slice(0, 80)
    return lanzarSiError(await comoTaller(archivosDelPanel, req, seller.id, { params: { id } }))
  })
