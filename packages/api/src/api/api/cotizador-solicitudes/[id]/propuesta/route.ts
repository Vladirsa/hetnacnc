import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorSuscripcion } from "../../../../../lib/cotizador-suscripciones"
import { LIGA_ALTA_TALLER, comoTaller, lanzarSiError, tallerApp } from "../../../../../lib/cotizador-solicitudes"
import { POST as mandarPropuesta } from "../../../../vendor/hetna-solicitudes/[id]/propuesta/route"
import { responderTaller } from "../../../cotizador-catalogo/responder"
import { tokenDe } from "../../../cotizador-suscripcion/respuesta"

// POST https://hetnacnc.com/api/cotizador-solicitudes/<id>/propuesta  (sesión de Supabase del taller)
// Cuerpo: el mismo de la propuesta del panel del taller { precio, dias, vigencia_dias, incluye_envio, condiciones, ... }.
// La manda su taller de HETNA (mismo correo); sin él responde 403 con la liga para activarlo.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "propuesta", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { seller } = await tallerApp(knex, tokenDe(req))
    if (!seller) {
      throw new ErrorSuscripcion(`Para mandar tu precio activa tu taller en HETNA con este mismo correo: ${LIGA_ALTA_TALLER}`, 403)
    }
    const id = String((req.params as any)?.id || "").slice(0, 80)
    return lanzarSiError(await comoTaller(mandarPropuesta, req, seller.id, { params: { id }, body: req.body || {} }))
  })
