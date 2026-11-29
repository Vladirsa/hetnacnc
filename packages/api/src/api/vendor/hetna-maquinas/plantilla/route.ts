// GET /vendor/hetna-maquinas/plantilla?tipo=router-cnc -> Excel para cargar muchas máquinas.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { categoriaPorSlug } from "../../../../lib/maquinas/catalogo"
import { plantillaExcel } from "../../../../lib/maquinas/excel"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const tipo = String((req.query as any)?.tipo || "")
  const slugs = tipo && categoriaPorSlug(tipo) ? [tipo] : undefined
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  res.setHeader("Content-Disposition", `attachment; filename="plantilla-maquinas-hetna${slugs ? `-${tipo}` : ""}.xlsx"`)
  res.send(await plantillaExcel(slugs))
}
