// Un taller sólo modifica o borra productos que son suyos (auditoría run-1).
//
// Las rutas de Mercur POST/DELETE /vendor/products/:id (y variantes y atributos)
// aceptan cualquier id de producto. En Mercur el control es la revisión del
// administrador (product_request), pero HETNA la tiene apagada (medusa-config.ts),
// así que el cambio se aplicaba solo: cualquier taller editaba o borraba productos
// de otros talleres o de HETNA. Aquí aplicamos la misma regla que Mercur usa en
// otras rutas (ensureSellerOwnsProduct): asignación product_seller o autoría del
// alta (PRODUCT_ADD). Para borrar, además, el taller debe ser el único asignado.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export type TalleresProducto = { asignados: string[]; autores: string[] }

export function puedeTocarProducto(sellerId: string, t: TalleresProducto, opc: { borrar: boolean }): boolean {
  const asignados = [...new Set(t.asignados)]
  const dueno = asignados.includes(sellerId) || t.autores.includes(sellerId)
  if (!dueno) return false
  if (!opc.borrar) return true
  // Borrar: si hay talleres asignados, debe ser el único; si no hay, debe ser el autor.
  return asignados.length ? asignados.length === 1 && asignados[0] === sellerId : t.autores.includes(sellerId)
}

async function talleresDelProducto(req: MedusaRequest, productId: string): Promise<TalleresProducto> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: asignados } = await query.graph({
    entity: "product_seller",
    fields: ["seller_id"],
    filters: { product_id: productId },
  })
  const { data: altas } = await query.graph({
    entity: "product_change_action",
    fields: ["product_change.created_by"],
    filters: { product_id: productId, action: "PRODUCT_ADD" },
  })
  return {
    asignados: (asignados as { seller_id?: string }[]).map((a) => a.seller_id || "").filter(Boolean),
    autores: (altas as { product_change?: { created_by?: string } }[]).map((a) => a.product_change?.created_by || "").filter(Boolean),
  }
}

async function varianteDelProducto(req: MedusaRequest, productId: string, variantId: string) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "variant", fields: ["id"], filters: { id: variantId, product_id: productId } })
  return data.length > 0
}

const noEncontrado = (res: MedusaResponse, id: string) =>
  res.status(404).json({ type: "not_found", message: `Product with id ${id} was not found` })

const exigirDueno = (opc: { borrar: boolean }) => async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const sellerId = (req as unknown as { seller_context?: { seller_id?: string } }).seller_context?.seller_id
  const { id, variant_id } = (req.params || {}) as { id?: string; variant_id?: string }
  if (!id) return next()
  if (!sellerId) return res.status(401).json({ type: "unauthorized", message: "Selecciona tu taller" })
  try {
    if (!puedeTocarProducto(sellerId, await talleresDelProducto(req, id), opc)) return noEncontrado(res, id)
    if (variant_id && !(await varianteDelProducto(req, id, variant_id))) {
      return res.status(404).json({ type: "not_found", message: `Variant with id ${variant_id} was not found` })
    }
  } catch {
    return res.status(503).json({ message: "No se pudo revisar el producto en este momento. Intenta de nuevo." })
  }
  next()
}

const editar = exigirDueno({ borrar: false })

export const vendorProductoDuenoMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/vendor/products/:id", middlewares: [editar] },
  { method: ["DELETE"], matcher: "/vendor/products/:id", middlewares: [exigirDueno({ borrar: true })] },
  { method: ["POST"], matcher: "/vendor/products/:id/cancel", middlewares: [editar] },
  { method: ["POST"], matcher: "/vendor/products/:id/variants", middlewares: [editar] },
  { method: ["POST", "DELETE"], matcher: "/vendor/products/:id/variants/:variant_id", middlewares: [editar] },
  { method: ["POST"], matcher: "/vendor/products/:id/attributes/batch", middlewares: [editar] },
]
