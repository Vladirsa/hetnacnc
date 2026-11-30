// GET /store/resenas/recientes?limit=12&con_fotos=1
// Las reseñas publicadas más recientes de TODA la tienda, con su producto: para
// el inicio («Lo que dicen nuestros clientes») y la galería de fotos de clientes.
// Sólo publicadas (moderadas), con calificación de 4 o más y con comentario o
// fotos; las fotos se sirven en la tienda por /api/resena-foto/<id>.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { fotosDeResenas } from "../../../../lib/resena-fotos"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const limite = Math.min(Math.max(Number(req.query.limit) || 12, 1), 30)
  const soloConFotos = String(req.query.con_fotos || "") === "1"
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  try {
    const { data } = await query.graph({
      entity: "product_review",
      fields: ["product_id", "review.id", "review.rating", "review.customer_note", "review.status", "review.created_at"],
    })
    const lista = ((data || []) as any[])
      .filter((e) => e.review && e.review.status === "published" && Number(e.review.rating) >= 4)
      .sort((a, b) => new Date(b.review.created_at).getTime() - new Date(a.review.created_at).getTime())
    const fotos = await fotosDeResenas(knex, lista.map((e) => e.review.id))
    const elegidas = lista
      .filter((e) => (soloConFotos ? fotos.has(e.review.id) : String(e.review.customer_note || "").trim().length >= 15 || fotos.has(e.review.id)))
      .slice(0, limite)
    const ids = [...new Set(elegidas.map((e) => e.product_id))]
    const productos = ids.length
      ? ((await knex("product").whereIn("id", ids).whereNull("deleted_at").where("status", "published").select("id", "title", "handle", "thumbnail")) as any[])
      : []
    const porId = new Map(productos.map((p) => [p.id, p]))
    res.setHeader("Cache-Control", "public, max-age=300")
    res.json({
      resenas: elegidas
        .filter((e) => porId.has(e.product_id))
        .map((e) => ({
          id: e.review.id,
          calificacion: e.review.rating,
          comentario: e.review.customer_note,
          creado: e.review.created_at,
          fotos: fotos.get(e.review.id) || [],
          producto: porId.get(e.product_id),
        })),
    })
  } catch {
    res.json({ resenas: [] })
  }
}
