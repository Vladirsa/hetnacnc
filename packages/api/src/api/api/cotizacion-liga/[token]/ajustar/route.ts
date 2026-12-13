import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ajustar } from "../../../../../lib/cotizacion-ajustable"
import { responder } from "../../../cotizador-suscripcion/respuesta"

// POST https://hetnacnc.com/api/cotizacion-liga/<token>/ajustar
// { version, nombre, seleccion: { lineas, extras }, anticipo, factura }
// El cliente manda su versión ajustada y aprobada. El precio lo calcula el servidor.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => ajustar(String(req.params.token || ""), (req.body || {}) as Record<string, any>, req.scope.resolve("logger")))
