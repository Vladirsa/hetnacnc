// POST /admin/hetna-subir-disenos/giro (multipart: giro, sku?) -> { url }
// La vista 360 la hace el navegador; aquí sólo se guarda. Con sku, se le pone a un
// diseño que ya está en la tienda.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listaDeArchivos } from "../../../cam-multipart"
import { ponerGiro360 } from "../../../../lib/origen-disenos"
import { guardarGiro360 } from "../../../../lib/subir-disenos"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const [f] = listaDeArchivos(req)
  if (!f) return res.status(400).json({ message: "No llegó la vista 360." })
  const sku = String((req.body as any)?.sku || "")
  try {
    const { url } = await guardarGiro360(req.scope, f.buffer)
    if (sku) await ponerGiro360(req.scope, sku, url)
    res.json({ url })
  } catch (e) {
    req.scope.resolve("logger").warn(`[subir-disenos] vista 360 ${sku}: ${(e as Error).message}`)
    res.status(400).json({ message: (e as Error).message })
  }
}
