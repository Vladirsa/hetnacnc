// Panel del taller > Paquetes: % de descuento que acepta en cada producto
// cuando el cliente lo lleva en un paquete (lib/paquetes-topes.ts).
//   GET  /vendor/hetna-paquetes-topes -> { productos: [{ id, titulo, foto }], topes, escalones, activo }
//   POST /vendor/hetna-paquetes-topes { topes: { [product_id]: pct } } -> { topes }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ESCALONES } from "../../../lib/paquetes"
import { ErrorTopes, normalizarTopes } from "../../../lib/paquetes-topes"

const talleresActivos = () => ["on", "1", "true", "si"].includes(String(process.env.PAQUETES_TALLERES || "").toLowerCase())

async function productosQueVende(req: AuthenticatedMedusaRequest, sellerId: string) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "offer",
    fields: ["id", "product_id", "product_variant.product.id", "product_variant.product.title", "product_variant.product.thumbnail", "product_variant.product.status"],
    filters: { seller_id: sellerId },
    pagination: { take: 1000, skip: 0 },
  } as any)
  const vistos = new Map<string, { id: string; titulo: string; foto: string | null }>()
  for (const o of data as any[]) {
    const p = o.product_variant?.product
    const id = p?.id || o.product_id
    if (!id || vistos.has(id) || (p?.status && p.status !== "published")) continue
    vistos.set(id, { id, titulo: p?.title || "Producto", foto: p?.thumbnail || null })
  }
  return [...vistos.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, "es"))
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const s = await knex("seller").where({ id: sellerId }).first("metadata")
  res.json({
    productos: await productosQueVende(req, sellerId),
    topes: (s?.metadata && typeof s.metadata.paquete_topes === "object" && s.metadata.paquete_topes) || {},
    escalones: ESCALONES,
    activo: talleresActivos(),
  })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  try {
    const pedidos = normalizarTopes((req.body as any)?.topes)
    // Sólo productos que este taller vende (oferta suya)
    const suyos = new Set((await productosQueVende(req, sellerId)).map((p) => p.id))
    const topes = Object.fromEntries(Object.entries(pedidos).filter(([id]) => suyos.has(id)))
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    await knex.raw(`update seller set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('paquete_topes', ?::jsonb) where id = ?`, [JSON.stringify(topes), sellerId])
    res.json({ topes })
  } catch (e) {
    if (e instanceof ErrorTopes) return res.status(400).json({ message: e.message })
    req.scope.resolve("logger").error(`[paquetes-topes] ${sellerId}: ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudo guardar. Intenta de nuevo." })
  }
}
