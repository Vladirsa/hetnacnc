import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { estadoVinculoApp } from "../../../../lib/cotizador-vinculo"
import { responder, tokenDe } from "../respuesta"

// POST https://hetnacnc.com/api/cotizador-suscripcion/vinculo
// La app (sesión de un usuario del taller) pregunta si su taller ya está vinculado con
// una cuenta de hetnacnc.com, para mostrar "Vinculado" en vez de pedir otra vez el
// código. Sólo lee; el correo de la tienda va enmascarado (ve***@gmail.com).
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    return estadoVinculoApp(knex, tokenDe(req))
  })
