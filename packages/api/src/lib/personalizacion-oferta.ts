// Guardar lo que pide personalizar la oferta de un taller (lib/personalizacion.ts).
// Lo usan POST /vendor/hetna-personalizacion y "Publicar producto".
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateOffersWorkflow } from "@mercurjs/core/workflows"

import { hostsImagenes, leerConfig } from "./personalizacion"

/** Guarda (o quita, con null) lo que pide la oferta y marca el producto. Lo usa también "Publicar". */
export async function guardarPersonalizacion(scope: any, sellerId: string, offerId: string, crudo: unknown) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "seller_id", "product_id", "metadata"], filters: { id: offerId } as any })
  const oferta = (data as any[])[0]
  if (!oferta || oferta.seller_id !== sellerId) return { error: "No encontramos esa oferta en tu taller." }
  const config = crudo === null ? null : leerConfig(crudo, hostsImagenes())
  if (crudo !== null && !config) return { error: "Agrega al menos un campo con su nombre (y dos opciones si es para elegir)." }
  const metadata = { ...(oferta.metadata || {}) }
  if (config) metadata.personalizacion = config
  else delete metadata.personalizacion
  await updateOffersWorkflow(scope).run({ input: { offers: [{ id: oferta.id, metadata }] as any } })
  // ¿Alguna oferta de este producto se personaliza? Se marca en el producto
  const { data: todas } = await query.graph({ entity: "offer", fields: ["id", "metadata"], filters: { product_id: oferta.product_id } as any })
  const alguna = (todas as any[]).some((o) => (o.id === oferta.id ? !!config : !!leerConfig(o.metadata?.personalizacion)))
  const productos = scope.resolve(Modules.PRODUCT)
  const prod = await productos.retrieveProduct(oferta.product_id, { select: ["id", "metadata"] })
  const pm = { ...((prod?.metadata as Record<string, unknown>) || {}) }
  if (alguna) pm.con_personalizacion = true
  else delete pm.con_personalizacion
  await productos.updateProducts(oferta.product_id, { metadata: pm })
  return { personalizacion: config }
}

