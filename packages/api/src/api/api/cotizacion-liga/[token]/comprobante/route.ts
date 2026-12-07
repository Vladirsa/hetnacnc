import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { subirComprobante } from "../../../../../lib/cotizacion-comprobante"
import { ipCliente } from "../../../../../lib/ip-cliente"
import { responderTaller } from "../../../cotizador-catalogo/responder"

// POST (multipart/form-data) https://hetnacnc.com/api/cotizacion-liga/<token>/comprobante
//   archivo (foto o PDF), monto, nombre, nota, sitio_web (trampa)
// Sin sesión: el cliente final sube el comprobante de su transferencia o depósito.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "comprobante", () => {
    const archivos = ((req as any).files || {}) as Record<string, any[]>
    return subirComprobante(
      String(req.params.token || ""),
      (req.body || {}) as Record<string, any>,
      archivos.archivo || [],
      ipCliente(req as any),
      req.scope.resolve("logger")
    )
  })
