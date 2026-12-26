import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { cobraSiempreHetna, configFase4 } from "../../../lib/fase4"

// GET /store/fase4 → { activa, cobra_siempre, expres_pct } (lo que la tienda necesita mostrar)
// cobra_siempre: HETNA cobra todos los trabajos de fabricación; los textos públicos de
// pago cambian con él (apps/storefront/src/lib/hetna/cobro-fabricacion.ts).
export const GET = async (_req: MedusaRequest, res: MedusaResponse) => {
  const c = configFase4()
  res.setHeader("Cache-Control", "public, max-age=300")
  res.json({ activa: c.activa, cobra_siempre: cobraSiempreHetna(), expres_pct: c.activa ? c.expresPct : null, garantia: c.activa && c.compensacionPctDia ? { pct_dia: c.compensacionPctDia, tope_pct: c.compensacionTopePct } : null })
}
