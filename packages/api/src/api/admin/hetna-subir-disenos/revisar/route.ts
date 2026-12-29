// POST /admin/hetna-subir-disenos/revisar { huellas, sku? } -> { repetidos }
// Se pregunta ANTES de subir: así no se gasta espacio ni IA en un diseño que ya está.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { STORE_URL } from "../../../../lib/licitacion"
import { buscarRepetidos, knexDe, limpiarHuellas } from "../../../../lib/origen-disenos"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const b = (req.body || {}) as Record<string, unknown>
  const r = await buscarRepetidos(knexDe(req.scope), limpiarHuellas(b.huellas), String(b.sku || ""))
  res.json({ repetidos: r.map((x) => ({ sku: x.sku, titulo: x.titulo, estado: x.estado, url: x.estado === "published" ? `${STORE_URL}/mx/products/${x.handle}` : "" })) })
}
