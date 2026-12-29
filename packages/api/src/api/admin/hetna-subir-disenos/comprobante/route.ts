// POST /admin/hetna-subir-disenos/comprobante (multipart: comprobante, sku) -> { comprobante_key }
// GET  /admin/hetna-subir-disenos/comprobante?sku=... -> { url } (liga privada de 10 minutos)
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listaDeArchivos } from "../../../cam-multipart"
import { getSignedDownloadUrl } from "../../../../lib/backblaze"
import { asegurarOrigen, guardarComprobante, knexDe, T_ORIGEN } from "../../../../lib/origen-disenos"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const [f] = listaDeArchivos(req)
  if (!f) return res.status(400).json({ message: "No llegó el comprobante." })
  try {
    res.json(await guardarComprobante(f.buffer, f.originalname, String((req.body as any)?.sku || "")))
  } catch (e) {
    res.status(400).json({ message: (e as Error).message })
  }
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = knexDe(req.scope)
  await asegurarOrigen(knex)
  const fila = await knex(T_ORIGEN).where({ sku: String(req.query.sku || "") }).first("comprobante_key")
  if (!fila?.comprobante_key) return res.status(404).json({ message: "Este diseño no tiene comprobante." })
  const liga = await getSignedDownloadUrl(fila.comprobante_key, 600)
  if (!liga.ok) return res.status(503).json({ message: "No se pudo abrir el comprobante. Intenta en un momento." })
  res.json({ url: liga.url })
}
