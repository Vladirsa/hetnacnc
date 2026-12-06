// Colecciones y canales compartidos: un taller sólo mueve sus productos (revisión dic 2026).
//
// POST /vendor/collections/:id/products pasaba add/remove sin revisar dueño: un taller
// sacaba de "Más vendidos" (portada) los productos de otros y metía los suyos, o los
// arrancaba de su colección. En /vendor/sales-channels/:id/products Mercur revisa `add`
// pero no `remove`. Además, categorías, colecciones y canales aceptan ?fields libres y
// devolvían productos de todos los talleres (borradores y metadata incluidos). El listado
// de colecciones no: Mercur ya lo arma sólo con los productos del taller.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type Campo = "add" | "remove"

export function idsPedidos(cuerpos: unknown[], campos: Campo[]): string[] {
  const salida = new Set<string>()
  for (const c of cuerpos) {
    if (!c || typeof c !== "object") continue
    for (const k of campos) {
      const v = (c as Record<string, unknown>)[k]
      if (Array.isArray(v)) for (const id of v) if (typeof id === "string" && id) salida.add(id)
    }
  }
  return [...salida]
}

/** Ids de los productos que vienen en arreglos `products` de la respuesta. */
export function idsEnRespuesta(cuerpo: unknown, salida = new Set<string>()): Set<string> {
  if (Array.isArray(cuerpo)) cuerpo.forEach((x) => idsEnRespuesta(x, salida))
  else if (cuerpo && typeof cuerpo === "object") {
    for (const [k, v] of Object.entries(cuerpo as Record<string, unknown>)) {
      if (k === "products" && Array.isArray(v)) for (const p of v) if (p && typeof p === "object" && typeof (p as { id?: unknown }).id === "string") salida.add((p as { id: string }).id)
      idsEnRespuesta(v, salida)
    }
  }
  return salida
}

/** Deja en cada arreglo `products` sólo los productos de `ok`. */
export function dejarPropios(cuerpo: unknown, ok: Set<string>): void {
  if (Array.isArray(cuerpo)) cuerpo.forEach((x) => dejarPropios(x, ok))
  else if (cuerpo && typeof cuerpo === "object") {
    const o = cuerpo as Record<string, unknown>
    for (const [k, v] of Object.entries(o)) {
      if (k === "products" && Array.isArray(v)) o[k] = v.filter((p) => p && typeof p === "object" && ok.has((p as { id?: string }).id || ""))
      else dejarPropios(v, ok)
    }
  }
}

async function propios(req: MedusaRequest, sellerId: string, pedidos: string[]): Promise<Set<string>> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: asignados } = await query.graph({
    entity: "product_seller",
    fields: ["product_id"],
    filters: { seller_id: sellerId, product_id: pedidos },
  })
  const { data: altas } = await query.graph({
    entity: "product_change_action",
    fields: ["product_id", "product_change.created_by"],
    filters: { product_id: pedidos, action: "PRODUCT_ADD" },
  })
  const mias = (altas as { product_id?: string; product_change?: { created_by?: string } }[]).filter((a) => a.product_change?.created_by === sellerId)
  return new Set([...(asignados as { product_id?: string }[]), ...mias].map((r) => r.product_id || ""))
}

const exigir = (campos: Campo[]) => async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const sellerId = (req as unknown as { seller_context?: { seller_id?: string } }).seller_context?.seller_id
  if (!sellerId) return res.status(401).json({ type: "unauthorized", message: "Selecciona tu taller" })
  const r = req as unknown as { body?: unknown; validatedBody?: unknown }
  const pedidos = idsPedidos([r.body, r.validatedBody], campos)
  if (!pedidos.length) return next()
  try {
    const ok = await propios(req, sellerId, pedidos)
    const malo = pedidos.find((id) => !ok.has(id))
    if (malo) return res.status(404).json({ type: "not_found", message: `Product with id ${malo} was not found` })
  } catch {
    return res.status(503).json({ message: "No se pudo revisar el cambio en este momento. Intenta de nuevo." })
  }
  next()
}

// La respuesta trae los productos de todos los talleres en la categoría o canal: se dejan
// sólo los del taller (si no se puede revisar, ninguno).
const soloPropios = (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const sellerId = (req as unknown as { seller_context?: { seller_id?: string } }).seller_context?.seller_id
  const original = res.json.bind(res)
  res.json = ((cuerpo: unknown) => {
    const ids = [...idsEnRespuesta(cuerpo)]
    if (!ids.length || res.statusCode >= 400) return original(cuerpo)
    ;(sellerId ? propios(req, sellerId, ids) : Promise.resolve(new Set<string>()))
      .catch(() => new Set<string>())
      .then((ok) => {
        dejarPropios(cuerpo, ok)
        original(cuerpo)
      })
    return res
  }) as typeof res.json
  next()
}

export const vendorCatalogoDuenoMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/vendor/collections/:id/products", middlewares: [exigir(["add", "remove"]), soloPropios] },
  { method: ["POST"], matcher: "/vendor/sales-channels/:id/products", middlewares: [exigir(["remove"]), soloPropios] },
  { method: ["POST"], matcher: "/vendor/product-categories/:id/products", middlewares: [soloPropios] },
  { method: ["GET"], matcher: "/vendor/product-categories", middlewares: [soloPropios] },
  { method: ["GET"], matcher: "/vendor/product-categories/:id", middlewares: [soloPropios] },
  { method: ["GET"], matcher: "/vendor/collections/:id", middlewares: [soloPropios] },
  { method: ["GET"], matcher: "/vendor/sales-channels", middlewares: [soloPropios] },
  { method: ["GET"], matcher: "/vendor/sales-channels/:id", middlewares: [soloPropios] },
]
