// GET /admin/hetna-embudo?dias=30
// Embudo de compra (herramientas y tienda) para la pantalla "Resultados" del dashboard (lib/embudo-compra).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { calcularEmbudo } from "../../../lib/embudo-compra"
import { nombreHerramienta } from "../../../lib/herramienta-correo"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const dias = Math.min(365, Math.max(1, Number(req.query.dias) || 30))
  const e = await calcularEmbudo(req.scope, dias, req.scope.resolve("logger"))
  if (e.herramientas) e.herramientas.por_herramienta = e.herramientas.por_herramienta.map((h) => ({ ...h, nombre: nombreHerramienta(h.herramienta) }))
  res.json(e)
}
