import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cuentaParaCotizar } from "../../../../../lib/cotizador-activar"
import { ErrorSuscripcion } from "../../../../../lib/cotizador-suscripciones"
import { comoTaller, lanzarSiError, tallerApp } from "../../../../../lib/cotizador-solicitudes"
import { POST as mandarPropuesta } from "../../../../vendor/hetna-solicitudes/[id]/propuesta/route"
import { responderTaller } from "../../../cotizador-catalogo/responder"
import { tokenDe } from "../../../cotizador-suscripcion/respuesta"

// POST https://hetnacnc.com/api/cotizador-solicitudes/<id>/propuesta  (sesión de Supabase del taller)
// Cuerpo: el mismo de la propuesta del panel del taller { precio, dias, vigencia_dias, incluye_envio, condiciones, ... }.
// La manda su taller de HETNA, sólo si ya puede cotizar: lo mismo que exige el
// panel antes de esta ruta (api/vendor/hetna-alta/middlewares.ts, `cotizar`),
// que aquí no corre porque se llama al handler directo. Ver lib/cotizador-activar.ts.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "propuesta", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { correo, usuarioId, seller } = await tallerApp(knex, tokenDe(req))
    const id = String((req.params as any)?.id || "").slice(0, 80)
    const cuenta = await cuentaParaCotizar(knex, seller, usuarioId, correo, id)
    if (!seller || cuenta.estado !== "listo") throw new ErrorSuscripcion(cuenta.mensaje, 403)
    return lanzarSiError(await comoTaller(mandarPropuesta, req, seller.id, { params: { id }, body: req.body || {} }))
  })
