// GET /store/maquinas/plantilla?tipo=router-cnc -> plantilla de Excel para cargar
// máquinas (todas las hojas, o sólo la del tipo pedido).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { categoriaPorSlug } from "../../../../lib/maquinas/catalogo"
import { plantillaExcel } from "../../../../lib/maquinas/excel"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const tipo = String((req.query as any)?.tipo || "")
  const slugs = tipo && categoriaPorSlug(tipo) ? [tipo] : undefined
  const buf = await plantillaExcel(slugs)
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  res.setHeader("Content-Disposition", `attachment; filename="plantilla-maquinas-hetna${slugs ? `-${tipo}` : ""}.xlsx"`)
  res.setHeader("Cache-Control", "public, max-age=3600")
  res.send(buf)
}
