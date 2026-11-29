// «Esta broca ya está en la tienda» (29 nov 2026, pedido de Vlado).
//
// Cuando un taller va a publicar una fresa o broca con medidas que ya tiene otro
// producto de la tienda, se le ofrece sumarse a ese producto: agrega su propia
// oferta (su precio, sus piezas, su SKU) a la misma presentación, como en Mercado
// Libre o Amazon. Así no se duplican productos ni fotos, y el cliente compara
// precios de varios talleres en una sola ficha. Usa el modelo de ofertas de
// Mercur (un producto maestro, varias ofertas de vendedores).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createOffersWorkflow } from "@mercurjs/core/workflows"
import type { CreateOfferDTO } from "@mercurjs/types"
import { randomBytes } from "crypto"

import { huella, leerMedidas } from "./dibujos-fresas-auto"
import { aprovisionarEnvios } from "./envios-automaticos"
import { precioEnDolares } from "./publicar-diseno"
import { ErrorPublicar, almacenDelTaller } from "./publicar-rapido"

export type Coincidencia = {
  indice: number // qué medida del formulario coincide
  product_id: string
  handle: string
  titulo: string
  thumbnail: string | null
  variant_id: string
  variante: string
  talleres: number // cuántos talleres la venden ya
  ya_la_vendes: boolean
}

/** Productos publicados con exactamente las mismas medidas que las del formulario. */
export async function brocasIguales(container: MedusaContainer, sellerId: string, medidas: unknown[]): Promise<Coincidencia[]> {
  const buscadas = new Map<string, number>()
  medidas.slice(0, 30).forEach((m, i) => {
    const l = leerMedidas(m)
    if (l && !buscadas.has(huella(l))) buscadas.set(huella(l), i)
  })
  if (!buscadas.size) return []
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const filas = await knex("product_variant as v")
    .join("product as p", "p.id", "v.product_id")
    .whereNull("v.deleted_at").whereNull("p.deleted_at")
    .where("p.status", "published")
    .whereRaw("v.metadata->'medidas_fresa' is not null")
    .select("p.id as product_id", "p.handle", "p.title", "p.thumbnail", "v.id as variant_id", "v.title as variante", "v.metadata as vmeta")
    .limit(5000)
  const encontradas: Coincidencia[] = []
  for (const f of filas) {
    const l = leerMedidas(f.vmeta?.medidas_fresa)
    const i = l ? buscadas.get(huella(l)) : undefined
    if (i === undefined) continue
    encontradas.push({ indice: i, product_id: f.product_id, handle: f.handle, titulo: f.title, thumbnail: f.thumbnail, variant_id: f.variant_id, variante: f.variante, talleres: 0, ya_la_vendes: false })
  }
  if (!encontradas.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: ofertas } = await query.graph({ entity: "offer", fields: ["id", "seller_id", "variant_id"], filters: { variant_id: encontradas.map((e) => e.variant_id) } as any })
  for (const e of encontradas) {
    const deEsta = (ofertas as { seller_id: string; variant_id: string }[]).filter((o) => o.variant_id === e.variant_id)
    e.talleres = new Set(deEsta.map((o) => o.seller_id)).size
    e.ya_la_vendes = deEsta.some((o) => o.seller_id === sellerId)
  }
  // La que más talleres venden primero (es la ficha con más confianza)
  return encontradas.sort((a, b) => a.indice - b.indice || b.talleres - a.talleres).slice(0, 20)
}

export type Sumarse = { variant_id: string; precio: number; existencias: number; sku?: string }

/** El taller agrega su oferta a presentaciones que ya existen. */
export async function sumarseABrocas(container: MedusaContainer, sellerId: string, memberId: string | undefined, lista: Sumarse[]) {
  if (!lista.length || lista.length > 30) throw new ErrorPublicar("Elige de 1 a 30 medidas.")
  for (const s of lista) {
    if (!(s.precio > 0) || s.precio > 5_000_000) throw new ErrorPublicar("Escribe el precio de cada medida.")
    if (!(s.existencias >= 0) || s.existencias > 100_000) throw new ErrorPublicar("Revisa las piezas disponibles.")
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { data: sellers } = await query.graph({ entity: "seller", fields: ["id", "name", "handle", "address.*", "stock_locations.id"], filters: { id: sellerId } })
  const seller = sellers[0] as any
  if (!seller) throw new ErrorPublicar("No encontramos tu tienda. Vuelve a iniciar sesión.")
  const locationId = await almacenDelTaller(container, seller)

  const { data: variantes } = await query.graph({ entity: "product_variant", fields: ["id", "product.status"], filters: { id: lista.map((s) => s.variant_id) } })
  const validas = new Set((variantes as any[]).filter((v) => v.product?.status === "published").map((v) => v.id))
  const { data: mias } = await query.graph({ entity: "offer", fields: ["variant_id"], filters: { seller_id: sellerId, variant_id: lista.map((s) => s.variant_id) } as any })
  const yaTengo = new Set((mias as { variant_id: string }[]).map((o) => o.variant_id))

  const { data: perfiles } = await query.graph({ entity: "shipping_profile", fields: ["id", "name"] })
  const perfil = ((perfiles as { id: string; name: string }[]).find((x) => x.name === "Marketplace Shipping") ||
    (perfiles as { id: string; name: string }[]).find((x) => x.name !== "Producto digital")) as { id: string } | undefined
  if (!perfil?.id) throw new Error("No hay perfil de envío")
  const { data: stores } = await query.graph({ entity: "store", fields: ["supported_currencies.currency_code"] })
  const usd = ((stores[0]?.supported_currencies ?? []) as { currency_code?: string }[]).some((c) => c?.currency_code === "usd")

  const base = String(seller.handle || seller.name || "TALLER").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) || "TALLER"
  const ofertas: CreateOfferDTO[] = []
  for (const s of lista) {
    if (!validas.has(s.variant_id)) throw new ErrorPublicar("Esa medida ya no está en la tienda. Publica la tuya.")
    if (yaTengo.has(s.variant_id)) continue // ya la vende: no se duplica
    const sku = (s.sku || "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 40) || `${base}-${randomBytes(3).toString("hex").toUpperCase()}`
    const precios = [{ currency_code: "mxn", amount: Math.round(s.precio * 100) / 100 }]
    if (usd) precios.push({ currency_code: "usd", amount: precioEnDolares(s.precio) })
    ofertas.push({
      seller_id: seller.id, created_by: memberId || "publicar-facil", sku, variant_id: s.variant_id, shipping_profile_id: perfil.id,
      manage_inventory: true, allow_backorder: false,
      inventory_items: [{ sku, stock_levels: [{ location_id: locationId, stocked_quantity: Math.floor(s.existencias) }] }],
      prices: precios,
    } as CreateOfferDTO)
  }
  if (ofertas.length) await createOffersWorkflow(container).run({ input: { offers: ofertas } })
  await aprovisionarEnvios(container, { sellerId: seller.id, log: (m: string) => logger.info(`[envios-auto] ${m}`) })
    .catch((e) => logger.warn(`[sumarse] envíos de ${seller.name}: ${(e as Error).message}`))
  logger.info(`[sumarse] ${seller.name} se sumó a ${ofertas.length} medidas existentes`)
  return { ofertas: ofertas.length, ya_tenias: lista.length - ofertas.length }
}
