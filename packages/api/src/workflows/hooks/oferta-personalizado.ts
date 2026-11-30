// Los productos "con nombre" de corte láser (metadata.personalizado_laser, los crea
// scripts/sembrar-personalizados-laser.ts) sólo los vende el taller dueño
// (metadata.seller_id): su oferta lleva los campos de la personalización y la liga al
// diseño. La liga producto↔taller de Mercur NO frena a otro taller de crear una oferta
// (POST /vendor/offers acepta cualquier variante), así que aquí se rechaza.
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createOffersWorkflow } from "@mercurjs/core/workflows"

import { ofertasAjenas } from "../../lib/personalizados-laser"

createOffersWorkflow.hooks.validate(async ({ input }: any, { container }) => {
  const ofertas = ((input?.offers || []) as { variant_id?: string; seller_id?: string }[]).filter((o) => o?.variant_id)
  if (!ofertas.length) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.metadata"],
    filters: { id: [...new Set(ofertas.map((o) => o.variant_id!))] },
  })
  // variante → taller dueño, sólo de productos personalizados
  const dueno = new Map<string, string | null>()
  for (const v of data as { id: string; product?: { metadata?: Record<string, unknown> | null } }[]) {
    const m = v.product?.metadata || {}
    if (m.personalizado_laser === true) dueno.set(v.id, typeof m.seller_id === "string" ? m.seller_id : null)
  }
  if (ofertasAjenas(ofertas, dueno).length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Este producto se hace con el nombre del cliente y sólo lo vende la tienda HETNA.")
  }
})
