// Los lotes (batch) del panel de talleres sólo tocan registros del taller (auditoría run-1).
//
// Mercur revisa que el :id de la ruta sea del taller, pero pasa los ids que vienen en
// el cuerpo tal cual a los flujos de Medusa, que no saben de talleres. Así un taller
// podía borrar o cambiar precios de listas ajenas, el inventario de otros talleres
// o las reglas de envío de otros. Aquí revisamos cada id del cuerpo antes de seguir.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

type Fila = Record<string, unknown>
type Lote = { create?: Fila[]; update?: Fila[]; delete?: unknown[] }

const lista = (v: unknown): Fila[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") as Fila[] : [])
const textos = (v: unknown[]): string[] => v.filter((x): x is string => typeof x === "string" && !!x)

/** Junta body y validatedBody: según el orden de middlewares puede haber uno u otro. */
export function leerLote(req: { body?: unknown; validatedBody?: unknown }): Lote {
  const partes = [req.body, req.validatedBody].filter((b) => b && typeof b === "object") as Lote[]
  return {
    create: partes.flatMap((p) => lista(p.create)),
    update: partes.flatMap((p) => lista(p.update)),
    delete: partes.flatMap((p) => (Array.isArray(p.delete) ? p.delete : [])),
  }
}

export const campo = (filas: Fila[], k: string) => [...new Set(textos(filas.map((f) => f[k])))]

/** Ids pedidos que no están entre los permitidos. */
export const ajenos = (pedidos: string[], permitidos: Iterable<string>) => {
  const ok = new Set(permitidos)
  return [...new Set(pedidos)].filter((id) => !ok.has(id))
}

const sellerDe = (req: MedusaRequest) =>
  (req as unknown as { seller_context?: { seller_id?: string } }).seller_context?.seller_id

async function ids(req: MedusaRequest, entity: string, campoId: string, filters: Record<string, unknown>): Promise<string[]> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity, fields: [campoId], filters })
  return textos((data as Fila[]).map((d) => d[campoId]))
}

/** Ids (de entre `pedidos`) cuyo campo `fk` vale `valor`, leídos del servicio del módulo. */
async function hijosDe(
  req: MedusaRequest,
  modulo: string,
  metodo: string,
  pedidos: string[],
  fk: string,
  valor?: string,
): Promise<string[]> {
  const servicio = req.scope.resolve(modulo) as unknown as Record<string, (f: unknown, c: unknown) => Promise<Fila[]>>
  const filas = await servicio[metodo]({ id: pedidos }, { select: ["id", fk], take: pedidos.length })
  return textos(filas.filter((f) => valor === undefined || f[fk] === valor).map((f) => f.id))
}

type Revision = (req: MedusaRequest, sellerId: string, lote: Lote) => Promise<string[]>

const proteger = (revisar: Revision) => async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const sellerId = sellerDe(req)
  if (!sellerId) return res.status(401).json({ type: "unauthorized", message: "Selecciona tu taller" })
  try {
    const malos = await revisar(req, sellerId, leerLote(req as unknown as { body?: unknown; validatedBody?: unknown }))
    if (malos.length) {
      return res.status(404).json({ type: "not_found", message: `No se encontraron: ${malos.slice(0, 5).join(", ")}` })
    }
  } catch {
    return res.status(503).json({ message: "No se pudo revisar el cambio en este momento. Intenta de nuevo." })
  }
  next()
}

// Precios de una lista: los ids a cambiar o borrar deben ser de esta lista y cada
// variante debe tener una oferta del taller.
const precios: Revision = async (req, sellerId, lote) => {
  const listaId = req.params.id
  const precioIds = [...campo(lote.update!, "id"), ...textos(lote.delete!)]
  const variantes = campo([...lote.create!, ...lote.update!], "variant_id")
  const malos: string[] = []
  if (precioIds.length) malos.push(...ajenos(precioIds, await hijosDe(req, Modules.PRICING, "listPrices", precioIds, "price_list_id", listaId)))
  if (variantes.length) malos.push(...ajenos(variantes, await ids(req, "offer", "variant_id", { variant_id: variantes, seller_id: sellerId })))
  return malos
}

async function articulosPropios(req: MedusaRequest, sellerId: string, articulos: string[]) {
  return articulos.length ? ids(req, "inventory_item_seller", "inventory_item_id", { seller_id: sellerId, inventory_item_id: articulos }) : []
}

// Niveles de inventario sin :id: cada artículo y cada nivel a borrar deben ser del taller.
const nivelesGlobal: Revision = async (req, sellerId, lote) => {
  const nivelIds = textos(lote.delete!)
  const servicio = req.scope.resolve(Modules.INVENTORY)
  const niveles = nivelIds.length
    ? ((await servicio.listInventoryLevels({ id: nivelIds }, { select: ["id", "inventory_item_id"], take: nivelIds.length })) as unknown as Fila[])
    : []
  const deNiveles = textos(niveles.map((n) => n.inventory_item_id))
  const articulos = [...campo([...lote.create!, ...lote.update!], "inventory_item_id"), ...deNiveles]
  const malos = ajenos(articulos, await articulosPropios(req, sellerId, articulos))
  if (nivelIds.length) malos.push(...ajenos(nivelIds, textos(niveles.map((n) => n.id))))
  return malos
}

// Niveles de un artículo (Mercur ya revisa :id): los niveles a cambiar o borrar deben ser de ese artículo.
const nivelesDelArticulo: Revision = async (req, _sellerId, lote) => {
  const nivelIds = [...campo(lote.update!, "id"), ...textos(lote.delete!)]
  if (!nivelIds.length) return []
  return ajenos(nivelIds, await hijosDe(req, Modules.INVENTORY, "listInventoryLevels", nivelIds, "inventory_item_id", req.params.id))
}

// Artículos de inventario de una oferta: sólo artículos del taller.
const inventarioOferta: Revision = async (req, sellerId, lote) => {
  const articulos = campo([...lote.create!, ...lote.update!], "inventory_item_id")
  return ajenos(articulos, await articulosPropios(req, sellerId, articulos))
}

// Reglas de una opción de envío: las reglas a cambiar o borrar deben ser de esa opción.
const reglasEnvio: Revision = async (req, _sellerId, lote) => {
  const reglaIds = [...campo(lote.update!, "id"), ...textos(lote.delete!)]
  if (!reglaIds.length) return []
  return ajenos(reglaIds, await hijosDe(req, Modules.FULFILLMENT, "listShippingOptionRules", reglaIds, "shipping_option_id", req.params.id))
}

export const vendorLotesDuenoMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/vendor/price-lists/:id/prices/batch", middlewares: [proteger(precios)] },
  { method: ["POST"], matcher: "/vendor/inventory-items/location-levels/batch", middlewares: [proteger(nivelesGlobal)] },
  { method: ["POST"], matcher: "/vendor/inventory-items/:id/location-levels/batch", middlewares: [proteger(nivelesDelArticulo)] },
  { method: ["POST"], matcher: "/vendor/offers/:id/inventory-items/batch", middlewares: [proteger(inventarioOferta)] },
  { method: ["POST"], matcher: "/vendor/shipping-options/:id/rules/batch", middlewares: [proteger(reglasEnvio)] },
]
