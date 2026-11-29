// Alta de una máquina en el catálogo (lo usan la carga por Excel/CSV y, después, el
// formulario del panel del vendedor). Reglas del documento:
//   - Si el modelo exacto ya existe (misma categoría, marca y modelo), sólo se agrega la
//     oferta del vendedor: un modelo junta todas sus ofertas.
//   - Si no existe, se crea la ficha completa.
//   - No se publica si falta un campo obligatorio, si hay menos de 4 fotos o si la oferta
//     está incompleta. Por omisión queda en borrador para revisión de HETNA.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"
import { createOffersWorkflow } from "@mercurjs/core/workflows"
import { MercurModules, type CreateOfferDTO } from "@mercurjs/types"

import { aprovisionarEnvios, perfilFisico } from "../envios-automaticos"
import { slug } from "../subir-disenos"
import { esArchivoPropio } from "../url-publica"
import { categoriaPorSlug, handleCategoria, validarMaquina, validarOferta } from "./catalogo"
import { asegurarCategoriasMaquinas, limpiarCacheMaquinas } from "./datos"

export type AltaMaquina = {
  vendedor: { id?: string; handle?: string }
  categoria: string
  ficha: Record<string, unknown>
  etiquetas?: string[]
  imagenes: string[]
  descripcion?: string
  oferta: Record<string, unknown> & { precio_mxn: unknown }
  /** true = publicada de una vez (sólo HETNA). Por omisión: borrador para revisión. */
  publicar?: boolean
}

export class ErrorAltaMaquina extends Error {
  constructor(public problemas: string[]) { super(problemas.join(" · ")) }
}

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "")

export async function publicarMaquina(container: MedusaContainer, a: AltaMaquina) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const cat = categoriaPorSlug(a.categoria)
  // Fotos: ligas https o archivos subidos a la tienda (/vendor/uploads)
  const imagenes = (a.imagenes || []).map((u) => String(u).trim()).filter((u) => {
    if (/^https:\/\//.test(u)) return true
    try { return esArchivoPropio(new URL(u)) } catch { return false }
  })
  const v = validarMaquina({ categoria: a.categoria, ficha: a.ficha, etiquetas: a.etiquetas, fotos: imagenes.length })
  const o = validarOferta(a.oferta)
  const precio = Number(String(a.oferta.precio_mxn ?? "").replace(/[^\d.]/g, ""))
  const problemas = [...v.problemas, ...o.problemas]
  if (!(precio > 0)) problemas.push("Falta: Precio en MXN")
  if (!cat || problemas.length) throw new ErrorAltaMaquina(problemas)

  // Vendedor (por id o handle) con su almacén
  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id", "name", "email", "handle", "status", "members.id", "stock_locations.id"],
    filters: (a.vendedor.id ? { id: a.vendedor.id } : { handle: a.vendedor.handle }) as any,
  })
  const seller = sellers[0] as any
  if (!seller) throw new ErrorAltaMaquina([`No existe el vendedor ${a.vendedor.id || a.vendedor.handle}`])
  const locationId = seller.stock_locations?.[0]?.id
  if (!locationId) throw new ErrorAltaMaquina([`El vendedor ${seller.name} no tiene almacén: que termine su alta en el panel de vendedor.`])

  await asegurarCategoriasMaquinas(container)
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["id"], filters: { handle: handleCategoria(cat.slug) } as any })
  const catId = (cats as any[])[0]?.id

  // ¿Ya existe el modelo? Misma categoría, marca y modelo (sin acentos ni espacios)
  const { data: candidatos } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "status", "metadata", "variants.id"],
    filters: { categories: { id: [catId] } } as any,
  })
  const existe = (candidatos as any[]).find((p) => {
    const f = p.metadata?.maquina?.ficha || {}
    return norm(f.marca) === norm(v.ficha.marca) && norm(f.modelo) === norm(v.ficha.modelo)
  })

  const perfil = await perfilFisico(container)
  if (!perfil) throw new ErrorAltaMaquina(["No hay perfil de envío para productos físicos"])
  let producto = existe as { id: string; handle: string; variants?: { id: string }[] } | undefined
  const creado = !producto

  if (!producto) {
    const titulo = `${v.ficha.marca} ${v.ficha.modelo}`.replace(/\s+/g, " ").trim()
    let handle = slug(`${cat.singular} ${titulo}`) || slug(titulo)
    const { data: ocupado } = await query.graph({ entity: "product", fields: ["id"], filters: { handle } as any })
    if ((ocupado as any[]).length) handle = `${handle}-${Date.now().toString(36).slice(-4)}`
    const { data: canales } = await query.graph({ entity: "sales_channel", fields: ["id"] })
    const { result } = await createProductsWorkflow(container).run({
      input: {
        products: [{
          title: titulo,
          subtitle: String(v.ficha.subtipo || cat.singular),
          description: String(a.descripcion || "").slice(0, 5000),
          handle,
          status: a.publicar ? ("published" as const) : ("draft" as const),
          discountable: true,
          thumbnail: imagenes[0],
          images: imagenes.map((url) => ({ url })),
          shipping_profile_id: perfil.id,
          category_ids: catId ? [catId] : [],
          sales_channels: (canales as any[]).map((c) => ({ id: c.id })),
          weight: Number(v.ficha.peso) > 0 ? Math.round(Number(v.ficha.peso) * 1000) : undefined,
          origin_country: undefined,
          metadata: { maquina: { categoria: cat.slug, ficha: v.ficha, etiquetas: v.etiquetas, creado_por: seller.id } },
          options: [{ title: "Máquina", values: ["Estándar"] }],
          variants: [{ title: "Estándar", sku: `MAQ-${handle}`.slice(0, 60).toUpperCase(), manage_inventory: false, options: { Máquina: "Estándar" }, prices: [] }],
        }],
      },
    })
    const p = result[0]
    await container.resolve(ContainerRegistrationKeys.LINK).create([
      { [Modules.PRODUCT]: { product_id: p.id }, [MercurModules.SELLER]: { seller_id: seller.id } },
    ])
    producto = { id: p.id, handle: p.handle, variants: (p.variants || []).map((x) => ({ id: x.id })) }
    logger.info(`[maquinas] modelo creado ${p.handle} por ${seller.handle}`)
  }

  const variantId = producto.variants?.[0]?.id
  if (!variantId) throw new ErrorAltaMaquina([`El modelo ${producto.handle} no tiene variante`])
  const { data: ofertas } = await query.graph({ entity: "offer", fields: ["id", "seller_id"], filters: { variant_id: variantId } as any })
  if ((ofertas as any[]).some((x) => x.seller_id === seller.id)) {
    throw new ErrorAltaMaquina([`${seller.name} ya tiene una oferta de ${producto.handle}: cámbiala desde su panel`])
  }
  const sku = `MAQ-${seller.handle || seller.id}-${producto.handle}`.slice(0, 80).toUpperCase()
  const dias = Number(o.oferta.dias_entrega) || null
  const { result: nuevas } = await createOffersWorkflow(container).run({
    input: {
      offers: [{
        seller_id: seller.id,
        created_by: seller.members?.[0]?.id || "catalogo-maquinas",
        sku,
        variant_id: variantId,
        shipping_profile_id: perfil.id,
        // Máquinas: casi siempre sobre pedido; el vendedor confirma existencia al vender
        manage_inventory: false,
        allow_backorder: true,
        leadtime_to_ship: dias,
        inventory_items: [{ sku, stock_levels: [{ location_id: locationId, stocked_quantity: 1000 }] }],
        prices: [{ currency_code: "mxn", amount: precio }],
        metadata: { maquina: o.oferta },
      } as CreateOfferDTO],
    },
  })
  if (!creado) {
    // Un vendedor más que ofrece un modelo que ya existía: queda ligado también
    await container.resolve(ContainerRegistrationKeys.LINK).create([
      { [Modules.PRODUCT]: { product_id: producto.id }, [MercurModules.SELLER]: { seller_id: seller.id } },
    ]).catch(() => {})
  }
  await aprovisionarEnvios(container, { sellerId: seller.id, log: (m: string) => logger.info(`[envios-auto] ${m}`) }).catch(() => {})
  limpiarCacheMaquinas()
  return { creado, product_id: producto.id, handle: producto.handle, categoria: cat.slug, offer_id: (nuevas as any[])?.[0]?.id ?? null, publicado: creado ? Boolean(a.publicar) : (existe as any)?.status === "published" }
}
