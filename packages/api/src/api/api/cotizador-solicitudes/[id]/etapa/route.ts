import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cuentaDe, veSolicitudesDelPanel } from "../../../../../lib/cotizador-activar"
import { ErrorSuscripcion } from "../../../../../lib/cotizador-suscripciones"
import { comoTaller, lanzarSiError, tallerApp } from "../../../../../lib/cotizador-solicitudes"
import { POST as avanzarDelPanel } from "../../../../vendor/hetna-solicitudes/[id]/etapa-taller/route"
import { responderTaller } from "../../../cotizador-catalogo/responder"
import { tokenDe } from "../../../cotizador-suscripcion/respuesta"

// POST https://hetnacnc.com/api/cotizador-solicitudes/<id>/etapa  (sesión de Supabase del taller)
// El taller que ganó avanza su pedido desde la app (En corte → En producción →
// En acabado → Listo para entregar), lo mismo que en su panel: sólo con el
// pago confirmado, y el cliente recibe el aviso (correo, celular y WhatsApp si
// lo verificó). Ver lib/etapa-taller.ts.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "etapa", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { correo, usuarioId, seller } = await tallerApp(knex, tokenDe(req))
    const cuenta = cuentaDe(seller, usuarioId, correo)
    if (!seller || !veSolicitudesDelPanel(cuenta.estado)) throw new ErrorSuscripcion(cuenta.mensaje, 403)
    const id = String((req.params as any)?.id || "").slice(0, 80)
    return lanzarSiError(await comoTaller(avanzarDelPanel, req, seller.id, { params: { id } }))
  })
