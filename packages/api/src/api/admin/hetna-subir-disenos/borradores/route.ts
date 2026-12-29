// GET  /admin/hetna-subir-disenos/borradores -> { borradores }
// POST /admin/hetna-subir-disenos/borradores { sku, origen, origen_detalle, comprobante_key?, derechos_confirmados }
// POST ... { sku, accion: "ocultar" } lo quita de la venta y lo deja en borrador.
//      Sin accion: pone a la venta un borrador, con el mismo requisito de origen que publicar directo.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { STORE_URL } from "../../../../lib/licitacion"
import { guardarOrigen, knexDe, listarBorradores, pasarABorrador, publicarBorrador, revisarOrigen, T_ORIGEN } from "../../../../lib/origen-disenos"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.json({ borradores: await listarBorradores(knexDe(req.scope)) })
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const b = (req.body || {}) as Record<string, any>
  const ocultar = b.accion === "ocultar"
  const error = ocultar ? null : revisarOrigen(b)
  if (error) return res.status(400).json({ message: error })
  const knex = knexDe(req.scope)
  const sku = String(b.sku || "")
  const p = await knex(`${T_ORIGEN} as o`).join("product as p", "p.id", "o.product_id").whereNull("p.deleted_at").where("o.sku", sku).first("p.id", "p.handle")
  if (!p) return res.status(404).json({ message: "No encontré ese borrador." })
  try {
    if (ocultar) {
      await pasarABorrador(req.scope, p.id)
      return res.json({ ok: true })
    }
    // Primero queda escrito de dónde salió; después se pone a la venta
    await guardarOrigen(knex, sku, { origen: b.origen, detalle: b.origen_detalle, comprobante_key: b.comprobante_key })
    await publicarBorrador(req.scope, p.id)
    res.json({ url: `${STORE_URL}/mx/products/${p.handle}` })
  } catch (e) {
    req.scope.resolve("logger").warn(`[subir-disenos] ${ocultar ? "ocultar" : "publicar"} borrador ${sku}: ${(e as Error).message}`)
    res.status(400).json({ message: (e as Error).message })
  }
}
