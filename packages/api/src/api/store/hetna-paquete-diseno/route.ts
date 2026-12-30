// GET /store/hetna-paquete-diseno?product_id=prod_... -> { paquete, sueltos }
// Para la ficha de un diseño: el paquete que lo trae o, si es paquete, sus diseños
// que también se venden sueltos (lib/paquete-disenos.ts). Sin datos, vacío.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { knexDe } from "../../../lib/origen-disenos"
import { paqueteDeDiseno } from "../../../lib/paquete-disenos"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const id = String(req.query.product_id || "")
  const vacio = { paquete: null, sueltos: [] }
  if (!/^prod_[A-Za-z0-9]+$/.test(id)) return res.json(vacio)
  try {
    const r = await paqueteDeDiseno(knexDe(req.scope), id)
    res.setHeader("Cache-Control", "public, max-age=300")
    res.json(r)
  } catch (e) {
    req.scope.resolve("logger").warn(`[paquete-diseno] ${id}: ${(e as Error).message}`)
    res.json(vacio)
  }
}
